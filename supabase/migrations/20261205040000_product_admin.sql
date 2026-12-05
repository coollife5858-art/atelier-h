-- 관리자 상품 등록·수정과 상품 사진

-- ---------------------------------------------------------------------
-- 사진 저장소: 누구나 볼 수 있고(공개), 관리자만 올리고 지울 수 있어요.
-- 한 장에 5MB까지, JPG·PNG·WebP만 받아요.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "관리자 상품 사진 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_admin()));
create policy "관리자 상품 사진 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));

-- 상품 사진 목록: 관리자가 추가·순서 변경·삭제
create policy "관리자 사진 추가" on public.product_images for insert to authenticated
  with check ((select public.is_admin()));
create policy "관리자 사진 수정" on public.product_images for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "관리자 사진 삭제" on public.product_images for delete to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------
-- 기본 정보 검사 (등록·수정 공통)
-- ---------------------------------------------------------------------
create function private.validate_product_info(p jsonb) returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_spec jsonb;
begin
  if btrim(coalesce(p->>'name', '')) = '' or length(p->>'name') > 100 then
    raise exception 'INVALID_NAME';
  end if;
  if coalesce(p->>'slug', '') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p->>'slug') > 60 then
    raise exception 'INVALID_SLUG';
  end if;
  if coalesce(jsonb_typeof(p->'price'), '') <> 'number' or (p->>'price')::numeric <> floor((p->>'price')::numeric)
     or (p->>'price')::numeric < 0 or (p->>'price')::numeric > 100000000 then
    raise exception 'INVALID_PRICE';
  end if;
  if coalesce(p->>'status', '') not in ('draft', 'active', 'hidden') then
    raise exception 'INVALID_INFO';
  end if;
  if length(coalesce(p->>'description', '')) > 5000 then
    raise exception 'INVALID_INFO';
  end if;
  if coalesce(jsonb_typeof(p->'specs'), 'array') <> 'array' or jsonb_array_length(coalesce(p->'specs', '[]'::jsonb)) > 30 then
    raise exception 'INVALID_SPECS';
  end if;
  for v_spec in select * from jsonb_array_elements(coalesce(p->'specs', '[]'::jsonb)) loop
    if btrim(coalesce(v_spec->>'label', '')) = '' or btrim(coalesce(v_spec->>'value', '')) = ''
       or length(v_spec->>'label') > 50 or length(v_spec->>'value') > 500 then
      raise exception 'INVALID_SPECS';
    end if;
  end loop;
end;
$$;
revoke execute on function private.validate_product_info(jsonb) from public;

create function private.replace_specs(p_product_id uuid, p_specs jsonb) returns void
language sql
set search_path = ''
as $$
  delete from public.product_specs where product_id = p_product_id;
  insert into public.product_specs (product_id, label, value, sort_order)
  select p_product_id, btrim(s->>'label'), btrim(s->>'value'), (o - 1)::integer
    from jsonb_array_elements(coalesce(p_specs, '[]'::jsonb)) with ordinality as t(s, o);
$$;
revoke execute on function private.replace_specs(uuid, jsonb) from public;

-- ---------------------------------------------------------------------
-- 상품 등록: 상품 + 옵션 + 옵션 조합(재고) + 상품정보고시를 한 번에
-- p = { name, slug, description, category_id, price, status,
--       options: [{ name, values: [..] }],             -- 0~3개
--       variants: [{ values: [..], stock, price_adjustment }],  -- 모든 조합
--       specs: [{ label, value }] }
-- ---------------------------------------------------------------------
create function public.admin_create_product(p jsonb) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product_id uuid;
  v_option jsonb;
  v_option_id bigint;
  v_value text;
  v_ids jsonb := '[]'::jsonb;      -- 옵션 순서별 { 값: id }
  v_map jsonb;
  v_n_options integer;
  v_expected integer := 1;
  v_variant jsonb;
  v_variant_id uuid;
  v_stock numeric;
  v_adj numeric;
  v_k integer;
  v_value_id bigint;
  v_keys text[] := '{}';
  v_key text;
begin
  perform private.require_admin();
  perform private.validate_product_info(p);

  if coalesce(jsonb_typeof(p->'options'), 'array') <> 'array' then raise exception 'INVALID_OPTIONS'; end if;
  v_n_options := jsonb_array_length(coalesce(p->'options', '[]'::jsonb));
  if v_n_options > 3 then raise exception 'INVALID_OPTIONS'; end if;

  insert into public.products (name, slug, description, category_id, price, status)
  values (btrim(p->>'name'), p->>'slug', coalesce(p->>'description', ''),
          nullif(p->>'category_id', '')::bigint, (p->>'price')::integer,
          (p->>'status')::public.product_status)
  returning id into v_product_id;

  -- 옵션과 옵션 값
  for v_option, v_k in select o, i::integer from jsonb_array_elements(coalesce(p->'options', '[]'::jsonb)) with ordinality as t(o, i) loop
    if btrim(coalesce(v_option->>'name', '')) = '' or length(v_option->>'name') > 30
       or coalesce(jsonb_typeof(v_option->'values'), '') <> 'array'
       or jsonb_array_length(v_option->'values') not between 1 and 30 then
      raise exception 'INVALID_OPTIONS';
    end if;
    insert into public.product_options (product_id, name, sort_order)
    values (v_product_id, btrim(v_option->>'name'), v_k - 1)
    returning id into v_option_id;

    v_map := '{}'::jsonb;
    for v_value, v_k in select btrim(x), i::integer from jsonb_array_elements_text(v_option->'values') with ordinality as t(x, i) loop
      if v_value = '' or length(v_value) > 50 or v_map ? v_value then
        raise exception 'INVALID_OPTIONS';
      end if;
      insert into public.product_option_values (option_id, value, sort_order)
      values (v_option_id, v_value, v_k - 1)
      returning id into v_value_id;
      v_map := v_map || jsonb_build_object(v_value, v_value_id);
    end loop;
    v_ids := v_ids || jsonb_build_array(v_map);
    v_expected := v_expected * jsonb_array_length(v_option->'values');
  end loop;

  -- 옵션 조합: 가능한 조합이 빠짐없이, 한 번씩만 와야 해요.
  if coalesce(jsonb_typeof(p->'variants'), '') <> 'array' or jsonb_array_length(p->'variants') <> v_expected then
    raise exception 'INVALID_VARIANTS';
  end if;

  for v_variant in select * from jsonb_array_elements(p->'variants') loop
    if coalesce(jsonb_typeof(v_variant->'values'), '') <> 'array' or jsonb_array_length(v_variant->'values') <> v_n_options then
      raise exception 'INVALID_VARIANTS';
    end if;
    v_stock := coalesce((v_variant->>'stock')::numeric, 0);
    v_adj := coalesce((v_variant->>'price_adjustment')::numeric, 0);
    if v_stock < 0 or v_stock > 100000 or v_stock <> floor(v_stock)
       or v_adj < -100000000 or v_adj > 100000000 or v_adj <> floor(v_adj)
       or (p->>'price')::integer + v_adj < 0 then
      raise exception 'INVALID_VARIANTS';
    end if;

    v_key := (select string_agg(btrim(x), chr(31) order by i) from jsonb_array_elements_text(v_variant->'values') with ordinality as t(x, i));
    if v_key is not null and v_key = any(v_keys) then raise exception 'INVALID_VARIANTS'; end if;
    v_keys := v_keys || coalesce(v_key, '');

    insert into public.product_variants (product_id, stock, price_adjustment)
    values (v_product_id, v_stock::integer, v_adj::integer)
    returning id into v_variant_id;

    for v_value, v_k in select btrim(x), i::integer from jsonb_array_elements_text(v_variant->'values') with ordinality as t(x, i) loop
      v_value_id := (v_ids->(v_k - 1)->>v_value)::bigint;
      if v_value_id is null then raise exception 'INVALID_VARIANTS'; end if;
      insert into public.variant_option_values (variant_id, option_value_id) values (v_variant_id, v_value_id);
    end loop;
  end loop;

  perform private.replace_specs(v_product_id, p->'specs');
  return v_product_id;
end;
$$;

-- 상품 기본 정보 + 상품정보고시 수정 (옵션 구성은 바꾸지 않아요)
create function public.admin_update_product(p_product_id uuid, p jsonb) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  perform private.validate_product_info(p);

  update public.products
     set name = btrim(p->>'name'),
         slug = p->>'slug',
         description = coalesce(p->>'description', ''),
         category_id = nullif(p->>'category_id', '')::bigint,
         price = (p->>'price')::integer,
         status = (p->>'status')::public.product_status
   where id = p_product_id;
  if not found then raise exception 'PRODUCT_NOT_FOUND'; end if;

  perform private.replace_specs(p_product_id, p->'specs');
end;
$$;

revoke execute on function public.admin_create_product(jsonb) from public;
revoke execute on function public.admin_update_product(uuid, jsonb) from public;
grant execute on function public.admin_create_product(jsonb) to authenticated;
grant execute on function public.admin_update_product(uuid, jsonb) to authenticated;

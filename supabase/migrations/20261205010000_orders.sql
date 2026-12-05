-- =====================================================================
-- 주문과 결제
--
-- 핵심 규칙
-- * 주문 금액은 손님 브라우저가 아니라 DB가 계산해요(create_order).
-- * 결제 직전에 재고를 다시 확인하고, 결제 승인 직전에 재고를 차감해요(start_payment).
--   승인이 실패하면 재고를 되돌려요(fail_payment).
-- * 결제 상태를 바꾸는 함수는 우리 서버만 아는 "서버 토큰"이 있어야 실행돼요.
--   (누군가 공개 API로 직접 호출해도 주문을 '결제 완료'로 바꿀 수 없어요.)
-- * orders / order_items 테이블은 손님이 직접 읽거나 쓸 수 없어요.
--   비회원 주문 조회는 주문번호 + 휴대폰 번호가 맞을 때만 lookup_order로 보여줘요.
-- =====================================================================

-- 공개 API에 노출되지 않는 비공개 영역
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.app_secrets (
  name  text primary key,
  value text not null
);
revoke all on private.app_secrets from public, anon, authenticated;

create function private.check_server_token(p_token text) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_token is null or not exists (
    select 1 from private.app_secrets where name = 'server_token' and value = p_token
  ) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
end;
$$;

create type public.order_status as enum (
  'pending_payment', -- 주문서 작성 완료, 결제 전
  'paying',          -- 재고 차감 후 결제 승인 중
  'paid',            -- 결제 완료
  'preparing',       -- 상품 준비 중
  'shipped',         -- 배송 중 (송장 입력)
  'delivered',       -- 배송 완료
  'cancelled',       -- 주문 취소(환불)
  'payment_failed'   -- 결제 실패
);

create table public.orders (
  id               uuid primary key default gen_random_uuid(),  -- 토스 orderId로도 써요
  order_number     text not null unique,                        -- 손님에게 보여주는 번호
  status           public.order_status not null default 'pending_payment',
  order_name       text not null,                               -- 예: "미니 토트백 외 1건"
  orderer_name     text not null,
  orderer_phone    text not null,                               -- 숫자만
  orderer_email    text,
  recipient_name   text not null,
  recipient_phone  text not null,
  postcode         text not null,
  address1         text not null,
  address2         text not null default '',
  delivery_memo    text not null default '',
  subtotal         integer not null check (subtotal >= 0),
  shipping_fee     integer not null check (shipping_fee >= 0),
  total            integer not null check (total >= 0),
  payment_key      text unique,
  payment_method   text,
  paid_at          timestamptz,
  tracking_number  text,
  user_id          uuid references auth.users (id) on delete set null, -- 카카오 로그인 후 연결
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index orders_status_idx on public.orders (status);
create index orders_user_id_idx on public.orders (user_id);

create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- 주문 당시의 상품명·옵션·가격을 그대로 남겨요(나중에 상품이 바뀌어도 주문 내역은 그대로).
create table public.order_items (
  id            bigint generated always as identity primary key,
  order_id      uuid not null references public.orders (id) on delete cascade,
  variant_id    uuid references public.product_variants (id) on delete set null,
  product_name  text not null,
  option_label  text not null default '',
  unit_price    integer not null check (unit_price >= 0),
  quantity      integer not null check (quantity > 0),
  line_total    integer not null check (line_total >= 0)
);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_variant_id_idx on public.order_items (variant_id);

alter table public.orders      enable row level security;
alter table public.order_items enable row level security;
-- 정책을 만들지 않았으므로 손님은 두 테이블을 직접 읽거나 쓸 수 없어요.

-- ---------------------------------------------------------------------
-- 1) 주문 만들기: 장바구니 + 배송 정보 → 금액을 DB에서 계산해 "결제 전" 주문 생성
--    배송비 규칙은 src/lib/shop-config.ts와 같게 유지해요.
-- ---------------------------------------------------------------------
create function public.create_order(p_items jsonb, p_info jsonb)
returns table (order_id uuid, order_number text, order_name text, total integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_shipping_fee   constant integer := 3000;
  c_free_threshold constant integer := 50000;
  c_max_qty        constant integer := 10;

  v_item       jsonb;
  v_variant    record;
  v_qty        integer;
  v_subtotal   integer := 0;
  v_shipping   integer;
  v_order_id   uuid;
  v_number     text;
  v_first_name text;
  v_count      integer := 0;
  v_name       text;
  v_phone      text;
  v_rphone     text;
  v_email      text;
begin
  -- 입력 확인
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;
  if jsonb_array_length(p_items) > 30 then
    raise exception 'TOO_MANY_ITEMS';
  end if;

  v_name   := btrim(coalesce(p_info->>'orderer_name', ''));
  v_phone  := regexp_replace(coalesce(p_info->>'orderer_phone', ''), '\D', '', 'g');
  v_rphone := regexp_replace(coalesce(p_info->>'recipient_phone', ''), '\D', '', 'g');
  v_email  := nullif(btrim(coalesce(p_info->>'orderer_email', '')), '');

  if v_name = '' or length(v_name) > 50
     or btrim(coalesce(p_info->>'recipient_name', '')) = '' or length(p_info->>'recipient_name') > 50
     or v_phone !~ '^01[0-9]{8,9}$' or v_rphone !~ '^0[0-9]{8,10}$'
     or btrim(coalesce(p_info->>'postcode', '')) !~ '^[0-9]{5}$'
     or btrim(coalesce(p_info->>'address1', '')) = '' or length(p_info->>'address1') > 200
     or length(coalesce(p_info->>'address2', '')) > 200
     or length(coalesce(p_info->>'delivery_memo', '')) > 200
     or (v_email is not null and (v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 100))
  then
    raise exception 'INVALID_INFO';
  end if;

  v_order_id := gen_random_uuid();
  v_number := 'AH' || to_char(now() at time zone 'Asia/Seoul', 'YYMMDD') || '-'
              || upper(substr(md5(v_order_id::text || clock_timestamp()::text), 1, 6));

  insert into public.orders (id, order_number, order_name, orderer_name, orderer_phone, orderer_email,
                             recipient_name, recipient_phone, postcode, address1, address2,
                             delivery_memo, subtotal, shipping_fee, total)
  values (v_order_id, v_number, '', v_name, v_phone, v_email,
          btrim(p_info->>'recipient_name'), v_rphone, btrim(p_info->>'postcode'),
          btrim(p_info->>'address1'), btrim(coalesce(p_info->>'address2', '')),
          btrim(coalesce(p_info->>'delivery_memo', '')), 0, 0, 0);

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > c_max_qty then
      raise exception 'INVALID_QUANTITY';
    end if;

    select v.id, v.stock, p.name, p.price + v.price_adjustment as unit_price,
           coalesce((select string_agg(ov.value, ' / ' order by o.sort_order)
                     from public.variant_option_values vov
                     join public.product_option_values ov on ov.id = vov.option_value_id
                     join public.product_options o on o.id = ov.option_id
                     where vov.variant_id = v.id), '') as option_label
      into v_variant
      from public.product_variants v
      join public.products p on p.id = v.product_id
     where v.id = (v_item->>'variant_id')::uuid
       and v.is_active and p.status = 'active';

    if not found then
      raise exception 'UNAVAILABLE_ITEM';
    end if;
    if v_variant.stock < v_qty then
      raise exception 'OUT_OF_STOCK';
    end if;

    insert into public.order_items (order_id, variant_id, product_name, option_label,
                                    unit_price, quantity, line_total)
    values (v_order_id, v_variant.id, v_variant.name, v_variant.option_label,
            v_variant.unit_price, v_qty, v_variant.unit_price * v_qty);

    v_subtotal := v_subtotal + v_variant.unit_price * v_qty;
    v_count := v_count + 1;
    if v_first_name is null then v_first_name := v_variant.name; end if;
  end loop;

  v_shipping := case when v_subtotal >= c_free_threshold then 0 else c_shipping_fee end;

  update public.orders o
     set subtotal = v_subtotal,
         shipping_fee = v_shipping,
         total = v_subtotal + v_shipping,
         order_name = case when v_count > 1 then v_first_name || ' 외 ' || (v_count - 1) || '건'
                           else v_first_name end
   where o.id = v_order_id;

  return query select o.id, o.order_number, o.order_name, o.total
                 from public.orders o where o.id = v_order_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 2) 결제 승인 직전: 금액 확인 + 재고 차감 (서버 토큰 필요)
--    재고가 모자라면 아무것도 바꾸지 않고 OUT_OF_STOCK 오류를 내요.
-- ---------------------------------------------------------------------
create function public.start_payment(p_order_id uuid, p_amount integer, p_token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_item  public.order_items;
begin
  perform private.check_server_token(p_token);

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;

  if v_order.status in ('paid', 'preparing', 'shipped', 'delivered') then
    return 'ALREADY_PAID';
  end if;
  if v_order.status <> 'pending_payment' then
    raise exception 'INVALID_STATUS';
  end if;
  if v_order.total <> p_amount then
    raise exception 'AMOUNT_MISMATCH';
  end if;

  for v_item in select * from public.order_items where order_id = p_order_id loop
    update public.product_variants
       set stock = stock - v_item.quantity
     where id = v_item.variant_id and stock >= v_item.quantity;
    if not found then
      raise exception 'OUT_OF_STOCK';
    end if;
  end loop;

  update public.orders set status = 'paying' where id = p_order_id;
  return 'OK';
end;
$$;

-- ---------------------------------------------------------------------
-- 3) 결제 승인 성공 → 결제 완료 (서버 토큰 필요)
-- ---------------------------------------------------------------------
create function public.finish_payment(p_order_id uuid, p_payment_key text, p_method text, p_token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_number text;
begin
  perform private.check_server_token(p_token);

  update public.orders
     set status = 'paid', payment_key = p_payment_key, payment_method = p_method, paid_at = now()
   where id = p_order_id and status = 'paying'
  returning order_number into v_number;

  if v_number is null then
    select order_number into v_number from public.orders
     where id = p_order_id and payment_key = p_payment_key;
  end if;
  if v_number is null then raise exception 'INVALID_STATUS'; end if;
  return v_number;
end;
$$;

-- ---------------------------------------------------------------------
-- 4) 결제 승인 실패 → 차감했던 재고를 되돌리고 "결제 실패"로 (서버 토큰 필요)
-- ---------------------------------------------------------------------
create function public.fail_payment(p_order_id uuid, p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.order_status;
begin
  perform private.check_server_token(p_token);

  select status into v_status from public.orders where id = p_order_id for update;
  if v_status = 'paying' then
    update public.product_variants v
       set stock = v.stock + i.quantity
      from public.order_items i
     where i.order_id = p_order_id and v.id = i.variant_id;
  end if;
  if v_status in ('paying', 'pending_payment') then
    update public.orders set status = 'payment_failed' where id = p_order_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 5) 비회원 주문 조회: 주문번호 + 주문자 휴대폰 번호가 맞을 때만
-- ---------------------------------------------------------------------
create function public.lookup_order(p_order_number text, p_phone text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'order_number', o.order_number,
    'status', o.status,
    'created_at', o.created_at,
    'paid_at', o.paid_at,
    'recipient_name', o.recipient_name,
    'address', o.address1 || case when o.address2 <> '' then ' ' || o.address2 else '' end,
    'postcode', o.postcode,
    'delivery_memo', o.delivery_memo,
    'tracking_number', o.tracking_number,
    'payment_method', o.payment_method,
    'subtotal', o.subtotal,
    'shipping_fee', o.shipping_fee,
    'total', o.total,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'product_name', i.product_name, 'option_label', i.option_label,
               'unit_price', i.unit_price, 'quantity', i.quantity, 'line_total', i.line_total)
             order by i.id)
        from public.order_items i where i.order_id = o.id), '[]'::jsonb)
  )
  from public.orders o
  where o.order_number = upper(btrim(p_order_number))
    and o.orderer_phone = regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')
    and o.status <> 'pending_payment';
$$;

-- 실행 권한: 기본으로 모두에게 열려 있는 권한을 거두고 필요한 것만 열어요.
revoke execute on function public.create_order(jsonb, jsonb) from public;
revoke execute on function public.start_payment(uuid, integer, text) from public;
revoke execute on function public.finish_payment(uuid, text, text, text) from public;
revoke execute on function public.fail_payment(uuid, text) from public;
revoke execute on function public.lookup_order(text, text) from public;
revoke execute on function private.check_server_token(text) from public;

grant execute on function public.create_order(jsonb, jsonb) to anon, authenticated;
grant execute on function public.start_payment(uuid, integer, text) to anon, authenticated;
grant execute on function public.finish_payment(uuid, text, text, text) to anon, authenticated;
grant execute on function public.fail_payment(uuid, text) to anon, authenticated;
grant execute on function public.lookup_order(text, text) to anon, authenticated;

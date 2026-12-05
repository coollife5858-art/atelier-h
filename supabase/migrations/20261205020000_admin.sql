-- 관리자: 관리자 표시, 관리자만 볼 수 있는 권한, 주문 처리 함수

-- 관리자 목록. private 스키마라서 바깥(API)에서는 보이지 않아요.
create table private.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 지금 로그인한 사람이 관리자인지
create function public.is_admin() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.admins where user_id = auth.uid());
$$;
revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 배송·취소 기록용 칸
alter table public.orders
  add column courier       text not null default '',
  add column shipped_at    timestamptz,
  add column delivered_at  timestamptz,
  add column cancelled_at  timestamptz,
  add column cancel_reason text not null default '';

-- 관리자는 판매 중이 아닌 상품까지 모두 볼 수 있어요.
create policy "관리자 상품 조회" on public.products for select to authenticated using ((select public.is_admin()));
create policy "관리자 이미지 조회" on public.product_images for select to authenticated using ((select public.is_admin()));
create policy "관리자 옵션 조회" on public.product_options for select to authenticated using ((select public.is_admin()));
create policy "관리자 옵션값 조회" on public.product_option_values for select to authenticated using ((select public.is_admin()));
create policy "관리자 조합 조회" on public.product_variants for select to authenticated using ((select public.is_admin()));
create policy "관리자 옵션 연결 조회" on public.variant_option_values for select to authenticated using ((select public.is_admin()));
create policy "관리자 상세정보 조회" on public.product_specs for select to authenticated using ((select public.is_admin()));

-- 관리자는 상품(가격·판매 상태)과 조합(재고·판매 여부)을 고칠 수 있어요.
create policy "관리자 상품 수정" on public.products for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "관리자 조합 수정" on public.product_variants for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- 주문은 관리자만 읽을 수 있어요. 상태 변경은 아래 함수로만 해요.
create policy "관리자 주문 조회" on public.orders for select to authenticated using ((select public.is_admin()));
create policy "관리자 주문 상품 조회" on public.order_items for select to authenticated using ((select public.is_admin()));

create function private.require_admin() returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function private.require_admin() from public;

-- 결제 완료 → 상품 준비 중
create function public.admin_mark_preparing(p_order_id uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.orders set status = 'preparing'
   where id = p_order_id and status = 'paid';
  if not found then raise exception 'INVALID_STATUS'; end if;
end;
$$;

-- 송장 입력 → 배송 중 (배송 중일 때는 송장 수정)
create function public.admin_ship_order(p_order_id uuid, p_courier text, p_tracking text) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if btrim(coalesce(p_courier, '')) = '' or btrim(coalesce(p_tracking, '')) = ''
     or length(p_courier) > 30 or length(p_tracking) > 40 then
    raise exception 'INVALID_INFO';
  end if;
  update public.orders
     set status = 'shipped',
         courier = btrim(p_courier),
         tracking_number = btrim(p_tracking),
         shipped_at = coalesce(shipped_at, now())
   where id = p_order_id and status in ('paid', 'preparing', 'shipped');
  if not found then raise exception 'INVALID_STATUS'; end if;
end;
$$;

-- 배송 중 → 배송 완료
create function public.admin_mark_delivered(p_order_id uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.orders set status = 'delivered', delivered_at = now()
   where id = p_order_id and status = 'shipped';
  if not found then raise exception 'INVALID_STATUS'; end if;
end;
$$;

-- 주문 취소: 서버가 토스 환불을 마친 뒤에 불러요. 재고를 되돌려요.
create function public.admin_cancel_order(p_order_id uuid, p_reason text) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.order_status;
begin
  perform private.require_admin();
  select status into v_status from public.orders where id = p_order_id for update;
  if v_status is null then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_status = 'cancelled' then return; end if;
  if v_status not in ('paid', 'preparing') then raise exception 'INVALID_STATUS'; end if;

  update public.product_variants v
     set stock = v.stock + i.quantity
    from public.order_items i
   where i.order_id = p_order_id and v.id = i.variant_id;

  update public.orders
     set status = 'cancelled', cancelled_at = now(),
         cancel_reason = left(btrim(coalesce(p_reason, '')), 200)
   where id = p_order_id;
end;
$$;

revoke execute on function public.admin_mark_preparing(uuid) from public;
revoke execute on function public.admin_ship_order(uuid, text, text) from public;
revoke execute on function public.admin_mark_delivered(uuid) from public;
revoke execute on function public.admin_cancel_order(uuid, text) from public;
grant execute on function public.admin_mark_preparing(uuid) to authenticated;
grant execute on function public.admin_ship_order(uuid, text, text) to authenticated;
grant execute on function public.admin_mark_delivered(uuid) to authenticated;
grant execute on function public.admin_cancel_order(uuid, text) to authenticated;

-- 비회원 주문 조회에 택배사도 보여줘요.
create or replace function public.lookup_order(p_order_number text, p_phone text)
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
    'courier', o.courier,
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

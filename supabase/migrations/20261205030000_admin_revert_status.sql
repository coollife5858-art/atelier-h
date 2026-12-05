-- 관리자가 잘못 누른 경우 한 단계 되돌리기 (취소·환불은 되돌릴 수 없어요)
create function public.admin_revert_status(p_order_id uuid) returns text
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

  if v_status = 'delivered' then
    update public.orders set status = 'shipped', delivered_at = null where id = p_order_id;
    return 'shipped';
  elsif v_status = 'shipped' then
    update public.orders
       set status = 'preparing', shipped_at = null, courier = '', tracking_number = null
     where id = p_order_id;
    return 'preparing';
  elsif v_status = 'preparing' then
    update public.orders set status = 'paid' where id = p_order_id;
    return 'paid';
  end if;
  raise exception 'INVALID_STATUS';
end;
$$;
revoke execute on function public.admin_revert_status(uuid) from public;
grant execute on function public.admin_revert_status(uuid) to authenticated;

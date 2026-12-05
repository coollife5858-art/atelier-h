-- Supabase는 새 함수에 비로그인(anon) 실행 권한을 기본으로 줘요. 관리자 함수에서는 빼요.
-- (함수 안에서도 관리자인지 검사하지만, 문을 두 겹으로 잠가요.)
revoke execute on function public.admin_mark_preparing(uuid) from anon;
revoke execute on function public.admin_ship_order(uuid, text, text) from anon;
revoke execute on function public.admin_mark_delivered(uuid) from anon;
revoke execute on function public.admin_cancel_order(uuid, text) from anon;
revoke execute on function public.admin_revert_status(uuid) from anon;
revoke execute on function public.admin_create_product(jsonb) from anon;
revoke execute on function public.admin_update_product(uuid, jsonb) from anon;

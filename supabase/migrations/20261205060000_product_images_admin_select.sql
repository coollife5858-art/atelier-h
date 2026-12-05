-- 사진 파일을 지울 때 저장소는 "읽기" 권한도 확인해요. 관리자에게 목록 읽기를 열어 줘요.
-- (손님은 공개 주소로 사진을 보기만 하고, 파일 목록은 볼 수 없어요.)
create policy "관리자 상품 사진 목록" on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));

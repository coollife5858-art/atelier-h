-- =====================================================================
-- 개발용 예시 데이터. 실제 상품이 준비되면 관리자 페이지에서 바꿔요.
-- 여러 번 실행해도 되도록, 먼저 예시 데이터를 지우고 다시 넣어요.
-- =====================================================================
delete from public.products where slug in
  ('mini-tote', 'leather-card-wallet', 'silver-hoop-earrings', 'linen-pouch');
delete from public.categories where slug in ('bags', 'small-leather', 'jewelry');

insert into public.categories (name, slug, sort_order) values
  ('가방', 'bags', 1),
  ('가죽 소품', 'small-leather', 2),
  ('주얼리', 'jewelry', 3);

-- 1) 미니 토트백: 옵션 1개(색상) → 조합 3개, 카멜은 품절
with p as (
  insert into public.products (category_id, name, slug, description, price, status)
  select id, '미니 토트백', 'mini-tote',
         '매일 들기 좋은 작은 크기의 토트백. 부드러운 소가죽으로 손에 감기는 느낌이 좋아요.',
         89000, 'active'
  from public.categories where slug = 'bags'
  returning id
), o as (
  insert into public.product_options (product_id, name, sort_order)
  select id, '색상', 1 from p returning id
), ov as (
  insert into public.product_option_values (option_id, value, sort_order)
  select o.id, v.value, v.ord from o,
    (values ('블랙', 1), ('아이보리', 2), ('카멜', 3)) as v(value, ord)
  returning id, value
), va as (
  insert into public.product_variants (product_id, sku, stock)
  select p.id, s.sku, s.stock from p,
    (values ('TOTE-BK', 12), ('TOTE-IV', 5), ('TOTE-CM', 0)) as s(sku, stock)
  returning id, sku
)
insert into public.variant_option_values (variant_id, option_value_id)
select va.id, ov.id from va join ov on
  (va.sku, ov.value) in (('TOTE-BK','블랙'), ('TOTE-IV','아이보리'), ('TOTE-CM','카멜'));

insert into public.product_specs (product_id, label, value, sort_order)
select p.id, s.label, s.value, s.ord
from public.products p,
  (values ('종류', '토트백', 1), ('소재', '겉감 소가죽 / 안감 면', 2),
          ('색상', '블랙, 아이보리, 카멜', 3), ('크기', '가로 24 × 세로 20 × 폭 10cm', 4),
          ('제조자', 'Atelier H', 5), ('제조국', '대한민국', 6),
          ('취급 시 주의사항', '물기와 직사광선을 피해 보관해 주세요.', 7),
          ('품질보증기준', '구입 후 1년 이내 제조상 결함 무상 수선', 8),
          ('A/S 책임자와 전화번호', 'Atelier H 고객센터', 9))
  as s(label, value, ord)
where p.slug = 'mini-tote';

-- 2) 레더 카드지갑: 옵션 2개(색상 × 각인) → 조합 4개, 각인은 +5,000원
with p as (
  insert into public.products (category_id, name, slug, description, price, status)
  select id, '레더 카드지갑', 'leather-card-wallet',
         '카드 6장이 들어가는 슬림한 카드지갑. 원하는 이니셜을 각인해 드려요.',
         39000, 'active'
  from public.categories where slug = 'small-leather'
  returning id
), o as (
  insert into public.product_options (product_id, name, sort_order)
  select p.id, x.name, x.ord from p, (values ('색상', 1), ('각인', 2)) as x(name, ord)
  returning id, name
), ov as (
  insert into public.product_option_values (option_id, value, sort_order)
  select o.id, v.value, v.ord from o join
    (values ('색상','블랙',1), ('색상','탄',2), ('각인','없음',1), ('각인','이니셜 각인',2))
      as v(opt, value, ord) on v.opt = o.name
  returning id, value
), va as (
  insert into public.product_variants (product_id, sku, price_adjustment, stock)
  select p.id, s.sku, s.adj, s.stock from p,
    (values ('CARD-BK', 0, 20), ('CARD-BK-ENG', 5000, 20),
            ('CARD-TN', 0, 8),  ('CARD-TN-ENG', 5000, 8)) as s(sku, adj, stock)
  returning id, sku
)
insert into public.variant_option_values (variant_id, option_value_id)
select va.id, ov.id from va join ov on
  (va.sku, ov.value) in (
    ('CARD-BK','블랙'), ('CARD-BK','없음'),
    ('CARD-BK-ENG','블랙'), ('CARD-BK-ENG','이니셜 각인'),
    ('CARD-TN','탄'), ('CARD-TN','없음'),
    ('CARD-TN-ENG','탄'), ('CARD-TN-ENG','이니셜 각인'));

insert into public.product_specs (product_id, label, value, sort_order)
select p.id, s.label, s.value, s.ord
from public.products p,
  (values ('종류', '카드지갑', 1), ('소재', '소가죽', 2), ('색상', '블랙, 탄', 3),
          ('크기', '가로 10.5 × 세로 7.5cm', 4), ('제조국', '대한민국', 5))
  as s(label, value, ord)
where p.slug = 'leather-card-wallet';

-- 3) 실버 후프 귀걸이: 옵션 없음 → 조합 1개(옵션값 없음)
with p as (
  insert into public.products (category_id, name, slug, description, price, status)
  select id, '실버 후프 귀걸이', 'silver-hoop-earrings',
         '은은한 광택의 925 실버 후프. 어떤 옷에도 잘 어울려요.',
         29000, 'active'
  from public.categories where slug = 'jewelry'
  returning id
)
insert into public.product_variants (product_id, sku, stock)
select id, 'HOOP-SV', 15 from p;

insert into public.product_specs (product_id, label, value, sort_order)
select p.id, s.label, s.value, s.ord
from public.products p,
  (values ('소재·순도', '925 실버', 1), ('크기', '지름 1.8cm', 2), ('제조국', '대한민국', 3),
          ('착용 시 주의사항', '금속 알레르기가 있는 분은 착용에 주의해 주세요.', 4))
  as s(label, value, ord)
where p.slug = 'silver-hoop-earrings';

-- 4) 린넨 파우치: 준비 중(draft) → 손님에게는 보이지 않아야 해요 (보안 규칙 확인용)
with p as (
  insert into public.products (category_id, name, slug, description, price, status)
  select id, '린넨 파우치', 'linen-pouch', '준비 중인 상품이에요.', 19000, 'draft'
  from public.categories where slug = 'bags'
  returning id
)
insert into public.product_variants (product_id, sku, stock)
select id, 'POUCH-NT', 10 from p;

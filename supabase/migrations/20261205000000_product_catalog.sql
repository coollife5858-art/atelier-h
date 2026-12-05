-- =====================================================================
-- 상품 카탈로그: 카테고리, 상품, 이미지, 옵션, 옵션 조합(재고), 상품정보고시
--
-- 핵심 규칙
-- * 재고는 항상 "옵션 조합(product_variants)" 단위로 관리해요.
--   옵션이 없는 상품도 조합을 1개(옵션값 없음) 가져요.
-- * 가격은 원 단위 정수(integer)로 저장해요. 소수점 오차가 생기지 않아요.
-- * 손님(비로그인 포함)은 "판매 중" 상품만 읽을 수 있고, 아무것도 쓸 수 없어요.
--   쓰기 권한은 관리자 기능을 만들 때 따로 열어요.
-- =====================================================================

create type public.product_status as enum ('draft', 'active', 'hidden');

-- 카테고리: 가방, 주얼리 등. 나중에 의류·리빙을 추가해도 행만 추가하면 돼요.
create table public.categories (
  id          bigint generated always as identity primary key,
  name        text not null,
  slug        text not null unique,          -- 주소에 쓰는 영문 이름 (예: bags)
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

-- 상품: 모든 품목에 공통인 항목만 둬요.
create table public.products (
  id           uuid primary key default gen_random_uuid(),
  category_id  bigint references public.categories (id) on delete set null,
  name         text not null,
  slug         text not null unique,         -- 상품 주소 (예: /products/mini-tote)
  description  text not null default '',
  price        integer not null check (price >= 0),   -- 기본 판매가(원)
  status       public.product_status not null default 'draft',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index products_category_id_idx on public.products (category_id);
create index products_status_idx on public.products (status);

-- 상품 이미지: 여러 장, sort_order 순서로 보여줘요.
create table public.product_images (
  id          bigint generated always as identity primary key,
  product_id  uuid not null references public.products (id) on delete cascade,
  url         text not null,
  alt         text not null default '',
  sort_order  integer not null default 0
);
create index product_images_product_id_idx on public.product_images (product_id);

-- 옵션 종류: 이름을 자유롭게 정해요 (예: 색상, 사이즈, 각인 문구).
create table public.product_options (
  id          bigint generated always as identity primary key,
  product_id  uuid not null references public.products (id) on delete cascade,
  name        text not null,
  sort_order  integer not null default 0,
  unique (product_id, name)
);

-- 옵션 값: 색상 → 블랙, 아이보리 …
create table public.product_option_values (
  id          bigint generated always as identity primary key,
  option_id   bigint not null references public.product_options (id) on delete cascade,
  value       text not null,
  sort_order  integer not null default 0,
  unique (option_id, value)
);

-- 옵션 조합 = 실제로 팔리고 재고가 있는 단위 (예: 블랙 / 라지).
create table public.product_variants (
  id                uuid primary key default gen_random_uuid(),
  product_id        uuid not null references public.products (id) on delete cascade,
  sku               text unique,                         -- 관리용 품번 (선택)
  price_adjustment  integer not null default 0,          -- 기본가에 더하는 금액(원)
  stock             integer not null default 0 check (stock >= 0),
  is_active         boolean not null default true,
  created_at        timestamptz not null default now()
);
create index product_variants_product_id_idx on public.product_variants (product_id);

-- 조합 ↔ 옵션 값 연결 (블랙/라지 조합 = "블랙" 값 + "라지" 값)
create table public.variant_option_values (
  variant_id       uuid   not null references public.product_variants (id) on delete cascade,
  option_value_id  bigint not null references public.product_option_values (id) on delete cascade,
  primary key (variant_id, option_value_id)
);
create index variant_option_values_option_value_id_idx
  on public.variant_option_values (option_value_id);

-- 상품정보제공고시 / 상세 정보: "항목: 값" 목록 (예: 소재: 소가죽)
create table public.product_specs (
  id          bigint generated always as identity primary key,
  product_id  uuid not null references public.products (id) on delete cascade,
  label       text not null,
  value       text not null,
  sort_order  integer not null default 0
);
create index product_specs_product_id_idx on public.product_specs (product_id);

-- updated_at 자동 갱신
create function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 보안(RLS): 켜 두면 정책으로 허용한 것만 할 수 있어요.
-- ---------------------------------------------------------------------
alter table public.categories            enable row level security;
alter table public.products              enable row level security;
alter table public.product_images        enable row level security;
alter table public.product_options       enable row level security;
alter table public.product_option_values enable row level security;
alter table public.product_variants      enable row level security;
alter table public.variant_option_values enable row level security;
alter table public.product_specs         enable row level security;

create policy "누구나 카테고리 조회" on public.categories
  for select to anon, authenticated using (true);

create policy "누구나 판매 중 상품 조회" on public.products
  for select to anon, authenticated using (status = 'active');

-- 하위 테이블은 "부모 상품이 판매 중"일 때만 보여요.
create policy "판매 중 상품의 이미지 조회" on public.product_images
  for select to anon, authenticated
  using (exists (select 1 from public.products p
                 where p.id = product_id and p.status = 'active'));

create policy "판매 중 상품의 옵션 조회" on public.product_options
  for select to anon, authenticated
  using (exists (select 1 from public.products p
                 where p.id = product_id and p.status = 'active'));

create policy "판매 중 상품의 옵션값 조회" on public.product_option_values
  for select to anon, authenticated
  using (exists (select 1 from public.product_options o
                 join public.products p on p.id = o.product_id
                 where o.id = option_id and p.status = 'active'));

create policy "판매 중 상품의 조합 조회" on public.product_variants
  for select to anon, authenticated
  using (is_active and exists (select 1 from public.products p
                 where p.id = product_id and p.status = 'active'));

create policy "판매 중 조합의 옵션 연결 조회" on public.variant_option_values
  for select to anon, authenticated
  using (exists (select 1 from public.product_variants v
                 join public.products p on p.id = v.product_id
                 where v.id = variant_id and v.is_active and p.status = 'active'));

create policy "판매 중 상품의 상세정보 조회" on public.product_specs
  for select to anon, authenticated
  using (exists (select 1 from public.products p
                 where p.id = product_id and p.status = 'active'));

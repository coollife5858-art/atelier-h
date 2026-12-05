import { cacheLife } from "next/cache";
import { connection } from "next/server";

import { createPublicClient } from "@/lib/supabase/public";

/**
 * 상품 데이터를 읽어 오는 함수들이에요.
 * 보안 규칙(RLS) 덕분에 손님에게는 "판매 중" 상품만 돌아와요.
 * 재고가 바로 반영되도록 매 요청마다 새로 읽어요(캐시하지 않아요).
 */

const byOrder = (a: { sort_order: number }, b: { sort_order: number }) =>
  a.sort_order - b.sort_order;

/** 상품 목록: 카드에 필요한 정보와 "전부 품절인지" 여부 */
export async function listProducts() {
  await connection();
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      `id, name, slug, price,
       category:categories ( name, slug ),
       images:product_images ( url, alt, sort_order ),
       variants:product_variants ( stock )`,
    )
    .order("created_at", { ascending: true });

  if (error) throw error;

  return data.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    price: p.price,
    category: p.category,
    image: [...p.images].sort(byOrder)[0] ?? null,
    soldOut: p.variants.every((v) => v.stock <= 0),
  }));
}

/** 상품 상세: 옵션, 옵션 조합(가격·재고), 상품정보고시까지 */
export async function getProduct(slug: string) {
  await connection();
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      `id, name, slug, description, price,
       category:categories ( name, slug ),
       images:product_images ( url, alt, sort_order ),
       options:product_options ( id, name, sort_order,
         values:product_option_values ( id, value, sort_order ) ),
       variants:product_variants ( id, price_adjustment, stock,
         links:variant_option_values ( option_value_id ) ),
       specs:product_specs ( label, value, sort_order )`,
    )
    .eq("slug", slug)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    description: data.description,
    price: data.price,
    category: data.category,
    images: [...data.images].sort(byOrder),
    options: [...data.options].sort(byOrder).map((o) => ({
      id: o.id,
      name: o.name,
      values: [...o.values].sort(byOrder).map(({ id, value }) => ({ id, value })),
    })),
    variants: data.variants.map((v) => ({
      id: v.id,
      price: data.price + v.price_adjustment,
      stock: v.stock,
      optionValueIds: v.links.map((l) => l.option_value_id),
    })),
    specs: [...data.specs].sort(byOrder).map(({ label, value }) => ({ label, value })),
  };
}

export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProduct>>>;

/** 브라우저 탭 제목용 상품 이름. 자주 바뀌지 않아서 1시간 동안 캐시해요. */
export async function getProductName(slug: string) {
  "use cache";
  cacheLife("hours");
  const { data } = await createPublicClient()
    .from("products")
    .select("name")
    .eq("slug", slug)
    .maybeSingle();
  return data?.name ?? null;
}

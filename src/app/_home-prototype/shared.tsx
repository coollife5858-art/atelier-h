// PROTOTYPE: 홈 디자인 시안들이 같이 쓰는 데이터 모양과 작은 조각
import Link from "next/link";

import { ProductImage } from "@/components/product-image";
import type { listProducts } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";

export type HomeProduct = Awaited<ReturnType<typeof listProducts>>[number];

/** 상품에서 분류 목록 뽑기 (분류마다 대표 사진 1장) */
export function categoriesOf(products: HomeProduct[]) {
  type Category = { name: string; slug: string; image: HomeProduct["image"] | null; count: number };
  const map = new Map<string, Category>();
  for (const p of products) {
    if (!p.category) continue;
    const c: Category = map.get(p.category.slug) ?? { ...p.category, image: null, count: 0 };
    c.count++;
    c.image ??= p.image;
    map.set(p.category.slug, c);
  }
  return [...map.values()];
}

export function PriceLine({ p }: { p: HomeProduct }) {
  return p.soldOut ? <span className="text-muted-foreground">품절</span> : <>{formatPrice(p.price)}</>;
}

export function ProductLink({ p, className, imageClassName }: { p: HomeProduct; className?: string; imageClassName?: string }) {
  return (
    <Link href={`/products/${p.slug}`} className={`group block ${className ?? ""}`}>
      <ProductImage image={p.image} name={p.name} className={`transition duration-500 group-hover:opacity-85 ${imageClassName ?? ""}`} />
      <div className="mt-3 flex items-baseline justify-between gap-3 text-sm">
        <span>{p.name}</span>
        <span className="shrink-0 text-muted-foreground"><PriceLine p={p} /></span>
      </div>
    </Link>
  );
}

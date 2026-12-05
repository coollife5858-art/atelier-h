import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ProductImage } from "@/components/product-image";
import { listProducts } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";

export const metadata: Metadata = { title: "전체 상품" };

export default function ProductsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <div className="mb-12">
        <h1 className="font-serif text-5xl italic">All products</h1>
        <p className="mt-2 text-sm text-muted-foreground">전체 상품</p>
      </div>
      {/* 제목은 바로 보이고, 상품 목록은 DB에서 읽어 오는 동안 빈 카드가 보여요. */}
      <Suspense fallback={<ProductGridSkeleton />}>
        <ProductGrid />
      </Suspense>
    </main>
  );
}

async function ProductGrid() {
  const products = await listProducts();

  if (products.length === 0) {
    return <p className="text-muted-foreground">아직 판매 중인 상품이 없어요.</p>;
  }

  return (
    <ul className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-3">
      {products.map((p) => (
        <li key={p.id}>
          <Link href={`/products/${p.slug}`} className="group block">
            <ProductImage
              image={p.image}
              name={p.name}
              className="transition duration-500 group-hover:opacity-85"
            />
            <p className="mt-3 text-xs tracking-wide text-muted-foreground">{p.category?.name}</p>
            <div className="mt-1 flex items-baseline justify-between gap-3 text-sm">
              <span>{p.name}</span>
              <span className="shrink-0 text-muted-foreground">{p.soldOut ? "품절" : formatPrice(p.price)}</span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ProductGridSkeleton() {
  return (
    <ul className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <li key={i}>
          <div className="aspect-square animate-pulse rounded-md bg-muted" />
          <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-muted" />
          <div className="mt-2 h-4 w-1/3 animate-pulse rounded bg-muted" />
        </li>
      ))}
    </ul>
  );
}

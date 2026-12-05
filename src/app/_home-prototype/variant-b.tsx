// PROTOTYPE 시안 B — 카탈로그: 큰 사진 없이 글자로 시작하고, 바로 전체 상품을 촘촘하게 (쇼핑 먼저)
import Link from "next/link";

import { ProductImage } from "@/components/product-image";

import { categoriesOf, PriceLine, type HomeProduct } from "./shared";

export const nameB = "카탈로그";

export function VariantB({ products }: { products: HomeProduct[] }) {
  const categories = categoriesOf(products);

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-6">
      {/* 글자만으로 된 머리말 */}
      <section className="grid gap-8 border-b border-border py-16 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <h1 className="font-serif text-5xl leading-tight sm:text-6xl">
            Objects, made <em>slowly</em>.
          </h1>
          <p className="mt-4 max-w-lg text-muted-foreground">
            손끝에서 완성되는 일상의 소품 — 가방, 가죽 소품, 주얼리를 작은 공방에서 하나씩 만들어요.
          </p>
        </div>
        <dl className="flex gap-10 text-sm">
          <div><dt className="text-muted-foreground">배송비</dt><dd className="mt-1">5만 원 이상 무료</dd></div>
          <div><dt className="text-muted-foreground">상품</dt><dd className="mt-1">{products.length}개</dd></div>
        </dl>
      </section>

      {/* 분류 글자 탭 */}
      <nav className="sticky top-0 z-10 -mx-6 flex gap-6 overflow-x-auto bg-background/90 px-6 py-4 text-sm backdrop-blur">
        <span className="border-b border-foreground pb-1">전체</span>
        {categories.map((c) => (
          <Link key={c.slug} href="/products" className="pb-1 text-muted-foreground hover:text-foreground">
            {c.name} <sup className="text-[10px]">{c.count}</sup>
          </Link>
        ))}
      </nav>

      {/* 촘촘한 4열 상품 격자, 번호가 붙은 목록처럼 */}
      <section className="grid grid-cols-2 gap-x-4 gap-y-12 py-8 md:grid-cols-4">
        {products.map((p, i) => (
          <Link key={p.id} href={`/products/${p.slug}`} className="group block">
            <ProductImage image={p.image} name={p.name} className="rounded-none transition group-hover:opacity-85" />
            <div className="mt-3 grid grid-cols-[2rem_1fr] text-sm">
              <span className="font-serif text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <p>{p.name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{p.category?.name}</p>
                <p className="mt-2"><PriceLine p={p} /></p>
              </div>
            </div>
          </Link>
        ))}
      </section>

      {/* 아래쪽 안내 세 칸 */}
      <section className="grid gap-px border-y border-border bg-border text-sm sm:grid-cols-3">
        {[
          ["무료 배송", "5만 원 이상 구매 시 무료, 그 외 3,000원"],
          ["비회원 주문", "가입 없이 주문하고 주문번호로 조회해요"],
          ["수선 안내", "구입 후 1년 동안 제조상 결함은 무상 수선"],
        ].map(([t, d]) => (
          <div key={t} className="bg-background py-8 sm:px-6">
            <p className="font-medium">{t}</p>
            <p className="mt-1 text-muted-foreground">{d}</p>
          </div>
        ))}
      </section>
      <div className="h-24" />
    </main>
  );
}

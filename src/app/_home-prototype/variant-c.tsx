// PROTOTYPE 시안 C — 공방 이야기: 좌우 나눈 첫 화면 → 옆으로 넘기는 상품 줄 → 만드는 과정 → 분류 타일
import Link from "next/link";

import { ProductImage } from "@/components/product-image";

import { categoriesOf, PriceLine, type HomeProduct } from "./shared";

export const nameC = "공방 이야기";

export function VariantC({ products }: { products: HomeProduct[] }) {
  const withImage = products.filter((p) => p.image);
  const hero = withImage[0] ?? products[0];
  const categories = categoriesOf(products);

  return (
    <main className="flex-1">
      {/* 왼쪽 글, 오른쪽 사진 */}
      <section className="grid md:min-h-[80vh] md:grid-cols-2">
        <div className="flex flex-col justify-center bg-[#efe6da] px-8 py-20 md:px-16">
          <p className="text-sm text-[#8a7f70]">Since 2026 · Seoul</p>
          <h1 className="mt-6 text-4xl/tight font-semibold tracking-tight sm:text-5xl/tight">
            천천히 만든 것은<br />오래 남아요.
          </h1>
          <p className="mt-6 max-w-sm text-[#6f6a62]">
            Atelier H는 가죽과 은으로 매일 쓰는 소품을 만드는 작은 공방이에요. 재단부터 마감까지 한 사람의 손을 거쳐요.
          </p>
          <div className="mt-10 flex gap-3">
            <Link href="/products" className="rounded-full bg-[#2b2925] px-7 py-3 text-sm text-[#faf8f5]">상품 보기</Link>
            <a href="#process" className="rounded-full border border-[#2b2925]/30 px-7 py-3 text-sm">만드는 과정</a>
          </div>
        </div>
        <div className="relative min-h-80 bg-muted">
          {hero && <ProductImage image={hero.image} name={hero.name} className="absolute inset-0 aspect-auto h-full rounded-none" />}
          {hero && (
            <Link
              href={`/products/${hero.slug}`}
              className="absolute bottom-6 left-6 rounded-full bg-background/90 px-4 py-2 text-sm backdrop-blur"
            >
              {hero.name} · <PriceLine p={hero} />
            </Link>
          )}
        </div>
      </section>

      {/* 옆으로 넘기는 상품 줄 */}
      <section className="py-20">
        <div className="mx-auto mb-8 flex max-w-6xl items-end justify-between px-6">
          <h2 className="text-2xl font-semibold tracking-tight">지금 만나볼 수 있는 것들</h2>
          <Link href="/products" className="text-sm text-muted-foreground hover:text-foreground">전체 상품 →</Link>
        </div>
        <ul className="flex snap-x gap-5 overflow-x-auto px-6 pb-4 md:px-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))]">
          {products.map((p) => (
            <li key={p.id} className="w-64 shrink-0 snap-start">
              <Link href={`/products/${p.slug}`} className="group block">
                <ProductImage image={p.image} name={p.name} className="rounded-2xl transition group-hover:opacity-85" />
                <p className="mt-3 text-sm">{p.name}</p>
                <p className="text-sm font-semibold"><PriceLine p={p} /></p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 만드는 과정 */}
      <section id="process" className="bg-[#2b2925] py-24 text-[#faf8f5]">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-2xl font-semibold tracking-tight">하나가 만들어지기까지</h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              ["재료 고르기", "결이 고운 소가죽과 925 실버만 골라 써요."],
              ["손으로 만들기", "재단, 바느질, 마감까지 공방에서 직접 해요."],
              ["오래 쓰기", "1년 무상 수선으로 오래 쓸 수 있게 돌봐요."],
            ].map(([t, d], i) => (
              <li key={t} className="border-t border-[#faf8f5]/20 pt-6">
                <span className="font-serif text-5xl text-[#c9b79c]">{i + 1}</span>
                <p className="mt-4 text-lg">{t}</p>
                <p className="mt-2 text-sm text-[#faf8f5]/70">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 분류 타일 */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-6xl px-6 py-20">
          <div className="grid gap-4 sm:grid-cols-3">
            {categories.map((c) => (
              <Link
                key={c.slug}
                href="/products"
                className="flex items-center gap-4 rounded-2xl bg-[#efe6da] p-4 transition hover:bg-[#e6d9c7]"
              >
                <ProductImage image={c.image} name={c.name} className="size-20 shrink-0 rounded-xl" />
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-sm text-[#8a7f70]">{c.count}개 상품</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

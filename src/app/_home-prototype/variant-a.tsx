// PROTOTYPE 시안 A — 매거진: 화면 가득 큰 사진 → 비대칭 상품 배치 → 브랜드 이야기 → 분류
import Link from "next/link";

import { ProductImage } from "@/components/product-image";

import { categoriesOf, ProductLink, type HomeProduct } from "./shared";

export const nameA = "매거진";

export function VariantA({ products }: { products: HomeProduct[] }) {
  const hero = products.find((p) => p.image) ?? products[0];
  const [first, second, third, ...rest] = products;
  const categories = categoriesOf(products);

  return (
    <main className="flex-1">
      {/* 큰 사진 위에 브랜드 이름 */}
      <section className="relative h-[78vh] min-h-[480px] overflow-hidden bg-[#2b2925]">
        {hero?.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={hero.image.url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
        <div className="relative mx-auto flex h-full max-w-6xl flex-col justify-end px-6 pb-16 text-[#faf8f5]">
          <p className="mb-4 text-xs tracking-[0.4em] uppercase">Handmade objects for everyday</p>
          <h1 className="font-serif text-6xl leading-none sm:text-8xl">Atelier H</h1>
          <p className="mt-6 max-w-md text-base/7 text-[#faf8f5]/85">
            손끝에서 완성되는 일상의 소품.<br />오래 곁에 두고 싶은 것들을 천천히 만듭니다.
          </p>
          <Link href="/products" className="mt-8 w-fit border-b border-[#faf8f5] pb-1 text-sm tracking-wide">
            컬렉션 보기 →
          </Link>
        </div>
      </section>

      {/* 비대칭 배치: 큰 상품 하나 + 작은 상품 둘 */}
      <section className="mx-auto max-w-6xl px-6 py-24">
        <div className="mb-12 flex items-end justify-between">
          <h2 className="font-serif text-4xl italic">New arrivals</h2>
          <Link href="/products" className="text-sm text-muted-foreground hover:text-foreground">전체 보기</Link>
        </div>
        <div className="grid gap-10 md:grid-cols-12">
          {first && <ProductLink p={first} className="md:col-span-7" />}
          <div className="grid gap-10 md:col-span-5 md:pt-32">
            {second && <ProductLink p={second} />}
            {third && <ProductLink p={third} className="md:w-3/4 md:justify-self-end" />}
          </div>
        </div>
        {rest.length > 0 && (
          <div className="mt-16 grid grid-cols-2 gap-10 md:grid-cols-4">
            {rest.map((p) => <ProductLink key={p.id} p={p} />)}
          </div>
        )}
      </section>

      {/* 브랜드 이야기 띠 */}
      <section className="bg-[#2b2925] py-28 text-[#faf8f5]">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <p className="font-serif text-3xl/snug italic sm:text-4xl/snug">
            &ldquo;좋은 물건은 쓰는 사람의 시간과 함께 아름다워진다고 믿어요.&rdquo;
          </p>
          <p className="mt-8 text-sm tracking-[0.3em] text-[#faf8f5]/60 uppercase">— Atelier H</p>
        </div>
      </section>

      {/* 분류 */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="mb-10 font-serif text-4xl italic">Shop by category</h2>
          <div className="grid gap-6 sm:grid-cols-3">
            {categories.map((c) => (
              <Link key={c.slug} href="/products" className="group relative block overflow-hidden rounded-md">
                <ProductImage image={c.image} name={c.name} className="transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/50 to-transparent p-5 text-[#faf8f5]">
                  <span className="text-lg">{c.name}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

import Link from "next/link";
import { Suspense } from "react";

import { ProductImage } from "@/components/product-image";
import { listProducts } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";

/**
 * 홈 화면 (매거진 스타일)
 * ① 화면 가득 큰 사진 + 브랜드 이름 → ② 신상품 비대칭 배치 → ③ 브랜드 한마디 → ④ 분류별 보기
 * 큰 사진은 첫 번째 상품의 대표 사진을 써요. 문구는 아래 BRAND 값만 바꾸면 돼요.
 */
const BRAND = {
  tagline: "Handmade objects for everyday",
  intro: ["손끝에서 완성되는 일상의 소품.", "오래 곁에 두고 싶은 것들을 천천히 만듭니다."],
  quote: "좋은 물건은 쓰는 사람의 시간과 함께 아름다워진다고 믿어요.",
};

type Product = Awaited<ReturnType<typeof listProducts>>[number];

export default function Home() {
  return (
    <main className="flex-1">
      <Suspense fallback={<HomeSkeleton />}>
        <HomeContent />
      </Suspense>
    </main>
  );
}

async function HomeContent() {
  const products = await listProducts();
  const hero = products.find((p) => p.image);
  const [first, second, third, ...rest] = products;

  return (
    <>
      <Hero image={hero?.image.url ?? null} />

      {products.length > 0 && (
        <section className="mx-auto max-w-6xl px-6 py-24">
          <div className="mb-12 flex items-end justify-between">
            <h2 className="font-serif text-4xl italic">New arrivals</h2>
            <Link href="/products" className="text-sm text-muted-foreground hover:text-foreground">
              전체 보기
            </Link>
          </div>
          {/* 큰 상품 하나 + 오른쪽에 조금 내려온 작은 상품 둘 */}
          <div className="grid gap-10 md:grid-cols-12">
            {first && <ProductCard p={first} className="md:col-span-7" />}
            <div className="grid content-start gap-10 md:col-span-5 md:pt-32">
              {second && <ProductCard p={second} />}
              {third && <ProductCard p={third} className="md:w-3/4 md:justify-self-end" />}
            </div>
          </div>
          {rest.length > 0 && (
            <div className="mt-16 grid grid-cols-2 gap-10 md:grid-cols-4">
              {rest.slice(0, 8).map((p) => (
                <ProductCard key={p.id} p={p} />
              ))}
            </div>
          )}
        </section>
      )}

      <section className="bg-primary py-28 text-primary-foreground">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <p className="font-serif text-3xl/snug italic sm:text-4xl/snug">&ldquo;{BRAND.quote}&rdquo;</p>
          <p className="mt-8 text-sm tracking-[0.3em] text-primary-foreground/60 uppercase">— Atelier H</p>
        </div>
      </section>

      <Categories products={products} />
    </>
  );
}

function Hero({ image }: { image: string | null }) {
  return (
    <section className="relative h-[78vh] min-h-[480px] overflow-hidden bg-primary">
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
      <div className="relative mx-auto flex h-full max-w-6xl flex-col justify-end px-6 pb-16 text-primary-foreground">
        <p className="mb-4 text-xs tracking-[0.4em] uppercase">{BRAND.tagline}</p>
        <h1 className="font-serif text-6xl leading-none sm:text-8xl">Atelier H</h1>
        <p className="mt-6 max-w-md text-base/7 text-primary-foreground/85">
          {BRAND.intro.map((line, i) => (
            <span key={i} className="block">{line}</span>
          ))}
        </p>
        <Link href="/products" className="mt-8 w-fit border-b border-primary-foreground pb-1 text-sm tracking-wide">
          컬렉션 보기 →
        </Link>
      </div>
    </section>
  );
}

function ProductCard({ p, className }: { p: Product; className?: string }) {
  return (
    <Link href={`/products/${p.slug}`} className={`group block ${className ?? ""}`}>
      <ProductImage image={p.image} name={p.name} className="transition duration-500 group-hover:opacity-85" />
      <div className="mt-3 flex items-baseline justify-between gap-3 text-sm">
        <span>{p.name}</span>
        <span className="shrink-0 text-muted-foreground">{p.soldOut ? "품절" : formatPrice(p.price)}</span>
      </div>
    </Link>
  );
}

/** 분류마다 대표 사진 1장으로 큰 타일 */
function Categories({ products }: { products: Product[] }) {
  const map = new Map<string, { name: string; slug: string; image: Product["image"] | null }>();
  for (const p of products) {
    if (!p.category) continue;
    const c = map.get(p.category.slug) ?? { ...p.category, image: null };
    c.image ??= p.image;
    map.set(p.category.slug, c);
  }
  const categories = [...map.values()];
  if (categories.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl px-6 py-24">
      <h2 className="mb-10 font-serif text-4xl italic">Shop by category</h2>
      <div className="grid gap-6 sm:grid-cols-3">
        {categories.map((c) => (
          <Link key={c.slug} href="/products" className="group relative block overflow-hidden rounded-md">
            <ProductImage image={c.image} name={c.name} className="transition duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/50 to-transparent p-5 text-primary-foreground">
              <span className="text-lg">{c.name}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function HomeSkeleton() {
  return <div className="h-[78vh] min-h-[480px] animate-pulse bg-muted" />;
}

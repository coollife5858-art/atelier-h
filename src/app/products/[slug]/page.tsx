import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getProduct, getProductName } from "@/lib/catalog";

import { ProductGallery } from "./product-gallery";
import { VariantPicker } from "./variant-picker";

export async function generateMetadata(
  props: PageProps<"/products/[slug]">,
): Promise<Metadata> {
  const { slug } = await props.params;
  const name = await getProductName(slug);
  return { title: name ?? "상품을 찾을 수 없어요" };
}

export default function ProductPage(props: PageProps<"/products/[slug]">) {
  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <Suspense fallback={<ProductSkeleton />}>
        <ProductView slug={props.params.then((p) => p.slug)} />
      </Suspense>
    </main>
  );
}

async function ProductView({ slug }: { slug: Promise<string> }) {
  const product = await getProduct(await slug);
  if (!product) notFound(); // 없는 상품이거나 판매 중이 아니면 404

  return (
    <>
      <div className="grid gap-10 md:grid-cols-2">
        <ProductGallery images={product.images.map(({ url, alt }) => ({ url, alt }))} name={product.name} />

        <div>
          <p className="text-sm text-muted-foreground">{product.category?.name}</p>
          <h1 className="mt-2 font-serif text-3xl">{product.name}</h1>
          <p className="mt-4 leading-relaxed text-muted-foreground">{product.description}</p>

          <VariantPicker product={product} />
        </div>
      </div>

      {product.specs.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-4 text-lg">상품 정보 제공 고시</h2>
          <table className="w-full border-t border-border text-sm">
            <tbody>
              {product.specs.map((s) => (
                <tr key={s.label} className="border-b border-border">
                  <th className="w-1/3 bg-muted/50 px-4 py-3 text-left font-normal text-muted-foreground">
                    {s.label}
                  </th>
                  <td className="px-4 py-3">{s.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}

function ProductSkeleton() {
  return (
    <div className="grid gap-10 md:grid-cols-2">
      <div className="aspect-square animate-pulse rounded-md bg-muted" />
      <div className="space-y-4">
        <div className="h-4 w-1/4 animate-pulse rounded bg-muted" />
        <div className="h-8 w-2/3 animate-pulse rounded bg-muted" />
        <div className="h-20 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}

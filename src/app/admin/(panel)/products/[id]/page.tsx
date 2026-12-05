import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { requireAdmin } from "@/lib/admin";
import { formatPrice } from "@/lib/format";

import { VariantForm } from "../forms";
import { ProductEditor } from "../product-editor";
import { STATUS_LABEL, variantLabel } from "../product-input";
import { ImageManager } from "./image-manager";

export const metadata: Metadata = { title: "상품 수정" };

export default function EditProductPage(props: PageProps<"/admin/products/[id]">) {
  return (
    <main className="max-w-3xl">
      <Link href="/admin/products" className="text-sm text-muted-foreground hover:text-foreground">
        ← 상품 목록
      </Link>
      <Suspense fallback={<div className="mt-4 h-96 animate-pulse rounded-md bg-muted" />}>
        <EditProduct params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function EditProduct({
  params,
  searchParams,
}: Pick<PageProps<"/admin/products/[id]">, "params" | "searchParams">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const supabase = await requireAdmin();
  const [{ data: p }, { data: categories }] = await Promise.all([
    supabase
      .from("products")
      .select(
        `id, name, slug, description, category_id, price, status,
         images:product_images(id, url, sort_order),
         specs:product_specs(label, value, sort_order),
         variants:product_variants(id, sku, stock, is_active, price_adjustment, created_at,
           links:variant_option_values(value:product_option_values(value, sort_order, option:product_options(sort_order))))`,
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("categories").select("id, name").order("sort_order"),
  ]);
  if (!p) notFound();

  const images = [...p.images].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
  const specs = [...p.specs].sort((a, b) => a.sort_order - b.sort_order);
  const variants = p.variants
    .map((v) => ({ ...v, label: variantLabel(v.links) }))
    .sort((a, b) => a.label.localeCompare(b.label, "ko") || a.created_at.localeCompare(b.created_at));

  return (
    <>
      <div className="mt-2 mb-8 flex flex-wrap items-baseline gap-3">
        <h1 className="font-serif text-3xl">{p.name}</h1>
        <span className="text-sm text-muted-foreground">{STATUS_LABEL[p.status]}</span>
        {p.status === "active" && (
          <Link href={`/products/${p.slug}`} className="text-sm text-muted-foreground underline">
            쇼핑몰에서 보기
          </Link>
        )}
      </div>

      {query.created && (
        <p className="mb-8 rounded-md border border-emerald-300 bg-emerald-50 p-4 text-sm">
          상품을 등록했어요. 이제 사진을 올리고, 준비가 끝나면 판매 상태를 &quot;판매 중&quot;으로 바꿔 주세요.
        </p>
      )}

      <section className="mb-12">
        <h2 className="mb-1 text-lg font-medium">사진</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          첫 번째 사진이 대표 사진이에요(목록과 상세 첫 화면). 큰 사진은 올릴 때 자동으로 줄여요.
        </p>
        <ImageManager productId={p.id} productName={p.name} images={images.map(({ id, url }) => ({ id, url }))} />
      </section>

      <section className="mb-12">
        <ProductEditor
          mode="edit"
          productId={p.id}
          categories={categories ?? []}
          initial={{
            name: p.name,
            slug: p.slug,
            description: p.description,
            category_id: p.category_id == null ? "" : String(p.category_id),
            price: p.price,
            status: p.status,
            specs: specs.map(({ label, value }) => ({ label, value })),
          }}
        />
      </section>

      <section>
        <h2 className="mb-1 text-lg font-medium">옵션·재고</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          옵션 구성(색상·사이즈 종류)은 바꿀 수 없어요. 팔지 않을 조합은 &quot;판매&quot; 체크를 끄세요.
        </p>
        <ul className="divide-y divide-border border-y border-border">
          {variants.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="text-sm">
                <span>{v.label || "옵션 없음"}</span>
                <span className="text-muted-foreground"> · {formatPrice(p.price + v.price_adjustment)}</span>
              </div>
              <VariantForm id={v.id} stock={v.stock} isActive={v.is_active} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

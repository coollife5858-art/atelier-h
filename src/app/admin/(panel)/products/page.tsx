import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { requireAdmin } from "@/lib/admin";
import { formatPrice } from "@/lib/format";

import { ProductForm, VariantForm } from "./forms";

export const metadata: Metadata = { title: "상품·재고" };

const STATUS_LABEL: Record<string, string> = { active: "판매 중", hidden: "숨김", draft: "준비 중" };

export default function ProductsAdminPage() {
  return (
    <main>
      <h1 className="mb-2 font-serif text-3xl">상품·재고</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        가격·판매 상태·재고를 바꾸면 바로 쇼핑몰에 반영돼요. &quot;숨김&quot;과 &quot;준비 중&quot; 상품은 손님에게 보이지 않아요.
        새 상품 등록과 사진 올리기는 다음 단계에서 만들어요.
      </p>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-md bg-muted" />}>
        <ProductList />
      </Suspense>
    </main>
  );
}

async function ProductList() {
  const supabase = await requireAdmin();
  const { data: products, error } = await supabase
    .from("products")
    .select(
      `id, slug, name, price, status,
       variants:product_variants(id, sku, stock, is_active, price_adjustment, created_at,
         links:variant_option_values(value:product_option_values(value, sort_order, option:product_options(sort_order))))`,
    )
    .order("created_at");
  if (error) return <p className="text-red-700">상품을 불러오지 못했어요.</p>;

  return (
    <div className="space-y-4">
      {(products ?? []).map((p) => {
        const variants = [...p.variants]
          .map((v) => ({
            ...v,
            label: v.links
              .map((l) => l.value)
              .filter((x): x is NonNullable<typeof x> => !!x)
              .sort((a, b) => (a.option?.sort_order ?? 0) - (b.option?.sort_order ?? 0))
              .map((x) => x.value)
              .join(" / "),
          }))
          .sort((a, b) => a.label.localeCompare(b.label, "ko") || a.created_at.localeCompare(b.created_at));
        const total = variants.reduce((n, v) => n + (v.is_active ? v.stock : 0), 0);
        return (
          <section key={p.id} className="rounded-md border border-border bg-background p-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <h2 className="text-lg font-medium">{p.name}</h2>
                <span className="text-xs text-muted-foreground">{STATUS_LABEL[p.status]}</span>
                {p.status === "active" && (
                  <Link href={`/products/${p.slug}`} className="text-xs text-muted-foreground underline">쇼핑몰에서 보기</Link>
                )}
              </div>
              <span className={total === 0 ? "text-sm text-red-700" : "text-sm text-muted-foreground"}>
                판매 가능 재고 {total}개{total === 0 && " · 품절"}
              </span>
            </div>
            <ProductForm id={p.id} price={p.price} status={p.status} />
            <ul className="mt-4 divide-y divide-border border-t border-border">
              {variants.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="text-sm">
                    <span>{v.label || "옵션 없음"}</span>
                    {v.price_adjustment !== 0 && (
                      <span className="text-muted-foreground"> (+{formatPrice(v.price_adjustment)})</span>
                    )}
                    {v.sku && <span className="ml-2 font-mono text-xs text-muted-foreground">{v.sku}</span>}
                    {v.stock <= 3 && v.is_active && (
                      <span className="ml-2 text-xs text-amber-700">{v.stock === 0 ? "품절" : "재고 적음"}</span>
                    )}
                  </div>
                  <VariantForm id={v.id} stock={v.stock} isActive={v.is_active} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

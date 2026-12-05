import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { requireAdmin } from "@/lib/admin";

import { ProductEditor } from "../product-editor";
import { SPEC_TEMPLATE } from "../product-input";

export const metadata: Metadata = { title: "새 상품 등록" };

export default function NewProductPage() {
  return (
    <main className="max-w-3xl">
      <Link href="/admin/products" className="text-sm text-muted-foreground hover:text-foreground">
        ← 상품 목록
      </Link>
      <h1 className="mt-2 mb-2 font-serif text-3xl">새 상품 등록</h1>
      <p className="mb-8 text-sm text-muted-foreground">
        등록하면 바로 사진을 올리는 화면으로 넘어가요. 처음에는 &quot;준비 중&quot;으로 두고, 사진까지 올린 뒤 판매를 시작하세요.
      </p>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-muted" />}>
        <NewProductForm />
      </Suspense>
    </main>
  );
}

async function NewProductForm() {
  const supabase = await requireAdmin();
  const { data: categories } = await supabase.from("categories").select("id, name").order("sort_order");
  return (
    <ProductEditor
      mode="create"
      categories={categories ?? []}
      initial={{
        name: "",
        slug: "",
        description: "",
        category_id: "",
        price: 0,
        status: "draft",
        specs: SPEC_TEMPLATE.map((label) => ({ label, value: "" })),
      }}
    />
  );
}

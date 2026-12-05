"use server";

import { refresh } from "next/cache";

import { requireAdmin } from "@/lib/admin";

export type SaveResult = { ok: boolean; message: string | null };

const STATUSES = ["active", "hidden", "draft"] as const;

/** 상품 가격·판매 상태 저장 */
export async function updateProduct(productId: string, _prev: SaveResult, formData: FormData): Promise<SaveResult> {
  const supabase = await requireAdmin();
  const price = Number(formData.get("price"));
  const status = String(formData.get("status"));
  if (!Number.isInteger(price) || price < 0 || price > 100_000_000) {
    return { ok: false, message: "가격은 0 이상의 정수(원)로 입력해 주세요." };
  }
  if (!STATUSES.includes(status as (typeof STATUSES)[number])) return { ok: false, message: "판매 상태를 골라 주세요." };

  const { error, count } = await supabase
    .from("products")
    .update({ price, status: status as (typeof STATUSES)[number] }, { count: "exact" })
    .eq("id", productId);
  if (error || count === 0) return { ok: false, message: "저장하지 못했어요." };
  refresh();
  return { ok: true, message: "저장했어요." };
}

/** 옵션 조합의 재고·판매 여부 저장 */
export async function updateVariant(variantId: string, _prev: SaveResult, formData: FormData): Promise<SaveResult> {
  const supabase = await requireAdmin();
  const stock = Number(formData.get("stock"));
  const isActive = formData.get("is_active") === "on";
  if (!Number.isInteger(stock) || stock < 0 || stock > 100_000) {
    return { ok: false, message: "재고는 0 이상의 정수로 입력해 주세요." };
  }
  const { error, count } = await supabase
    .from("product_variants")
    .update({ stock, is_active: isActive }, { count: "exact" })
    .eq("id", variantId);
  if (error || count === 0) return { ok: false, message: "저장하지 못했어요." };
  refresh();
  return { ok: true, message: "저장했어요." };
}

"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "@/lib/admin";
import type { Json } from "@/lib/supabase/database.types";

import { productErrorMessage, type ActionResult, type NewProduct, type ProductInfo } from "./product-input";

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

// ---------------------------------------------------------------------
// 상품 등록·기본 정보 수정
// ---------------------------------------------------------------------

/** 새 상품 등록. 성공하면 사진을 올릴 수 있게 상품 수정 화면으로 이동해요. */
export async function createProduct(input: NewProduct): Promise<ActionResult> {
  const supabase = await requireAdmin();
  const { data: id, error } = await supabase.rpc("admin_create_product", { p: input as unknown as Json });
  if (error || !id) return { ok: false, message: productErrorMessage(error) };
  redirect(`/admin/products/${id}?created=1`);
}

/** 이름·주소·설명·분류·가격·상태·상품정보고시 저장 */
export async function saveProductInfo(productId: string, input: ProductInfo): Promise<ActionResult> {
  const supabase = await requireAdmin();
  const { error } = await supabase.rpc("admin_update_product", {
    p_product_id: productId,
    p: input as unknown as Json,
  });
  if (error) return { ok: false, message: productErrorMessage(error) };
  refresh();
  return { ok: true, message: "저장했어요." };
}

// ---------------------------------------------------------------------
// 상품 사진: 파일은 브라우저가 저장소에 바로 올리고, 여기서는 목록만 관리해요.
// ---------------------------------------------------------------------

const BUCKET = "product-images";

/** 저장소에 올라간 사진을 상품 사진 목록 맨 뒤에 추가 */
export async function addImage(productId: string, path: string): Promise<ActionResult> {
  const supabase = await requireAdmin();
  const [folder, file] = path.split("/");
  if (folder !== productId || !/^[0-9a-f-]{36}\.(webp|jpg)$/.test(file ?? "")) {
    return { ok: false, message: "사진 경로가 올바르지 않아요." };
  }
  // 파일이 정말 올라갔는지 확인해요.
  const { data: found } = await supabase.storage.from(BUCKET).list(productId, { search: file });
  if (!found?.some((f) => f.name === file)) return { ok: false, message: "올라간 사진을 찾지 못했어요. 다시 올려 주세요." };

  const { data: last } = await supabase
    .from("product_images")
    .select("sort_order")
    .eq("product_id", productId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  const { error } = await supabase
    .from("product_images")
    .insert({ product_id: productId, url, sort_order: (last?.sort_order ?? -1) + 1 });
  if (error) return { ok: false, message: "사진을 목록에 추가하지 못했어요." };
  refresh();
  return { ok: true, message: "사진을 올렸어요." };
}

/** 저장소 주소에서 파일 경로만 꺼내요. 우리 저장소 사진이 아니면 null */
function storagePath(url: string) {
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length));
}

/** 사진 삭제: 목록에서 빼고 파일도 지워요. */
export async function deleteImage(imageId: number): Promise<ActionResult> {
  const supabase = await requireAdmin();
  const { data: image } = await supabase.from("product_images").select("url").eq("id", imageId).maybeSingle();
  if (!image) return { ok: false, message: "사진을 찾을 수 없어요. 새로고침해 주세요." };

  const { error, count } = await supabase.from("product_images").delete({ count: "exact" }).eq("id", imageId);
  if (error || count === 0) return { ok: false, message: "사진을 지우지 못했어요." };
  const path = storagePath(image.url);
  if (path) await supabase.storage.from(BUCKET).remove([path]); // 파일이 남아도 손님에게는 보이지 않아요.
  refresh();
  return { ok: true, message: "사진을 지웠어요." };
}

/** 사진 순서 바꾸기: 대표(맨 앞)로 / 앞으로 / 뒤로 */
export async function moveImage(imageId: number, to: "first" | "prev" | "next"): Promise<ActionResult> {
  const supabase = await requireAdmin();
  const { data: image } = await supabase.from("product_images").select("product_id").eq("id", imageId).maybeSingle();
  if (!image) return { ok: false, message: "사진을 찾을 수 없어요. 새로고침해 주세요." };
  const { data: all } = await supabase
    .from("product_images")
    .select("id, sort_order")
    .eq("product_id", image.product_id)
    .order("sort_order")
    .order("id");
  const ids = (all ?? []).map((x) => x.id);
  const i = ids.indexOf(imageId);
  const j = to === "first" ? 0 : to === "prev" ? i - 1 : i + 1;
  if (i === -1 || j < 0 || j >= ids.length || i === j) return { ok: true, message: null };
  ids.splice(i, 1);
  ids.splice(j, 0, imageId);

  // 바뀐 사진들만 순서를 다시 매겨요.
  const changed = ids
    .map((id, n) => ({ id, n }))
    .filter(({ id, n }) => all?.find((x) => x.id === id)?.sort_order !== n);
  const results = await Promise.all(
    changed.map(({ id, n }) => supabase.from("product_images").update({ sort_order: n }).eq("id", id)),
  );
  if (results.some((r) => r.error)) return { ok: false, message: "순서를 바꾸지 못했어요. 새로고침해 주세요." };
  refresh();
  return { ok: true, message: to === "first" ? "대표 사진으로 정했어요." : "순서를 바꿨어요." };
}

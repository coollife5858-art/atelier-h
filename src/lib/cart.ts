import "server-only";

import { cookies } from "next/headers";

import { MAX_QTY_PER_ITEM, shippingFeeFor } from "@/lib/shop-config";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * 장바구니는 브라우저 쿠키에 "어떤 옵션 조합을 몇 개" 담았는지만 저장해요.
 * 가격·재고·상품명은 쿠키에 넣지 않고 매번 DB에서 새로 읽어요.
 * → 손님이 쿠키를 조작해도 가격을 바꿀 수 없고, 품절도 바로 반영돼요.
 */

export const CART_COOKIE = "cart";
const MAX_LINES = 30;

export type CartLine = { variantId: string; quantity: number };

const UUID = /^[0-9a-f-]{36}$/i;

/** 쿠키 → 장바구니 줄 목록. 형식이 이상한 값은 조용히 버려요. */
export async function readCartLines(): Promise<CartLine[]> {
  const raw = (await cookies()).get(CART_COOKIE)?.value;
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (l): l is { v: string; q: number } =>
          typeof l?.v === "string" && UUID.test(l.v) && Number.isInteger(l?.q) && l.q > 0,
      )
      .slice(0, MAX_LINES)
      .map((l) => ({ variantId: l.v, quantity: Math.min(l.q, MAX_QTY_PER_ITEM) }));
  } catch {
    return [];
  }
}

/** 장바구니 줄 목록 → 쿠키 (서버 액션 안에서만 호출할 수 있어요) */
export async function writeCartLines(lines: CartLine[]) {
  const store = await cookies();
  const kept = lines.filter((l) => l.quantity > 0).slice(0, MAX_LINES);
  if (kept.length === 0) {
    store.delete(CART_COOKIE);
    return;
  }
  store.set(CART_COOKIE, JSON.stringify(kept.map((l) => ({ v: l.variantId, q: l.quantity }))), {
    httpOnly: true, // 브라우저의 자바스크립트가 읽거나 바꿀 수 없어요
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30일
  });
}

/** 헤더의 장바구니 숫자용: 담긴 상품 총 개수 */
export async function cartItemCount() {
  const lines = await readCartLines();
  return lines.reduce((sum, l) => sum + l.quantity, 0);
}

/** 옵션 조합 정보를 DB에서 읽어요. 판매 중이 아닌 상품은 보안 규칙 때문에 빠져요. */
export async function fetchVariants(variantIds: string[]) {
  if (variantIds.length === 0) return [];
  const { data, error } = await createPublicClient()
    .from("product_variants")
    .select(
      `id, price_adjustment, stock,
       product:products!inner ( id, name, slug, price, status,
         images:product_images ( url, alt, sort_order ) ),
       links:variant_option_values (
         value:product_option_values ( value,
           option:product_options ( name, sort_order ) ) )`,
    )
    .in("id", variantIds);
  if (error) throw error;
  return data;
}

export type CartItem = {
  variantId: string;
  productName: string;
  productSlug: string;
  optionLabel: string; // 예: "블랙 / 이니셜 각인"
  image: { url: string; alt: string } | null;
  unitPrice: number;
  quantity: number; // 실제로 살 수 있는 수량(재고에 맞춰 줄였을 수 있어요)
  requestedQuantity: number; // 손님이 담았던 수량
  stock: number;
  lineTotal: number;
};

export type Cart = {
  items: CartItem[];
  unavailableCount: number; // 판매 종료돼서 빠진 줄 수
  subtotal: number;
  shippingFee: number;
  total: number;
};

/** 장바구니 화면에 필요한 모든 정보를 계산해요. */
export async function getCart(): Promise<Cart> {
  const lines = await readCartLines();
  const variants = await fetchVariants(lines.map((l) => l.variantId));
  const byId = new Map(variants.map((v) => [v.id, v]));

  const items: CartItem[] = [];
  let unavailableCount = 0;

  for (const line of lines) {
    const v = byId.get(line.variantId);
    if (!v) {
      unavailableCount++;
      continue;
    }
    const optionLabel = v.links
      .map((l) => l.value)
      .filter((val) => val !== null)
      .sort((a, b) => (a.option?.sort_order ?? 0) - (b.option?.sort_order ?? 0))
      .map((val) => val.value)
      .join(" / ");
    const unitPrice = v.product.price + v.price_adjustment;
    const quantity = Math.min(line.quantity, Math.max(v.stock, 0));
    items.push({
      variantId: v.id,
      productName: v.product.name,
      productSlug: v.product.slug,
      optionLabel,
      image: [...v.product.images].sort((a, b) => a.sort_order - b.sort_order)[0] ?? null,
      unitPrice,
      quantity,
      requestedQuantity: line.quantity,
      stock: v.stock,
      lineTotal: unitPrice * quantity,
    });
  }

  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const shippingFee = shippingFeeFor(subtotal);
  return { items, unavailableCount, subtotal, shippingFee, total: subtotal + shippingFee };
}

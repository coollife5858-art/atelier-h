"use server";

import { fetchVariants, readCartLines, writeCartLines } from "@/lib/cart";
import { MAX_QTY_PER_ITEM } from "@/lib/shop-config";

/**
 * 서버 액션: 브라우저에서 버튼을 누르면 서버에서 실행되는 함수예요.
 * 손님이 보낸 값은 믿지 않고, 재고와 판매 여부를 항상 DB에서 다시 확인해요.
 */

export type AddToCartResult =
  | { ok: true; quantityInCart: number }
  | { ok: false; message: string };

export async function addToCart(variantId: string, quantity: number): Promise<AddToCartResult> {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return { ok: false, message: "수량을 다시 확인해 주세요." };
  }

  const [variant] = await fetchVariants([variantId]);
  if (!variant) return { ok: false, message: "지금은 판매하지 않는 상품이에요." };
  if (variant.stock <= 0) return { ok: false, message: "품절된 옵션이에요." };

  const lines = await readCartLines();
  const existing = lines.find((l) => l.variantId === variantId);
  const limit = Math.min(variant.stock, MAX_QTY_PER_ITEM);
  const wanted = (existing?.quantity ?? 0) + quantity;

  if ((existing?.quantity ?? 0) >= limit) {
    return { ok: false, message: `이 옵션은 최대 ${limit}개까지 담을 수 있어요.` };
  }

  const next = Math.min(wanted, limit);
  const updated = existing
    ? lines.map((l) => (l.variantId === variantId ? { ...l, quantity: next } : l))
    : [...lines, { variantId, quantity: next }];

  await writeCartLines(updated);
  return { ok: true, quantityInCart: next };
}

export async function setQuantity(variantId: string, quantity: number) {
  const lines = await readCartLines();
  if (quantity <= 0) {
    await writeCartLines(lines.filter((l) => l.variantId !== variantId));
    return;
  }
  const [variant] = await fetchVariants([variantId]);
  const limit = Math.min(variant?.stock ?? 0, MAX_QTY_PER_ITEM);
  await writeCartLines(
    lines.map((l) =>
      l.variantId === variantId ? { ...l, quantity: Math.min(Math.floor(quantity), limit) } : l,
    ),
  );
}

export async function removeFromCart(variantId: string) {
  const lines = await readCartLines();
  await writeCartLines(lines.filter((l) => l.variantId !== variantId));
}

/** 품절·판매 종료된 줄을 정리하고, 재고보다 많이 담긴 수량을 맞춰요. */
export async function cleanUpCart() {
  const lines = await readCartLines();
  const variants = await fetchVariants(lines.map((l) => l.variantId));
  const stock = new Map(variants.map((v) => [v.id, v.stock]));
  await writeCartLines(
    lines
      .map((l) => ({ ...l, quantity: Math.min(l.quantity, stock.get(l.variantId) ?? 0) }))
      .filter((l) => l.quantity > 0),
  );
}

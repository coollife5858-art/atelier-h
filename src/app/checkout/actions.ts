"use server";

import { getCart } from "@/lib/cart";
import { errorCode, orderErrorMessage } from "@/lib/orders";
import { createPublicClient } from "@/lib/supabase/public";

export type OrderInfo = {
  orderer_name: string;
  orderer_phone: string;
  orderer_email: string;
  recipient_name: string;
  recipient_phone: string;
  postcode: string;
  address1: string;
  address2: string;
  delivery_memo: string;
};

export type PlaceOrderResult =
  | { ok: true; orderId: string; orderName: string; total: number }
  | { ok: false; message: string };

/**
 * 주문서를 DB에 저장해요(아직 결제 전 상태).
 * 가격·재고는 브라우저가 보낸 값이 아니라 DB에서 다시 계산해요.
 */
export async function placeOrder(info: OrderInfo): Promise<PlaceOrderResult> {
  const cart = await getCart();
  const items = cart.items
    .filter((i) => i.quantity > 0)
    .map((i) => ({ variant_id: i.variantId, quantity: i.quantity }));
  if (items.length === 0) return { ok: false, message: orderErrorMessage("EMPTY_CART") };

  const { data, error } = await createPublicClient().rpc("create_order", {
    p_items: items,
    p_info: info,
  });
  const row = data?.[0];
  if (error || !row) return { ok: false, message: orderErrorMessage(errorCode(error?.message)) };

  return { ok: true, orderId: row.order_id, orderName: row.order_name, total: row.total };
}

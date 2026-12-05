"use server";

import { refresh } from "next/cache";

import { adminErrorMessage, requireAdmin } from "@/lib/admin";
import { cancelPayment } from "@/lib/toss";

export type ActionResult = { ok: boolean; message: string | null };

const done = (message: string): ActionResult => {
  refresh(); // 화면을 새 상태로 다시 그려요
  return { ok: true, message };
};

export async function markPreparing(orderId: string): Promise<ActionResult> {
  const supabase = await requireAdmin();
  const { error } = await supabase.rpc("admin_mark_preparing", { p_order_id: orderId });
  return error ? { ok: false, message: adminErrorMessage(error.message) } : done("상품 준비 중으로 바꿨어요.");
}

export async function shipOrder(orderId: string, formData: FormData): Promise<ActionResult> {
  const supabase = await requireAdmin();
  const { error } = await supabase.rpc("admin_ship_order", {
    p_order_id: orderId,
    p_courier: String(formData.get("courier") ?? ""),
    p_tracking: String(formData.get("tracking") ?? ""),
  });
  return error ? { ok: false, message: adminErrorMessage(error.message) } : done("송장을 저장하고 배송 중으로 바꿨어요.");
}

export async function markDelivered(orderId: string): Promise<ActionResult> {
  const supabase = await requireAdmin();
  const { error } = await supabase.rpc("admin_mark_delivered", { p_order_id: orderId });
  return error ? { ok: false, message: adminErrorMessage(error.message) } : done("배송 완료로 바꿨어요.");
}

const PREVIOUS_LABEL: Record<string, string> = {
  shipped: "배송 중",
  preparing: "상품 준비 중",
  paid: "결제 완료",
};

/** 잘못 누른 경우 한 단계 되돌리기 */
export async function revertStatus(orderId: string): Promise<ActionResult> {
  const supabase = await requireAdmin();
  const { data, error } = await supabase.rpc("admin_revert_status", { p_order_id: orderId });
  return error
    ? { ok: false, message: adminErrorMessage(error.message) }
    : done(`${PREVIOUS_LABEL[data] ?? "이전 단계"}(으)로 되돌렸어요.`);
}

/**
 * 주문 취소: ① 토스에 환불 요청 → ② 성공하면 DB에서 취소 처리 + 재고 복구.
 * ②가 실패해도 다시 누르면 안전해요(이미 환불된 결제는 성공으로 처리).
 */
export async function cancelOrder(orderId: string, formData: FormData): Promise<ActionResult> {
  const supabase = await requireAdmin();
  const reason = String(formData.get("reason") ?? "").trim();
  if (!reason) return { ok: false, message: "취소 사유를 적어 주세요. 손님에게 환불 사유로 전달돼요." };

  const { data: order } = await supabase
    .from("orders")
    .select("status, payment_key")
    .eq("id", orderId)
    .single();
  if (!order) return { ok: false, message: "주문을 찾을 수 없어요." };
  if (order.status !== "paid" && order.status !== "preparing") {
    return { ok: false, message: "결제 완료 또는 상품 준비 중인 주문만 취소할 수 있어요. 배송이 시작된 주문은 반품으로 처리해 주세요." };
  }
  if (!order.payment_key) return { ok: false, message: "결제 정보가 없어 환불할 수 없어요." };

  const refund = await cancelPayment(order.payment_key, reason.slice(0, 200));
  if (!refund.ok) return { ok: false, message: `토스 환불 실패: ${refund.error.message}` };

  const { error } = await supabase.rpc("admin_cancel_order", { p_order_id: orderId, p_reason: reason });
  if (error) {
    return { ok: false, message: "환불은 됐지만 주문 상태를 바꾸지 못했어요. 한 번 더 눌러 주세요." };
  }
  return done("환불하고 주문을 취소했어요. 재고도 되돌렸어요.");
}

"use server";

import { createPublicClient } from "@/lib/supabase/public";

export type LookedUpOrder = {
  order_number: string;
  status: string;
  created_at: string;
  paid_at: string | null;
  recipient_name: string;
  address: string;
  postcode: string;
  delivery_memo: string;
  courier: string;
  tracking_number: string | null;
  payment_method: string | null;
  subtotal: number;
  shipping_fee: number;
  total: number;
  items: { product_name: string; option_label: string; unit_price: number; quantity: number; line_total: number }[];
};

export type LookupState = { order: LookedUpOrder | null; message: string | null };

/** 비회원 주문 조회: 주문번호 + 주문자 휴대폰 번호가 모두 맞아야 보여줘요. */
export async function lookupOrder(_prev: LookupState, formData: FormData): Promise<LookupState> {
  const orderNumber = String(formData.get("order_number") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").replace(/\D/g, "");
  if (!orderNumber || !phone) return { order: null, message: "주문번호와 휴대폰 번호를 입력해 주세요." };

  const { data, error } = await createPublicClient().rpc("lookup_order", {
    p_order_number: orderNumber,
    p_phone: phone,
  });
  if (error) return { order: null, message: "조회 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요." };
  if (!data) return { order: null, message: "일치하는 주문이 없어요. 주문번호와 휴대폰 번호를 확인해 주세요." };
  return { order: data as unknown as LookedUpOrder, message: null };
}

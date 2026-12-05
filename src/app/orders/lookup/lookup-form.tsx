"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";

import { lookupOrder, type LookupState } from "./actions";

const STATUS_LABEL: Record<string, string> = {
  paying: "결제 확인 중",
  paid: "결제 완료",
  preparing: "상품 준비 중",
  shipped: "배송 중",
  delivered: "배송 완료",
  cancelled: "주문 취소",
  payment_failed: "결제 실패",
};

const inputClass =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-foreground";

export function LookupForm() {
  const [state, action, pending] = useActionState<LookupState, FormData>(lookupOrder, {
    order: null,
    message: null,
  });
  const order = state.order;

  return (
    <div className="space-y-10">
      <form action={action} className="space-y-3">
        <input name="order_number" required placeholder="주문번호 (예: AH261205-1A2B3C)" className={inputClass} />
        <input name="phone" required inputMode="numeric" placeholder="휴대폰 번호" className={inputClass} />
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "조회 중…" : "조회하기"}
        </Button>
        {state.message && <p className="text-sm text-red-700" role="alert">{state.message}</p>}
      </form>

      {order && (
        <section className="space-y-4 rounded-md bg-muted/60 p-5 text-sm">
          <div className="flex justify-between">
            <span className="font-mono">{order.order_number}</span>
            <span className="font-medium">{STATUS_LABEL[order.status] ?? order.status}</span>
          </div>
          <p className="text-muted-foreground">
            주문일 {new Date(order.created_at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}
          </p>
          <ul className="space-y-1 border-t border-border pt-3">
            {order.items.map((i, idx) => (
              <li key={idx} className="flex justify-between gap-3">
                <span>
                  {i.product_name}
                  {i.option_label && <span className="text-muted-foreground"> · {i.option_label}</span>} × {i.quantity}
                </span>
                <span>{formatPrice(i.line_total)}</span>
              </li>
            ))}
          </ul>
          <div className="space-y-1 border-t border-border pt-3">
            <div className="flex justify-between"><span className="text-muted-foreground">배송비</span><span>{order.shipping_fee === 0 ? "무료" : formatPrice(order.shipping_fee)}</span></div>
            <div className="flex justify-between text-base"><span>결제 금액</span><span>{formatPrice(order.total)}</span></div>
          </div>
          <div className="space-y-1 border-t border-border pt-3">
            <p>받는 분: {order.recipient_name}</p>
            <p>({order.postcode}) {order.address}</p>
            {order.tracking_number && <p>송장번호: {order.tracking_number}</p>}
          </div>
        </section>
      )}
    </div>
  );
}

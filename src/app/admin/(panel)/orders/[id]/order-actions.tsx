"use client";

import { useActionState, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";

import {
  cancelOrder,
  markDelivered,
  markPreparing,
  shipOrder,
  type ActionResult,
} from "./actions";

const inputClass =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-foreground";
const COURIERS = ["CJ대한통운", "우체국택배", "한진택배", "롯데택배", "로젠택배"];
const initial: ActionResult = { ok: true, message: null };

function Message({ result }: { result: ActionResult }) {
  if (!result.message) return null;
  return (
    <p className={result.ok ? "text-sm text-emerald-700" : "text-sm text-red-700"} role="status">
      {result.message}
    </p>
  );
}

type Props = {
  orderId: string;
  status: string;
  courier: string;
  trackingNumber: string | null;
};

export function OrderActions({ orderId, status, courier, trackingNumber }: Props) {
  const [pending, startTransition] = useTransition();
  const [simple, setSimple] = useState<ActionResult>(initial);
  const [shipState, shipAction, shipping] = useActionState(shipOrder.bind(null, orderId), initial);
  const [cancelState, cancelAction, cancelling] = useActionState(cancelOrder.bind(null, orderId), initial);

  const canShip = status === "paid" || status === "preparing" || status === "shipped";
  const canCancel = status === "paid" || status === "preparing";

  if (!canShip && !canCancel) {
    return <p className="text-sm text-muted-foreground">이 주문은 더 처리할 일이 없어요.</p>;
  }

  return (
    <div className="space-y-6">
      {status === "paid" && (
        <section className="space-y-2">
          <h3 className="font-medium">1. 상품 준비 시작</h3>
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => startTransition(async () => setSimple(await markPreparing(orderId)))}
          >
            상품 준비 중으로 바꾸기
          </Button>
        </section>
      )}

      {canShip && (
        <section className="space-y-2">
          <h3 className="font-medium">{status === "shipped" ? "송장 수정" : "2. 송장 입력 → 배송 중"}</h3>
          <form action={shipAction} className="flex flex-wrap gap-2">
            <input
              name="courier"
              list="couriers"
              required
              defaultValue={courier || "CJ대한통운"}
              placeholder="택배사"
              className={`${inputClass} max-w-40`}
            />
            <datalist id="couriers">
              {COURIERS.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <input
              name="tracking"
              required
              maxLength={40}
              defaultValue={trackingNumber ?? ""}
              placeholder="송장번호"
              className={`${inputClass} max-w-56`}
            />
            <Button type="submit" disabled={shipping}>
              {shipping ? "저장 중…" : status === "shipped" ? "송장 수정" : "배송 시작"}
            </Button>
          </form>
          <Message result={shipState} />
        </section>
      )}

      {status === "shipped" && (
        <section className="space-y-2">
          <h3 className="font-medium">3. 배송 완료</h3>
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => startTransition(async () => setSimple(await markDelivered(orderId)))}
          >
            배송 완료로 바꾸기
          </Button>
        </section>
      )}

      <Message result={simple} />

      {canCancel && (
        <section className="space-y-2 rounded-md border border-red-200 bg-red-50/60 p-4">
          <h3 className="font-medium text-red-800">주문 취소 · 전액 환불</h3>
          <p className="text-sm text-muted-foreground">
            토스로 결제 금액 전체를 환불하고, 재고를 되돌려요. 되돌릴 수 없어요.
          </p>
          <form
            action={cancelAction}
            onSubmit={(e) => {
              if (!window.confirm("정말 이 주문을 취소하고 전액 환불할까요?")) e.preventDefault();
            }}
            className="flex flex-wrap gap-2"
          >
            <input name="reason" required maxLength={200} placeholder="취소 사유 (예: 고객 요청, 품절)" className={`${inputClass} max-w-80`} />
            <Button type="submit" variant="outline" disabled={cancelling} className="border-red-300 text-red-800 hover:bg-red-100">
              {cancelling ? "환불 중…" : "취소하고 환불"}
            </Button>
          </form>
          <Message result={cancelState} />
        </section>
      )}
    </div>
  );
}

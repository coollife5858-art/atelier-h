"use client";

import { useState, useTransition, type FormEvent } from "react";

import { Button } from "@/components/ui/button";

import {
  cancelOrder,
  markDelivered,
  markPreparing,
  revertStatus,
  shipOrder,
  type ActionResult,
} from "./actions";

const inputClass =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-foreground";
const COURIERS = ["CJ대한통운", "우체국택배", "한진택배", "롯데택배", "로젠택배"];

const REVERT_TO: Record<string, string> = {
  delivered: "배송 중",
  shipped: "상품 준비 중 (송장 삭제)",
  preparing: "결제 완료",
};

type Props = {
  orderId: string;
  status: string;
  courier: string;
  trackingNumber: string | null;
};

export function OrderActions({ orderId, status, courier, trackingNumber }: Props) {
  const [pending, startTransition] = useTransition();
  // 마지막 작업 결과 하나만 보여줘요.
  const [result, setResult] = useState<ActionResult | null>(null);

  const run = (action: () => Promise<ActionResult>) =>
    startTransition(async () => {
      setResult(null);
      setResult(await action());
    });

  const submitWith = (action: (fd: FormData) => Promise<ActionResult>, confirmText?: string) =>
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (confirmText && !window.confirm(confirmText)) return;
      const fd = new FormData(e.currentTarget);
      run(() => action(fd));
    };

  const canShip = status === "paid" || status === "preparing" || status === "shipped";
  const canCancel = status === "paid" || status === "preparing";
  const revertTo = REVERT_TO[status];

  return (
    <div className="space-y-6">
      {result?.message && (
        <p
          className={result.ok ? "rounded-md bg-emerald-50 p-3 text-sm text-emerald-800" : "rounded-md bg-red-50 p-3 text-sm text-red-800"}
          role="status"
        >
          {result.message}
        </p>
      )}

      {!canShip && !canCancel && !revertTo && (
        <p className="text-sm text-muted-foreground">이 주문은 더 처리할 일이 없어요.</p>
      )}

      {status === "paid" && (
        <section className="space-y-2">
          <h3 className="font-medium">1. 상품 준비 시작</h3>
          <Button variant="outline" disabled={pending} onClick={() => run(() => markPreparing(orderId))}>
            상품 준비 중으로 바꾸기
          </Button>
        </section>
      )}

      {canShip && (
        <section className="space-y-2">
          <h3 className="font-medium">{status === "shipped" ? "송장 수정" : "2. 송장 입력 → 배송 중"}</h3>
          <form
            key={`${status}-${trackingNumber ?? ""}`} // 상태가 바뀌면 입력칸을 새 값으로 채워요
            onSubmit={submitWith((fd) => shipOrder(orderId, fd))}
            className="flex flex-wrap gap-2"
          >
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
            <Button type="submit" disabled={pending}>
              {status === "shipped" ? "송장 수정" : "배송 시작"}
            </Button>
          </form>
        </section>
      )}

      {status === "shipped" && (
        <section className="space-y-2">
          <h3 className="font-medium">3. 배송 완료</h3>
          <Button variant="outline" disabled={pending} onClick={() => run(() => markDelivered(orderId))}>
            배송 완료로 바꾸기
          </Button>
        </section>
      )}

      {revertTo && (
        <section className="space-y-1 border-t border-border pt-4">
          <p className="text-sm text-muted-foreground">잘못 눌렀나요?</p>
          <Button
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => {
              if (window.confirm(`주문 상태를 "${revertTo}"(으)로 되돌릴까요?`)) run(() => revertStatus(orderId));
            }}
          >
            ↩ 이전 단계로 되돌리기: {revertTo}
          </Button>
        </section>
      )}

      {canCancel && (
        <section className="space-y-2 rounded-md border border-red-200 bg-red-50/60 p-4">
          <h3 className="font-medium text-red-800">주문 취소 · 전액 환불</h3>
          <p className="text-sm text-muted-foreground">
            토스로 결제 금액 전체를 환불하고, 재고를 되돌려요. 되돌릴 수 없어요.
          </p>
          <form
            onSubmit={submitWith((fd) => cancelOrder(orderId, fd), "정말 이 주문을 취소하고 전액 환불할까요?")}
            className="flex flex-wrap gap-2"
          >
            <input name="reason" required maxLength={200} placeholder="취소 사유 (예: 고객 요청, 품절)" className={`${inputClass} max-w-80`} />
            <Button type="submit" variant="outline" disabled={pending} className="border-red-300 text-red-800 hover:bg-red-100">
              {pending ? "처리 중…" : "취소하고 환불"}
            </Button>
          </form>
        </section>
      )}
    </div>
  );
}

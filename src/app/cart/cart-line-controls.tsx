"use client";

import { useTransition } from "react";

import { removeFromCart, setQuantity } from "./actions";

/** 장바구니 한 줄의 수량 −/+ 와 삭제 버튼 */
export function CartLineControls({
  variantId,
  quantity,
  max,
}: {
  variantId: string;
  quantity: number;
  max: number;
}) {
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<void>) => startTransition(fn);

  return (
    <div className={pending ? "opacity-50" : undefined}>
      <div className="flex items-center gap-3">
        <div className="flex items-center rounded-md border border-border">
          <button
            type="button"
            aria-label="수량 줄이기"
            className="h-8 w-8 disabled:opacity-30"
            disabled={pending || quantity <= 1}
            onClick={() => run(() => setQuantity(variantId, quantity - 1))}
          >
            −
          </button>
          <span className="w-8 text-center text-sm">{quantity}</span>
          <button
            type="button"
            aria-label="수량 늘리기"
            className="h-8 w-8 disabled:opacity-30"
            disabled={pending || quantity >= max}
            onClick={() => run(() => setQuantity(variantId, quantity + 1))}
          >
            +
          </button>
        </div>
        <button
          type="button"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          disabled={pending}
          onClick={() => run(() => removeFromCart(variantId))}
        >
          삭제
        </button>
      </div>
    </div>
  );
}

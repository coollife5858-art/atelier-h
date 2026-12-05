"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { addToCart } from "@/app/cart/actions";
import { Button } from "@/components/ui/button";
import type { ProductDetail } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { MAX_QTY_PER_ITEM } from "@/lib/shop-config";
import { cn } from "@/lib/utils";

/**
 * 옵션 선택 화면. 옵션을 모두 고르면 해당 조합의 가격과 재고를 보여줘요.
 * ("use client" = 브라우저에서 클릭에 반응해야 해서 클라이언트 컴포넌트로 만들어요.)
 */
export function VariantPicker({ product }: { product: ProductDetail }) {
  // 옵션별로 고른 값: { 옵션id: 옵션값id }
  const [selected, setSelected] = useState<Record<number, number>>({});

  const allChosen = product.options.every((o) => selected[o.id] !== undefined);

  // 고른 값들을 모두 포함하는 조합 찾기. 옵션이 없는 상품은 조합이 1개뿐이에요.
  const variant = allChosen
    ? product.variants.find((v) =>
        Object.values(selected).every((id) => v.optionValueIds.includes(id)),
      )
    : undefined;

  // 이 값을 고르면 (지금까지 고른 다른 값과 함께) 재고가 있는 조합이 있는지
  const isAvailable = (optionId: number, valueId: number) => {
    const wanted = { ...selected, [optionId]: valueId };
    return product.variants.some(
      (v) =>
        v.stock > 0 && Object.values(wanted).every((id) => v.optionValueIds.includes(id)),
    );
  };

  const soldOut = variant ? variant.stock <= 0 : false;

  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const maxQty = variant ? Math.min(variant.stock, MAX_QTY_PER_ITEM) : 1;

  function choose(optionId: number, valueId: number) {
    setSelected((s) => ({ ...s, [optionId]: valueId }));
    setQuantity(1);
    setMessage(null);
  }

  function handleAdd() {
    if (!variant) return;
    startTransition(async () => {
      const result = await addToCart(variant.id, quantity);
      setMessage(
        result.ok
          ? { ok: true, text: `장바구니에 담았어요. (이 옵션 ${result.quantityInCart}개)` }
          : { ok: false, text: result.message },
      );
    });
  }

  return (
    <div className="mt-8 space-y-6">
      <p className="text-2xl">{formatPrice(variant?.price ?? product.price)}</p>

      {product.options.map((option) => (
        <fieldset key={option.id}>
          <legend className="mb-2 text-sm text-muted-foreground">{option.name}</legend>
          <div className="flex flex-wrap gap-2">
            {option.values.map((value) => {
              const active = selected[option.id] === value.id;
              const available = isAvailable(option.id, value.id);
              return (
                <button
                  key={value.id}
                  type="button"
                  onClick={() => choose(option.id, value.id)}
                  className={cn(
                    "rounded-md border px-4 py-2 text-sm transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border hover:bg-muted",
                    !available && !active && "text-muted-foreground line-through",
                  )}
                >
                  {value.value}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      <p className="h-5 text-sm text-muted-foreground">
        {!allChosen
          ? "옵션을 선택해 주세요."
          : soldOut
            ? "선택하신 옵션은 품절이에요."
            : variant && variant.stock <= 5
              ? `남은 수량 ${variant.stock}개`
              : ""}
      </p>

      {variant && !soldOut && (
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">수량</span>
          <div className="flex items-center rounded-md border border-border">
            <button
              type="button"
              aria-label="수량 줄이기"
              className="h-9 w-9 disabled:opacity-30"
              disabled={quantity <= 1}
              onClick={() => setQuantity((q) => q - 1)}
            >
              −
            </button>
            <span className="w-8 text-center text-sm">{quantity}</span>
            <button
              type="button"
              aria-label="수량 늘리기"
              className="h-9 w-9 disabled:opacity-30"
              disabled={quantity >= maxQty}
              onClick={() => setQuantity((q) => q + 1)}
            >
              +
            </button>
          </div>
        </div>
      )}

      <Button
        size="lg"
        className="w-full"
        disabled={!variant || soldOut || pending}
        onClick={handleAdd}
      >
        {soldOut ? "품절" : pending ? "담는 중…" : "장바구니 담기"}
      </Button>

      {message && (
        <p className={cn("text-sm", message.ok ? "text-foreground" : "text-red-700")}>
          {message.text}{" "}
          {message.ok && (
            <Link href="/cart" className="underline underline-offset-4">
              장바구니 보기
            </Link>
          )}
        </p>
      )}
    </div>
  );
}

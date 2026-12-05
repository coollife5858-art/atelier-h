"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { ProductDetail } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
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
                  onClick={() => setSelected((s) => ({ ...s, [option.id]: value.id }))}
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

      {/* 장바구니는 다음 단계에서 연결해요. */}
      <Button size="lg" className="w-full" disabled>
        {soldOut ? "품절" : "장바구니 담기 (준비 중)"}
      </Button>
    </div>
  );
}

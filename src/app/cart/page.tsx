import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ProductImage } from "@/components/product-image";
import { Button } from "@/components/ui/button";
import { getCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { FREE_SHIPPING_THRESHOLD, MAX_QTY_PER_ITEM } from "@/lib/shop-config";

import { cleanUpCart } from "./actions";
import { CartLineControls } from "./cart-line-controls";

export const metadata: Metadata = { title: "장바구니" };

export default function CartPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12">
      <h1 className="mb-8 font-serif text-3xl">장바구니</h1>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-md bg-muted" />}>
        <CartView />
      </Suspense>
    </main>
  );
}

async function CartView() {
  const cart = await getCart();
  const adjusted = cart.items.filter((i) => i.quantity < i.requestedQuantity);

  if (cart.items.length === 0 && cart.unavailableCount === 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-muted-foreground">장바구니가 비어 있어요.</p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/products">상품 보러 가기</Link>
        </Button>
      </div>
    );
  }

  const needsCleanUp = adjusted.length > 0 || cart.unavailableCount > 0;
  const remainingForFree = FREE_SHIPPING_THRESHOLD - cart.subtotal;

  return (
    <div className="grid gap-10 md:grid-cols-[1fr_280px]">
      <div>
        {needsCleanUp && (
          <div className="mb-6 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm">
            <p>담아 두신 사이에 재고가 바뀐 상품이 있어요.</p>
            <ul className="mt-2 list-disc pl-5 text-muted-foreground">
              {cart.unavailableCount > 0 && (
                <li>판매가 끝난 상품 {cart.unavailableCount}개는 목록에서 제외했어요.</li>
              )}
              {adjusted.map((i) => (
                <li key={i.variantId}>
                  {i.productName}
                  {i.optionLabel && ` (${i.optionLabel})`}:{" "}
                  {i.quantity === 0 ? "품절" : `남은 수량에 맞춰 ${i.quantity}개로 계산했어요`}
                </li>
              ))}
            </ul>
            <form action={cleanUpCart} className="mt-3">
              <Button type="submit" size="sm" variant="outline">
                장바구니 정리하기
              </Button>
            </form>
          </div>
        )}

        <ul className="divide-y divide-border border-y border-border">
          {cart.items.map((item) => (
            <li key={item.variantId} className="flex gap-4 py-5">
              <Link href={`/products/${item.productSlug}`} className="w-24 shrink-0">
                <ProductImage image={item.image} name={item.productName} />
              </Link>
              <div className="flex flex-1 flex-col gap-2">
                <div className="flex justify-between gap-4">
                  <div>
                    <Link href={`/products/${item.productSlug}`} className="hover:underline">
                      {item.productName}
                    </Link>
                    {item.optionLabel && (
                      <p className="text-sm text-muted-foreground">{item.optionLabel}</p>
                    )}
                    <p className="text-sm text-muted-foreground">{formatPrice(item.unitPrice)}</p>
                  </div>
                  <p className="whitespace-nowrap">
                    {item.quantity === 0 ? (
                      <span className="text-muted-foreground">품절</span>
                    ) : (
                      formatPrice(item.lineTotal)
                    )}
                  </p>
                </div>
                {item.quantity > 0 && (
                  <CartLineControls
                    variantId={item.variantId}
                    quantity={item.quantity}
                    max={Math.min(item.stock, MAX_QTY_PER_ITEM)}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <aside className="h-fit space-y-3 rounded-md bg-muted/60 p-5 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">상품 금액</span>
          <span>{formatPrice(cart.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">배송비</span>
          <span>{cart.shippingFee === 0 ? "무료" : formatPrice(cart.shippingFee)}</span>
        </div>
        {cart.subtotal > 0 && remainingForFree > 0 && (
          <p className="text-xs text-muted-foreground">
            {formatPrice(remainingForFree)} 더 담으면 무료 배송이에요.
          </p>
        )}
        <div className="flex justify-between border-t border-border pt-3 text-base">
          <span>결제 예정 금액</span>
          <span>{formatPrice(cart.total)}</span>
        </div>
        {needsCleanUp ? (
          <Button className="w-full" size="lg" disabled>
            장바구니를 먼저 정리해 주세요
          </Button>
        ) : (
          <Button asChild className="w-full" size="lg">
            <Link href="/checkout">주문하기</Link>
          </Button>
        )}
      </aside>
    </div>
  );
}

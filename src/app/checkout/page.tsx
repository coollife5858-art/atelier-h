import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";

import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "주문서" };

export default function CheckoutPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12">
      <h1 className="mb-8 font-serif text-3xl">주문서</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-md bg-muted" />}>
        <CheckoutView />
      </Suspense>
    </main>
  );
}

async function CheckoutView() {
  const cart = await getCart();
  const items = cart.items.filter((i) => i.quantity > 0);
  if (items.length === 0) redirect("/cart");

  return (
    <div className="grid gap-10 md:grid-cols-[1fr_300px]">
      <CheckoutForm
        total={cart.total}
        clientKey={process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ?? null}
      />
      <aside className="h-fit space-y-3 rounded-md bg-muted/60 p-5 text-sm md:sticky md:top-6">
        <h2 className="font-medium">주문 상품</h2>
        <ul className="space-y-2">
          {items.map((i) => (
            <li key={i.variantId} className="flex justify-between gap-3">
              <span>
                {i.productName}
                {i.optionLabel && <span className="text-muted-foreground"> · {i.optionLabel}</span>}
                <span className="text-muted-foreground"> × {i.quantity}</span>
              </span>
              <span className="whitespace-nowrap">{formatPrice(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between border-t border-border pt-3">
          <span className="text-muted-foreground">상품 금액</span>
          <span>{formatPrice(cart.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">배송비</span>
          <span>{cart.shippingFee === 0 ? "무료" : formatPrice(cart.shippingFee)}</span>
        </div>
        <div className="flex justify-between border-t border-border pt-3 text-base">
          <span>결제 금액</span>
          <span>{formatPrice(cart.total)}</span>
        </div>
      </aside>
    </div>
  );
}

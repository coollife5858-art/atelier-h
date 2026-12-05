import Link from "next/link";
import { Suspense } from "react";

import { cartItemCount } from "@/lib/cart";

export function SiteHeader() {
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="font-serif text-2xl tracking-wide">
          Atelier H
        </Link>
        <nav className="flex items-center gap-6 text-sm">
          <Link href="/products" className="hover:text-muted-foreground">
            전체 상품
          </Link>
          <Link href="/orders/lookup" className="hover:text-muted-foreground">
            주문 조회
          </Link>
          <Link href="/cart" className="flex items-center gap-1.5 hover:text-muted-foreground">
            장바구니
            {/* 숫자는 손님마다 달라서(쿠키) 따로 불러와요. 그동안 나머지 화면은 바로 보여요. */}
            <Suspense fallback={null}>
              <CartCount />
            </Suspense>
          </Link>
        </nav>
      </div>
    </header>
  );
}

async function CartCount() {
  const count = await cartItemCount();
  if (count === 0) return null;
  return (
    <span className="min-w-5 rounded-full bg-primary px-1.5 py-0.5 text-center text-xs text-primary-foreground">
      {count}
    </span>
  );
}

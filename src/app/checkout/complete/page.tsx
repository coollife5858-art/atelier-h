import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "주문 완료" };

export default function CompletePage(props: PageProps<"/checkout/complete">) {
  return (
    <main className="mx-auto w-full max-w-xl px-6 py-20 text-center">
      <h1 className="font-serif text-3xl">주문해 주셔서 감사해요</h1>
      <p className="mt-4 text-muted-foreground">결제가 완료됐어요. 상품을 정성껏 준비해 보내 드릴게요.</p>
      <Suspense fallback={<div className="mx-auto mt-8 h-20 max-w-xs animate-pulse rounded-md bg-muted" />}>
        <OrderNumber searchParams={props.searchParams} />
      </Suspense>
      <div className="mt-8 flex justify-center gap-3">
        <Button asChild>
          <Link href="/orders/lookup">주문 조회</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/products">쇼핑 계속하기</Link>
        </Button>
      </div>
    </main>
  );
}

async function OrderNumber({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { order } = await searchParams;
  if (typeof order !== "string") return null;
  return (
    <div className="mx-auto mt-8 max-w-xs rounded-md bg-muted/60 p-5">
      <p className="text-sm text-muted-foreground">주문번호</p>
      <p className="mt-1 font-mono text-xl">{order}</p>
      <p className="mt-2 text-xs text-muted-foreground">주문번호와 휴대폰 번호로 주문을 조회할 수 있어요.</p>
    </div>
  );
}

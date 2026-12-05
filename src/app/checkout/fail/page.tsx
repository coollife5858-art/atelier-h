import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "결제 실패" };

export default function FailPage(props: PageProps<"/checkout/fail">) {
  return (
    <main className="mx-auto w-full max-w-xl px-6 py-20 text-center">
      <h1 className="font-serif text-3xl">결제가 완료되지 않았어요</h1>
      <Suspense fallback={<p className="mt-4 h-5" />}>
        <Reason searchParams={props.searchParams} />
      </Suspense>
      <p className="mt-2 text-sm text-muted-foreground">결제되지 않았으니 안심하세요. 장바구니는 그대로 남아 있어요.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Button asChild>
          <Link href="/checkout">다시 결제하기</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/cart">장바구니로</Link>
        </Button>
      </div>
    </main>
  );
}

async function Reason({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { message, code } = await searchParams;
  if (code === "PAY_PROCESS_CANCELED") return <p className="mt-4">결제를 취소하셨어요.</p>;
  return <p className="mt-4">{typeof message === "string" ? message : "알 수 없는 오류가 생겼어요."}</p>;
}

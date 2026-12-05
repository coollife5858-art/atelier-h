import type { Metadata } from "next";

import { LookupForm } from "./lookup-form";

export const metadata: Metadata = { title: "주문 조회" };

export default function LookupPage() {
  return (
    <main className="mx-auto w-full max-w-xl px-6 py-12">
      <h1 className="mb-2 font-serif text-3xl">주문 조회</h1>
      <p className="mb-8 text-sm text-muted-foreground">주문 완료 화면의 주문번호와 주문하실 때 입력한 휴대폰 번호를 넣어 주세요.</p>
      <LookupForm />
    </main>
  );
}

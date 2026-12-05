import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { getAdminState } from "@/lib/admin";

import { signOut } from "../actions";

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-8">
      <nav className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border pb-4 text-sm">
        <span className="font-serif text-xl">관리자</span>
        <Link href="/admin" className="hover:text-muted-foreground">주문</Link>
        <Link href="/admin/products" className="hover:text-muted-foreground">상품·재고</Link>
        <Link href="/" className="text-muted-foreground hover:text-foreground">쇼핑몰 보기</Link>
        <Suspense fallback={null}>
          <Account />
        </Suspense>
      </nav>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-md bg-muted" />}>
        <Gate>{children}</Gate>
      </Suspense>
    </div>
  );
}

async function Account() {
  const admin = await getAdminState();
  if (admin.state === "anon") return null;
  return (
    <form action={signOut} className="ml-auto flex items-center gap-3">
      <span className="text-muted-foreground">{admin.email}</span>
      <Button type="submit" size="sm" variant="outline">로그아웃</Button>
    </form>
  );
}

/** 관리자만 안쪽 화면을 볼 수 있어요. (데이터는 DB 권한으로도 막혀 있어요.) */
async function Gate({ children }: { children: ReactNode }) {
  const admin = await getAdminState();
  if (admin.state === "anon") redirect("/admin/login");
  if (admin.state === "forbidden") {
    return (
      <div className="rounded-md border border-border bg-background p-6">
        <p>{admin.email} 계정은 관리자 권한이 없어요.</p>
        <p className="mt-2 text-sm text-muted-foreground">관리자 계정으로 다시 로그인해 주세요.</p>
      </div>
    );
  }
  return children;
}

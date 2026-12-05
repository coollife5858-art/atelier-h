import type { Metadata } from "next";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "로그인" };

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-sm px-6 py-20">
      <h1 className="mb-2 font-serif text-3xl">관리자 로그인</h1>
      <p className="mb-8 text-sm text-muted-foreground">쇼핑몰 운영자만 들어올 수 있어요.</p>
      <LoginForm />
    </main>
  );
}

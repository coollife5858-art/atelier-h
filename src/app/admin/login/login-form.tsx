"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { signIn, type LoginState } from "../actions";

const inputClass =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-foreground";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, { message: null });
  return (
    <form action={action} className="space-y-3">
      <input name="email" type="email" required autoComplete="username" placeholder="이메일" className={inputClass} />
      <input name="password" type="password" required autoComplete="current-password" placeholder="비밀번호" className={inputClass} />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "확인 중…" : "로그인"}
      </Button>
      {state.message && <p className="text-sm text-red-700" role="alert">{state.message}</p>}
    </form>
  );
}

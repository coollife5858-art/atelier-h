import "server-only";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export type AdminState =
  | { state: "anon" }
  | { state: "forbidden"; email: string }
  | { state: "admin"; email: string };

/** 지금 로그인한 사람이 누구인지, 관리자인지 확인해요. */
export async function getAdminState(): Promise<AdminState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { state: "anon" };
  const email = data.user.email ?? "";
  const { data: isAdmin } = await supabase.rpc("is_admin");
  return isAdmin ? { state: "admin", email } : { state: "forbidden", email };
}

/**
 * 관리자 화면의 데이터 읽기와 서버 액션에서 써요. 관리자가 아니면 로그인 화면으로 보내요.
 * (DB 권한으로도 막혀 있지만, 서버에서 한 번 더 확인해요.)
 */
export async function requireAdmin() {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/admin/login");
  return supabase;
}

/** DB 함수 오류 코드 → 관리자에게 보여줄 문장 */
export function adminErrorMessage(message: string | undefined) {
  const code = message?.match(/[A-Z_]{5,}/)?.[0];
  switch (code) {
    case "INVALID_STATUS":
      return "지금 주문 상태에서는 할 수 없는 작업이에요. 새로고침해서 상태를 확인해 주세요.";
    case "INVALID_INFO":
      return "입력한 내용을 확인해 주세요.";
    case "FORBIDDEN":
      return "관리자만 할 수 있어요.";
    case "ORDER_NOT_FOUND":
      return "주문을 찾을 수 없어요.";
    default:
      return "처리하지 못했어요. 잠시 후 다시 시도해 주세요.";
  }
}

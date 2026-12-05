import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";

/**
 * 로그인과 상관없는 공개 데이터(상품 목록 등)를 읽을 때 쓰는 클라이언트.
 * 쿠키를 읽지 않아서 결과를 캐시(저장해 두고 재사용)할 수 있어요.
 */
export function createPublicClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
}

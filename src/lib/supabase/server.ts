import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

import type { Database } from "./database.types";

/** 서버 컴포넌트·서버 액션·라우트 핸들러에서 쓰는 Supabase 클라이언트. */
export async function createClient() {
  const cookieStore = await cookies();
  // Supabase가 로그인 만료를 확인하려고 현재 시각을 읽어요. 미리 그려 두는 단계가 아니라
  // 실제 요청 때 읽도록 알려 줘요. (안 하면 관리자 화면마다 서버 오류 기록이 남아요.)
  await io();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // 서버 컴포넌트에서는 쿠키를 쓸 수 없어요. 세션 갱신은 proxy(미들웨어)가 맡아요.
          }
        },
      },
    },
  );
}

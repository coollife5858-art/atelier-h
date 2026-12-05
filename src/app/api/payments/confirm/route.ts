import { NextResponse, type NextRequest } from "next/server";

import { CART_COOKIE } from "@/lib/cart";
import { errorCode, orderErrorMessage, serverToken } from "@/lib/orders";
import { createPublicClient } from "@/lib/supabase/public";
import { cancelPayment, confirmPayment } from "@/lib/toss";

/**
 * 토스 결제창에서 결제를 마치면 이 주소로 돌아와요(successUrl).
 * 순서: ① 금액 확인 + 재고 차감 → ② 토스에 결제 승인 요청 → ③ 주문을 "결제 완료"로
 * ②가 실패하면 ①에서 차감한 재고를 되돌려요.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const paymentKey = params.get("paymentKey");
  const orderId = params.get("orderId");
  const amount = Number(params.get("amount"));

  const fail = (code: string, message: string) => {
    const url = new URL("/checkout/fail", request.url);
    url.searchParams.set("code", code);
    url.searchParams.set("message", message);
    return NextResponse.redirect(url, 303);
  };

  if (!paymentKey || !orderId || !Number.isInteger(amount)) {
    return fail("INVALID_REQUEST", "결제 정보가 올바르지 않아요.");
  }

  const db = createPublicClient();
  const token = serverToken();

  // ① 금액 확인 + 재고 차감
  const started = await db.rpc("start_payment", {
    p_order_id: orderId,
    p_amount: amount,
    p_token: token,
  });
  if (started.error) {
    const code = errorCode(started.error.message) ?? "START_FAILED";
    return fail(code, orderErrorMessage(code));
  }

  let method: string | null = null;
  if (started.data !== "ALREADY_PAID") {
    // ② 토스에 결제 승인 요청
    let result: Awaited<ReturnType<typeof confirmPayment>>;
    try {
      result = await confirmPayment({ paymentKey, orderId, amount });
    } catch {
      // 승인 결과를 알 수 없어요. 돈이 빠져나갔을 수도 있으니 재고를 되돌리지 않고 확인 대기로 남겨요.
      return fail(
        "CONFIRM_UNKNOWN",
        "결제 결과를 확인하지 못했어요. 결제 내역이 있다면 고객센터로 문의해 주세요.",
      );
    }

    if (!result.ok) {
      await db.rpc("fail_payment", { p_order_id: orderId, p_token: token });
      return fail(result.error.code, result.error.message);
    }

    if (result.payment.status !== "DONE") {
      // 예: 가상계좌(입금 대기). 첫 버전에서는 바로 결제되는 수단만 받아요.
      await cancelPayment(paymentKey, "지원하지 않는 결제 수단");
      await db.rpc("fail_payment", { p_order_id: orderId, p_token: token });
      return fail("UNSUPPORTED_METHOD", "지금은 카드·간편결제·계좌이체만 지원해요. 다른 결제 수단을 골라 주세요.");
    }

    method = result.payment.method ?? null;
  }

  // ③ 결제 완료로 기록
  const finished = await db.rpc("finish_payment", {
    p_order_id: orderId,
    p_payment_key: paymentKey,
    p_method: method ?? "",
    p_token: token,
  });
  if (finished.error || !finished.data) {
    return fail("FINISH_FAILED", "결제는 완료됐지만 주문 기록 중 문제가 생겼어요. 고객센터로 문의해 주세요.");
  }

  const url = new URL("/checkout/complete", request.url);
  url.searchParams.set("order", finished.data);
  const response = NextResponse.redirect(url, 303);
  response.cookies.delete(CART_COOKIE); // 결제가 끝났으니 장바구니를 비워요
  return response;
}

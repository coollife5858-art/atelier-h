import "server-only";

/**
 * 토스페이먼츠 서버 API. 시크릿 키는 서버에서만 쓰고 브라우저로 절대 보내지 않아요.
 * 시크릿 키 뒤에 ":"을 붙여 base64로 인코딩한 값을 Basic 인증 헤더로 보내요.
 */
const API = "https://api.tosspayments.com/v1/payments";

function authHeader() {
  const secretKey = process.env.TOSS_SECRET_KEY;
  if (!secretKey) throw new Error("TOSS_SECRET_KEY is not set");
  return "Basic " + Buffer.from(`${secretKey}:`).toString("base64");
}

export type TossPayment = { paymentKey: string; orderId: string; status: string; method?: string; totalAmount: number };
export type TossError = { code: string; message: string };

/** 결제 승인. 같은 주문을 두 번 승인하지 않도록 주문 id를 멱등 키로 보내요. */
export async function confirmPayment(params: { paymentKey: string; orderId: string; amount: number }) {
  const res = await fetch(`${API}/confirm`, {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
      "Idempotency-Key": `confirm-${params.orderId}`,
    },
    body: JSON.stringify(params),
    cache: "no-store",
  });
  const body = await res.json();
  return res.ok
    ? ({ ok: true, payment: body as TossPayment } as const)
    : ({ ok: false, error: body as TossError } as const);
}

/**
 * 결제 취소(환불). 이미 취소된 결제면 성공으로 봐요(다시 눌러도 안전하게).
 */
export async function cancelPayment(paymentKey: string, cancelReason: string) {
  const res = await fetch(`${API}/${encodeURIComponent(paymentKey)}/cancel`, {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
      "Idempotency-Key": `cancel-${paymentKey}`,
    },
    body: JSON.stringify({ cancelReason }),
    cache: "no-store",
  });
  if (res.ok) return { ok: true } as const;
  const error = (await res.json().catch(() => ({}))) as Partial<TossError>;
  if (error.code === "ALREADY_CANCELED_PAYMENT") return { ok: true } as const;
  return { ok: false, error: { code: error.code ?? "UNKNOWN", message: error.message ?? "환불 요청이 실패했어요." } } as const;
}

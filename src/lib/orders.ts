import "server-only";

/** 결제 상태를 바꾸는 DB 함수에 넘기는 서버 토큰 */
export function serverToken() {
  const token = process.env.ORDER_SERVER_TOKEN;
  if (!token) throw new Error("ORDER_SERVER_TOKEN is not set");
  return token;
}

/** DB 함수가 내는 오류 코드 → 손님에게 보여줄 문장 */
export function orderErrorMessage(code: string | undefined) {
  switch (code) {
    case "EMPTY_CART":
      return "장바구니가 비어 있어요.";
    case "OUT_OF_STOCK":
      return "주문하시는 사이에 재고가 부족해진 상품이 있어요. 장바구니를 확인해 주세요.";
    case "UNAVAILABLE_ITEM":
      return "판매가 끝난 상품이 있어요. 장바구니를 확인해 주세요.";
    case "INVALID_INFO":
      return "주문 정보를 다시 확인해 주세요.";
    case "INVALID_QUANTITY":
    case "TOO_MANY_ITEMS":
      return "주문 수량을 다시 확인해 주세요.";
    case "AMOUNT_MISMATCH":
      return "결제 금액이 주문 금액과 달라요. 다시 주문해 주세요.";
    default:
      return "주문을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.";
  }
}

/** Supabase 오류 메시지에서 우리 코드(대문자_밑줄)를 뽑아요 */
export function errorCode(message: string | undefined) {
  return message?.match(/[A-Z_]{5,}/)?.[0];
}

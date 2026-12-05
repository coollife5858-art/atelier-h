/**
 * 쇼핑몰 운영 규칙. 숫자만 바꾸면 사이트 전체에 반영돼요.
 */
export const SHIPPING_FEE = 3000; // 기본 배송비(원)
export const FREE_SHIPPING_THRESHOLD = 50000; // 이 금액 이상 사면 무료 배송(원)
export const MAX_QTY_PER_ITEM = 10; // 한 옵션 조합을 한 번에 담을 수 있는 최대 수량

export function shippingFeeFor(subtotal: number) {
  if (subtotal === 0) return 0;
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
}

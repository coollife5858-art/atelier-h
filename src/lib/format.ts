/** 89000 → "89,000원" */
export function formatPrice(won: number) {
  return `${won.toLocaleString("ko-KR")}원`;
}

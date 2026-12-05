// 상품 등록·수정 화면과 서버 액션이 함께 쓰는 모양과 문구

export type ProductStatus = "active" | "hidden" | "draft";

export type ProductInfo = {
  name: string;
  slug: string;
  description: string;
  category_id: string; // "" = 분류 없음
  price: number;
  status: ProductStatus;
  specs: { label: string; value: string }[];
};

export type NewProduct = ProductInfo & {
  options: { name: string; values: string[] }[];
  variants: { values: string[]; stock: number; price_adjustment: number }[];
};

export type ActionResult = { ok: boolean; message: string | null };

export const STATUS_LABEL: Record<ProductStatus, string> = {
  active: "판매 중",
  hidden: "숨김",
  draft: "준비 중",
};

/** 잡화 상품정보고시 기본 항목. 값을 비워 두면 저장하지 않아요. */
export const SPEC_TEMPLATE = [
  "종류",
  "소재",
  "색상",
  "크기",
  "제조자",
  "제조국",
  "취급 시 주의사항",
  "품질보증기준",
  "A/S 책임자와 전화번호",
];

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** DB 오류 → 관리자에게 보여줄 문장 */
export function productErrorMessage(error: { code?: string; message?: string } | null) {
  if (error?.code === "23505") return "이미 쓰고 있는 상품 주소예요. 다른 주소를 입력해 주세요.";
  const code = error?.message?.match(/[A-Z_]{5,}/)?.[0];
  switch (code) {
    case "INVALID_NAME":
      return "상품 이름을 입력해 주세요. (100자까지)";
    case "INVALID_SLUG":
      return "상품 주소는 영문 소문자·숫자·하이픈(-)으로 60자까지 입력해 주세요. 예: wool-muffler";
    case "INVALID_PRICE":
      return "가격은 0 이상의 정수(원)로 입력해 주세요.";
    case "INVALID_SPECS":
      return "상품정보고시는 항목과 내용을 모두 채워 주세요.";
    case "INVALID_OPTIONS":
      return "옵션 이름과 값을 확인해 주세요. 같은 옵션 안에 같은 값이 두 번 있으면 안 돼요.";
    case "INVALID_VARIANTS":
      return "옵션 조합의 재고·추가 금액을 확인해 주세요. (재고는 0 이상, 최종 가격은 0원 이상)";
    case "INVALID_INFO":
      return "판매 상태와 설명을 확인해 주세요.";
    case "PRODUCT_NOT_FOUND":
      return "상품을 찾을 수 없어요.";
    case "FORBIDDEN":
      return "관리자만 할 수 있어요.";
    default:
      return "저장하지 못했어요. 잠시 후 다시 시도해 주세요.";
  }
}

/** 옵션 조합 이름 (예: "블랙 / S"). 관리자 목록과 상세에서 같이 써요. */
export function variantLabel(
  links: { value: { value: string; option: { sort_order: number } | null } | null }[],
) {
  return links
    .map((l) => l.value)
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => (a.option?.sort_order ?? 0) - (b.option?.sort_order ?? 0))
    .map((x) => x.value)
    .join(" / ");
}

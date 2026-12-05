"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";

import { createProduct, saveProductInfo } from "./actions";
import { SLUG_PATTERN, STATUS_LABEL, type ProductInfo, type ProductStatus } from "./product-input";

const inputClass =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-foreground";
const smallInput =
  "rounded-md border border-border bg-background px-2 py-1.5 text-sm outline-none focus:border-foreground";

type OptionDraft = { name: string; values: string };
type VariantDraft = { stock: string; adj: string };

/** "블랙, 아이보리 ,카멜" → ["블랙", "아이보리", "카멜"] (빈 값·중복은 빼요) */
function splitValues(text: string) {
  return [...new Set(text.split(",").map((v) => v.trim()).filter(Boolean))];
}

/** 옵션 값으로 만들 수 있는 모든 조합 */
function combinations(lists: string[][]): string[][] {
  return lists.reduce<string[][]>((acc, list) => acc.flatMap((c) => list.map((v) => [...c, v])), [[]]);
}

const keyOf = (values: string[]) => values.join("\u001f");

export function ProductEditor(
  props:
    | { mode: "create"; categories: { id: number; name: string }[]; initial: ProductInfo }
    | { mode: "edit"; productId: string; categories: { id: number; name: string }[]; initial: ProductInfo },
) {
  const { categories, initial } = props;
  const [info, setInfo] = useState(initial);
  const [options, setOptions] = useState<OptionDraft[]>([]);
  const [variants, setVariants] = useState<Record<string, VariantDraft>>({});
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof ProductInfo>(k: K, v: ProductInfo[K]) => setInfo((s) => ({ ...s, [k]: v }));

  // 옵션이 바뀌면 조합 표도 바로 다시 만들어요.
  const parsedOptions = options.map((o) => ({ name: o.name.trim(), values: splitValues(o.values) }));
  const combos = props.mode === "create" ? combinations(parsedOptions.map((o) => o.values)) : [];
  const variantOf = (values: string[]) => variants[keyOf(values)] ?? { stock: "0", adj: "0" };
  const setVariant = (values: string[], patch: Partial<VariantDraft>) =>
    setVariants((s) => ({ ...s, [keyOf(values)]: { ...variantOf(values), ...patch } }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);

    const specs = info.specs
      .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
      .filter((s) => s.label || s.value)
      .filter((s) => s.value); // 내용을 비운 항목은 저장하지 않아요.
    if (specs.some((s) => !s.label)) return setResult({ ok: false, message: "상품정보고시 항목 이름을 채워 주세요." });
    if (!SLUG_PATTERN.test(info.slug)) {
      return setResult({
        ok: false,
        message: "상품 주소는 영문 소문자·숫자·하이픈(-)만 쓸 수 있어요. 예: wool-muffler",
      });
    }
    const base: ProductInfo = { ...info, name: info.name.trim(), price: Number(info.price), specs };

    startTransition(async () => {
      if (props.mode === "edit") {
        const r = await saveProductInfo(props.productId, base);
        setResult({ ok: r.ok, message: r.message ?? "" });
        return;
      }
      if (parsedOptions.some((o) => !o.name || o.values.length === 0)) {
        setResult({ ok: false, message: "옵션 이름과 값을 채우거나, 쓰지 않는 옵션은 지워 주세요." });
        return;
      }
      const r = await createProduct({
        ...base,
        options: parsedOptions,
        variants: combos.map((values) => ({
          values,
          stock: Number(variantOf(values).stock || 0),
          price_adjustment: Number(variantOf(values).adj || 0),
        })),
      });
      // 성공하면 서버가 상품 화면으로 이동시켜요. 여기 오는 건 실패한 경우예요.
      if (!r.ok) setResult({ ok: false, message: r.message ?? "저장하지 못했어요." });
    });
  }

  return (
    <form onSubmit={submit} className="space-y-10">
      {/* 기본 정보 */}
      <fieldset className="grid gap-4 md:grid-cols-2">
        <legend className="mb-3 text-lg font-medium">기본 정보</legend>
        <label className="space-y-1 md:col-span-2">
          <span className="text-sm">상품 이름</span>
          <input required maxLength={100} value={info.name} onChange={(e) => set("name", e.target.value)} className={inputClass} />
        </label>
        <label className="space-y-1 md:col-span-2">
          <span className="text-sm">상품 주소</span>
          <div className="flex items-center gap-1 text-sm">
            <span className="text-muted-foreground">/products/</span>
            <input
              required
              maxLength={60}
              value={info.slug}
              onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"))}
              placeholder="wool-muffler"
              className={inputClass}
            />
          </div>
          <span className="block text-xs text-muted-foreground">
            영문 소문자·숫자·하이픈(-)으로 써요. 손님이 보는 주소라서 판매 시작 후에는 되도록 바꾸지 마세요.
          </span>
        </label>
        <label className="space-y-1 md:col-span-2">
          <span className="text-sm">설명</span>
          <textarea
            rows={5}
            maxLength={5000}
            value={info.description}
            onChange={(e) => set("description", e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm">분류</span>
          <select value={info.category_id} onChange={(e) => set("category_id", e.target.value)} className={inputClass}>
            <option value="">분류 없음</option>
            {categories.map((c) => (
              <option key={c.id} value={String(c.id)}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm">기본 가격 (원)</span>
          <input
            required
            type="number"
            min={0}
            step={100}
            value={info.price}
            onChange={(e) => set("price", e.target.valueAsNumber || 0)}
            className={inputClass}
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm">판매 상태</span>
          <select value={info.status} onChange={(e) => set("status", e.target.value as ProductStatus)} className={inputClass}>
            {(Object.keys(STATUS_LABEL) as ProductStatus[]).map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
          <span className="block text-xs text-muted-foreground">
            사진까지 다 올린 뒤 &quot;판매 중&quot;으로 바꾸면 손님에게 보여요.
          </span>
        </label>
      </fieldset>

      {/* 옵션 (등록할 때만) */}
      {props.mode === "create" && (
        <fieldset className="space-y-4">
          <legend className="mb-1 text-lg font-medium">옵션</legend>
          <p className="text-sm text-muted-foreground">
            색상·사이즈처럼 손님이 고르는 항목이에요. 값은 쉼표(,)로 구분해요. 옵션이 없는 상품은 비워 두세요.
            <br />
            옵션 구성은 등록한 뒤에는 바꿀 수 없어요. (재고·판매 여부는 언제든 바꿀 수 있어요.)
          </p>
          {options.map((o, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <input
                value={o.name}
                maxLength={30}
                onChange={(e) => setOptions((s) => s.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                placeholder="옵션 이름 (예: 색상)"
                className={`${smallInput} w-40`}
              />
              <input
                value={o.values}
                onChange={(e) => setOptions((s) => s.map((x, j) => (j === i ? { ...x, values: e.target.value } : x)))}
                placeholder="값 (예: 블랙, 아이보리, 카멜)"
                className={`${smallInput} min-w-64 flex-1`}
              />
              <Button type="button" size="sm" variant="ghost" onClick={() => setOptions((s) => s.filter((_, j) => j !== i))}>
                지우기
              </Button>
            </div>
          ))}
          {options.length < 3 && (
            <Button type="button" size="sm" variant="outline" onClick={() => setOptions((s) => [...s, { name: "", values: "" }])}>
              + 옵션 추가
            </Button>
          )}

          <div>
            <h3 className="mb-2 text-sm font-medium">
              {combos.length === 1 && combos[0].length === 0 ? "재고" : `옵션 조합별 재고 (${combos.length}개)`}
            </h3>
            {combos.length > 200 ? (
              <p className="text-sm text-red-700">조합이 너무 많아요({combos.length}개). 옵션 값을 줄여 주세요.</p>
            ) : (
              <ul className="divide-y divide-border rounded-md border border-border">
                {combos.map((values) => {
                  const v = variantOf(values);
                  const adj = Number(v.adj || 0);
                  return (
                    <li key={keyOf(values)} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
                      <span className="min-w-32 flex-1">{values.join(" / ") || "옵션 없음"}</span>
                      <label className="flex items-center gap-1">
                        <span className="text-muted-foreground">재고</span>
                        <input
                          type="number"
                          min={0}
                          value={v.stock}
                          onChange={(e) => setVariant(values, { stock: e.target.value })}
                          className={`${smallInput} w-20 text-right`}
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        <span className="text-muted-foreground">추가 금액</span>
                        <input
                          type="number"
                          step={100}
                          value={v.adj}
                          onChange={(e) => setVariant(values, { adj: e.target.value })}
                          className={`${smallInput} w-24 text-right`}
                        />
                      </label>
                      <span className="w-24 text-right text-muted-foreground">
                        {formatPrice(Number(info.price || 0) + adj)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </fieldset>
      )}

      {/* 상품정보고시 */}
      <fieldset className="space-y-2">
        <legend className="mb-1 text-lg font-medium">상품정보 제공 고시</legend>
        <p className="mb-2 text-sm text-muted-foreground">
          법으로 정해진 상품 정보예요. 해당하지 않는 항목은 내용을 비워 두면 저장하지 않아요.
        </p>
        {info.specs.map((s, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <input
              value={s.label}
              maxLength={50}
              onChange={(e) => set("specs", info.specs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
              placeholder="항목"
              className={`${smallInput} w-48`}
            />
            <input
              value={s.value}
              maxLength={500}
              onChange={(e) => set("specs", info.specs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
              placeholder="내용"
              className={`${smallInput} min-w-64 flex-1`}
            />
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => set("specs", info.specs.filter((_, j) => j !== i))}
            >
              지우기
            </Button>
          </div>
        ))}
        {info.specs.length < 30 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => set("specs", [...info.specs, { label: "", value: "" }])}
          >
            + 항목 추가
          </Button>
        )}
      </fieldset>

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
        <Button type="submit" size="lg" disabled={pending || combos.length > 200}>
          {pending ? "저장 중…" : props.mode === "create" ? "상품 등록" : "기본 정보 저장"}
        </Button>
        {result?.message && (
          <p role="alert" className={result.ok ? "text-sm text-emerald-700" : "text-sm text-red-700"}>
            {result.message}
          </p>
        )}
      </div>
    </form>
  );
}

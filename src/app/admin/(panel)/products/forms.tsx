"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { updateProduct, updateVariant, type SaveResult } from "./actions";

const initial: SaveResult = { ok: true, message: null };
const inputClass =
  "rounded-md border border-border bg-background px-2 py-1.5 text-sm outline-none focus:border-foreground";

function Note({ r }: { r: SaveResult }) {
  if (!r.message) return null;
  return <span className={r.ok ? "text-xs text-emerald-700" : "text-xs text-red-700"}>{r.message}</span>;
}

export function ProductForm({ id, price, status }: { id: string; price: number; status: string }) {
  const [state, action, pending] = useActionState(updateProduct.bind(null, id), initial);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1 text-sm">
        <span className="text-muted-foreground">기본 가격</span>
        <input name="price" type="number" min={0} step={100} defaultValue={price} className={`${inputClass} w-28 text-right`} />
        <span>원</span>
      </label>
      <select name="status" defaultValue={status} className={inputClass} aria-label="판매 상태">
        <option value="active">판매 중</option>
        <option value="hidden">숨김</option>
        <option value="draft">준비 중</option>
      </select>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>저장</Button>
      <Note r={state} />
    </form>
  );
}

export function VariantForm({ id, stock, isActive }: { id: string; stock: number; isActive: boolean }) {
  const [state, action, pending] = useActionState(updateVariant.bind(null, id), initial);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1 text-sm">
        <span className="text-muted-foreground">재고</span>
        <input name="stock" type="number" min={0} defaultValue={stock} className={`${inputClass} w-20 text-right`} />
      </label>
      <label className="flex items-center gap-1 text-sm">
        <input name="is_active" type="checkbox" defaultChecked={isActive} />
        판매
      </label>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>저장</Button>
      <Note r={state} />
    </form>
  );
}

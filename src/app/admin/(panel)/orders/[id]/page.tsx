import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { requireAdmin } from "@/lib/admin";
import { formatPrice } from "@/lib/format";
import { ORDER_STATUS_LABEL } from "@/lib/order-status";

import { OrderActions } from "./order-actions";

export const metadata: Metadata = { title: "주문 상세" };

export default function OrderDetailPage(props: PageProps<"/admin/orders/[id]">) {
  return (
    <main>
      <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">← 주문 목록</Link>
      <Suspense fallback={<div className="mt-4 h-96 animate-pulse rounded-md bg-muted" />}>
        <OrderDetail id={props.params.then((p) => p.id)} />
      </Suspense>
    </main>
  );
}

const UUID = /^[0-9a-f-]{36}$/i;

async function OrderDetail({ id: idPromise }: { id: Promise<string> }) {
  const id = await idPromise;
  if (!UUID.test(id)) notFound();

  const supabase = await requireAdmin();
  const { data: o } = await supabase
    .from("orders")
    .select("*, items:order_items(id, product_name, option_label, unit_price, quantity, line_total)")
    .eq("id", id)
    .maybeSingle();
  if (!o) notFound();

  const rows: [string, string | null][] = [
    ["주문일시", fmt(o.created_at)],
    ["결제일시", fmt(o.paid_at)],
    ["결제 수단", o.payment_method],
    ["발송일시", fmt(o.shipped_at)],
    ["배송완료일시", fmt(o.delivered_at)],
    ["취소일시", fmt(o.cancelled_at)],
    ["취소 사유", o.cancel_reason || null],
  ];

  return (
    <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-mono text-2xl">{o.order_number}</h1>
          <span className="rounded-full bg-foreground px-3 py-0.5 text-sm text-background">{ORDER_STATUS_LABEL[o.status]}</span>
        </div>

        <section className="rounded-md border border-border bg-background p-5">
          <h2 className="mb-3 font-medium">주문 상품</h2>
          <ul className="divide-y divide-border text-sm">
            {o.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-4 py-2">
                <span>
                  {i.product_name}
                  {i.option_label && <span className="text-muted-foreground"> · {i.option_label}</span>}
                  <span className="text-muted-foreground"> × {i.quantity}</span>
                </span>
                <span className="whitespace-nowrap tabular-nums">{formatPrice(i.line_total)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">상품 금액</dt><dd>{formatPrice(o.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">배송비</dt><dd>{o.shipping_fee === 0 ? "무료" : formatPrice(o.shipping_fee)}</dd></div>
            <div className="flex justify-between text-base"><dt>결제 금액</dt><dd>{formatPrice(o.total)}</dd></div>
          </dl>
        </section>

        <section className="grid gap-4 rounded-md border border-border bg-background p-5 text-sm sm:grid-cols-2">
          <div>
            <h2 className="mb-2 font-medium">주문자</h2>
            <p>{o.orderer_name}</p>
            <p>{phone(o.orderer_phone)}</p>
            {o.orderer_email && <p>{o.orderer_email}</p>}
          </div>
          <div>
            <h2 className="mb-2 font-medium">배송지</h2>
            <p>{o.recipient_name} · {phone(o.recipient_phone)}</p>
            <p>({o.postcode}) {o.address1} {o.address2}</p>
            {o.delivery_memo && <p className="text-muted-foreground">메모: {o.delivery_memo}</p>}
            {o.tracking_number && <p className="mt-1">송장: {o.courier} {o.tracking_number}</p>}
          </div>
        </section>

        <section className="rounded-md border border-border bg-background p-5 text-sm">
          <dl className="grid grid-cols-[7rem_1fr] gap-y-1">
            {rows.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted-foreground">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <aside className="h-fit rounded-md border border-border bg-background p-5">
        <h2 className="mb-4 font-medium">처리하기</h2>
        <OrderActions orderId={o.id} status={o.status} courier={o.courier} trackingNumber={o.tracking_number} />
      </aside>
    </div>
  );
}

function fmt(iso: string | null) {
  return iso ? new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : null;
}

function phone(p: string) {
  return p.replace(/^(\d{2,3})(\d{3,4})(\d{4})$/, "$1-$2-$3");
}

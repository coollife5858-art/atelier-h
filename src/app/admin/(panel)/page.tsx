import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { requireAdmin } from "@/lib/admin";
import { formatPrice } from "@/lib/format";
import { ORDER_STATUS_LABEL, type OrderStatus } from "@/lib/order-status";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "주문" };

const TABS: { key: string; label: string; statuses: OrderStatus[] }[] = [
  { key: "todo", label: "처리할 주문", statuses: ["paid", "preparing"] },
  { key: "shipped", label: "배송 중", statuses: ["shipped"] },
  { key: "delivered", label: "배송 완료", statuses: ["delivered"] },
  { key: "cancelled", label: "취소", statuses: ["cancelled"] },
  { key: "unpaid", label: "미결제", statuses: ["pending_payment", "paying", "payment_failed"] },
];

export default function OrdersPage(props: PageProps<"/admin">) {
  return (
    <main>
      <h1 className="mb-6 font-serif text-3xl">주문</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-md bg-muted" />}>
        <OrderList searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function OrderList({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { tab: tabParam } = await searchParams;
  const tab = TABS.find((t) => t.key === tabParam) ?? TABS[0];

  const supabase = await requireAdmin();
  const { data: orders, error } = await supabase
    .from("orders")
    .select("id, order_number, status, order_name, orderer_name, recipient_name, total, created_at")
    .in("status", tab.statuses)
    .order("created_at", { ascending: tab.key === "todo" }) // 처리할 주문은 오래된 것부터
    .limit(200);

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === "todo" ? "/admin" : `/admin?tab=${t.key}`}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              t.key === tab.key ? "border-foreground bg-foreground text-background" : "border-border bg-background hover:border-foreground",
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>
      {tab.key === "unpaid" && (
        <p className="mb-4 text-sm text-muted-foreground">
          주문서만 쓰고 결제하지 않았거나 결제가 실패한 주문이에요. 재고에는 영향이 없어요. &quot;결제 확인 중&quot;이 오래 남아 있으면 토스 관리 화면에서 결제 여부를 확인해 주세요.
        </p>
      )}
      {error ? (
        <p className="text-red-700">주문을 불러오지 못했어요.</p>
      ) : !orders?.length ? (
        <p className="rounded-md border border-border bg-background p-8 text-center text-muted-foreground">해당하는 주문이 없어요.</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border bg-background">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-normal">주문일시</th>
                <th className="px-4 py-3 font-normal">주문번호</th>
                <th className="px-4 py-3 font-normal">상품</th>
                <th className="px-4 py-3 font-normal">주문자 → 받는 분</th>
                <th className="px-4 py-3 text-right font-normal">금액</th>
                <th className="px-4 py-3 font-normal">상태</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-muted/50">
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDateTime(o.created_at)}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <Link href={`/admin/orders/${o.id}`} className="font-mono underline-offset-2 hover:underline">
                      {o.order_number}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{o.order_name}</td>
                  <td className="px-4 py-3">{o.orderer_name} → {o.recipient_name}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{formatPrice(o.total)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{ORDER_STATUS_LABEL[o.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

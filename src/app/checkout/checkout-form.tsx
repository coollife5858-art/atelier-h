"use client";

import {
  ANONYMOUS,
  loadTossPayments,
  type TossPaymentsWidgets,
} from "@tosspayments/tosspayments-sdk";
import Script from "next/script";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";

import { placeOrder, type OrderInfo } from "./actions";

// 카카오(다음) 우편번호 서비스. 무료이고 키가 필요 없어요.
declare global {
  interface Window {
    daum?: {
      Postcode: new (options: {
        oncomplete: (data: { zonecode: string; roadAddress: string; jibunAddress: string }) => void;
      }) => { open: () => void };
    };
  }
}

const inputClass =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-foreground";

export function CheckoutForm({ total, clientKey }: { total: number; clientKey: string | null }) {
  const widgetsRef = useRef<TossPaymentsWidgets | null>(null);
  const [widgetReady, setWidgetReady] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [sameAsOrderer, setSameAsOrderer] = useState(true);
  const [postcode, setPostcode] = useState("");
  const [address1, setAddress1] = useState("");

  // 토스 결제위젯(결제 수단 선택 + 약관 동의)을 화면에 그려요.
  useEffect(() => {
    if (!clientKey) return;
    let cancelled = false;
    (async () => {
      const toss = await loadTossPayments(clientKey);
      const widgets = toss.widgets({ customerKey: ANONYMOUS });
      await widgets.setAmount({ currency: "KRW", value: total });
      await Promise.all([
        widgets.renderPaymentMethods({ selector: "#payment-method" }),
        widgets.renderAgreement({ selector: "#agreement" }),
      ]);
      if (!cancelled) {
        widgetsRef.current = widgets;
        setWidgetReady(true);
      }
    })().catch(() => setMessage("결제창을 불러오지 못했어요. 새로고침해 주세요."));
    return () => {
      cancelled = true;
    };
  }, [clientKey, total]);

  function openPostcode() {
    if (!window.daum) return;
    new window.daum.Postcode({
      oncomplete(data) {
        setPostcode(data.zonecode);
        setAddress1(data.roadAddress || data.jibunAddress);
      },
    }).open();
  }

  function submit(formData: FormData) {
    const get = (k: string) => String(formData.get(k) ?? "").trim();
    const info: OrderInfo = {
      orderer_name: get("orderer_name"),
      orderer_phone: get("orderer_phone").replace(/\D/g, ""),
      orderer_email: get("orderer_email"),
      recipient_name: sameAsOrderer ? get("orderer_name") : get("recipient_name"),
      recipient_phone: (sameAsOrderer ? get("orderer_phone") : get("recipient_phone")).replace(/\D/g, ""),
      postcode,
      address1,
      address2: get("address2"),
      delivery_memo: get("delivery_memo"),
    };
    if (!info.postcode || !info.address1) {
      setMessage("주소 찾기 버튼으로 배송지 주소를 입력해 주세요.");
      return;
    }
    setMessage(null);

    startTransition(async () => {
      const widgets = widgetsRef.current;
      if (!widgets) return;

      // ① 주문서 저장 (가격·재고는 서버가 다시 계산)
      const order = await placeOrder(info);
      if (!order.ok) {
        setMessage(order.message);
        return;
      }
      // 그사이 가격이 바뀌었으면 금액을 맞추고 다시 확인받아요.
      if (order.total !== total) {
        await widgets.setAmount({ currency: "KRW", value: order.total });
        setMessage(`결제 금액이 ${formatPrice(order.total)}으로 바뀌었어요. 확인 후 다시 눌러 주세요.`);
        return;
      }

      // ② 토스 결제창 열기. 결제를 마치면 successUrl로 돌아와요.
      try {
        await widgets.requestPayment({
          orderId: order.orderId,
          orderName: order.orderName,
          customerName: info.orderer_name,
          customerEmail: info.orderer_email || undefined,
          customerMobilePhone: info.orderer_phone,
          successUrl: `${window.location.origin}/api/payments/confirm`,
          failUrl: `${window.location.origin}/checkout/fail`,
        });
      } catch (e) {
        // 손님이 결제창을 닫은 경우 등. 돈도 재고도 그대로예요.
        const code = (e as { code?: string } | null)?.code;
        if (code === "USER_CANCEL" || code === "PAY_PROCESS_CANCELED") {
          setMessage("결제를 취소하셨어요. 결제된 금액은 없고 장바구니도 그대로예요. 준비되면 다시 눌러 주세요.");
        } else {
          const msg = e instanceof Error ? e.message : null;
          setMessage(msg ? `결제가 진행되지 않았어요. (${msg})` : "결제가 진행되지 않았어요.");
        }
      }
    });
  }

  return (
    <form action={submit} className="space-y-10">
      <Script src="https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js" strategy="lazyOnload" />

      <fieldset className="space-y-3">
        <legend className="mb-3 font-medium">주문하시는 분</legend>
        <input name="orderer_name" required maxLength={50} placeholder="이름" className={inputClass} autoComplete="name" />
        <input
          name="orderer_phone"
          required
          inputMode="numeric"
          pattern="01[0-9][\-\s]?[0-9]{3,4}[\-\s]?[0-9]{4}"
          title="휴대폰 번호를 입력해 주세요 (예: 010-1234-5678)"
          placeholder="휴대폰 번호 (주문 조회에 써요)"
          className={inputClass}
          autoComplete="tel"
        />
        <input name="orderer_email" type="email" maxLength={100} placeholder="이메일 (선택)" className={inputClass} autoComplete="email" />
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="mb-3 font-medium">배송지</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={sameAsOrderer} onChange={(e) => setSameAsOrderer(e.target.checked)} />
          주문하시는 분과 같아요
        </label>
        {!sameAsOrderer && (
          <>
            <input name="recipient_name" required maxLength={50} placeholder="받는 분 이름" className={inputClass} />
            <input
              name="recipient_phone"
              required
              inputMode="numeric"
              placeholder="받는 분 연락처"
              className={inputClass}
            />
          </>
        )}
        <div className="flex gap-2">
          <input value={postcode} readOnly placeholder="우편번호" className={`${inputClass} max-w-32`} />
          <Button type="button" variant="outline" onClick={openPostcode}>
            주소 찾기
          </Button>
        </div>
        <input value={address1} readOnly placeholder="기본 주소" className={inputClass} />
        <input name="address2" maxLength={200} placeholder="상세 주소 (동·호수 등)" className={inputClass} />
        <input name="delivery_memo" maxLength={200} placeholder="배송 메모 (선택)" className={inputClass} />
      </fieldset>

      <section>
        <h2 className="mb-3 font-medium">결제 수단</h2>
        {clientKey ? (
          <>
            <div id="payment-method" />
            <div id="agreement" />
          </>
        ) : (
          <p className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm">
            결제 키가 아직 설정되지 않았어요. 토스페이먼츠 테스트 키를 넣으면 결제창이 나타나요.
          </p>
        )}
      </section>

      {message && <p className="text-sm text-red-700" role="alert">{message}</p>}

      <Button type="submit" size="lg" className="w-full" disabled={!widgetReady || pending}>
        {pending ? "처리 중…" : `${formatPrice(total)} 결제하기`}
      </Button>
    </form>
  );
}

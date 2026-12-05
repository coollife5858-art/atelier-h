// PROTOTYPE: 홈 디자인 시안 3가지를 ?variant=A|B|C 로 바꿔 보는 임시 홈 화면.
// 시안을 고르면 고른 것만 정식 코드로 다시 만들고, 이 파일과 _home-prototype 폴더는 지워요.
import { Suspense } from "react";

import { PrototypeSwitcher } from "@/components/prototype-switcher";
import { listProducts } from "@/lib/catalog";

import { nameA, VariantA } from "./_home-prototype/variant-a";
import { nameB, VariantB } from "./_home-prototype/variant-b";
import { nameC, VariantC } from "./_home-prototype/variant-c";

const VARIANTS = [
  { key: "A", name: nameA },
  { key: "B", name: nameB },
  { key: "C", name: nameC },
];

export default function Home(props: PageProps<"/">) {
  return (
    <Suspense fallback={<div className="h-[70vh] animate-pulse bg-muted" />}>
      <HomeVariants searchParams={props.searchParams} />
    </Suspense>
  );
}

async function HomeVariants({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const [{ variant: raw }, products] = await Promise.all([searchParams, listProducts()]);
  const variant = typeof raw === "string" && ["A", "B", "C"].includes(raw.toUpperCase()) ? raw.toUpperCase() : "A";
  // 실제(production) 사이트에서는 전환 막대를 숨겨요.
  const showSwitcher = process.env.VERCEL_ENV !== "production";

  return (
    <>
      {variant === "A" && <VariantA products={products} />}
      {variant === "B" && <VariantB products={products} />}
      {variant === "C" && <VariantC products={products} />}
      {showSwitcher && <PrototypeSwitcher variants={VARIANTS} current={variant} />}
    </>
  );
}

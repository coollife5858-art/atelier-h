import type { Metadata } from "next";
import { Cormorant_Garamond } from "next/font/google";
import { SiteHeader } from "@/components/site-header";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Atelier H", template: "%s | Atelier H" },
  description: "Atelier H — 손끝에서 완성되는 일상의 소품",
};

// 영문 제목용 세리프 글꼴 (브랜드 이름 등). 한글 본문은 Pretendard.
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`h-full antialiased ${cormorant.variable}`}>
      <head>
        {/* 한글 글꼴 Pretendard: 화면에 쓰인 글자만 골라 내려받아서 가벼워요. */}
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { template: "%s | Atelier H 관리자", default: "Atelier H 관리자" },
  robots: { index: false, follow: false }, // 검색엔진에 노출하지 않아요
};

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return <div className="flex-1 bg-muted/40">{children}</div>;
}

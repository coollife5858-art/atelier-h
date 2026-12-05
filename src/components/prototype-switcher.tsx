"use client";

// PROTOTYPE: 디자인 시안 전환 막대. 시안을 고르고 나면 지워요. (실제 사이트에는 나오지 않아요.)
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

export function PrototypeSwitcher({
  variants,
  current,
}: {
  variants: { key: string; name: string }[];
  current: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const i = Math.max(0, variants.findIndex((v) => v.key === current));

  function go(step: number) {
    const next = variants[(i + step + variants.length) % variants.length];
    router.replace(`${pathname}?variant=${next.key}`, { scroll: false });
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full bg-[#ff3d7f] p-1 font-sans text-sm text-white shadow-2xl">
      <button type="button" onClick={() => go(-1)} className="rounded-full px-4 py-2 hover:bg-white/20" aria-label="이전 시안">
        ←
      </button>
      <span className="min-w-48 px-2 text-center font-medium">
        시안 {variants[i].key} · {variants[i].name}
      </span>
      <button type="button" onClick={() => go(1)} className="rounded-full px-4 py-2 hover:bg-white/20" aria-label="다음 시안">
        →
      </button>
    </div>
  );
}

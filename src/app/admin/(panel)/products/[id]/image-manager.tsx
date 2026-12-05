"use client";

import { useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

import { addImage, deleteImage, moveImage } from "../actions";

const MAX_SIDE = 1600; // 긴 쪽을 이 크기(px)까지 줄여요.
const MAX_FILES = 10;

/**
 * 사진을 브라우저에서 줄이고(용량↓, 속도↑) WebP로 바꿔요.
 * WebP를 못 만드는 브라우저(일부 사파리)는 JPG로 만들어요.
 */
async function shrink(file: File): Promise<{ blob: Blob; ext: "webp" | "jpg" }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#fff"; // 투명한 부분은 흰 배경으로
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const toBlob = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  const webp = await toBlob("image/webp");
  if (webp?.type === "image/webp") return { blob: webp, ext: "webp" };
  const jpg = await toBlob("image/jpeg");
  if (!jpg) throw new Error("encode");
  return { blob: jpg, ext: "jpg" };
}

export function ImageManager({
  productId,
  productName,
  images,
}: {
  productId: string;
  productName: string;
  images: { id: number; url: string }[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const busy = pending || progress !== null;

  async function upload(files: File[]) {
    if (files.length === 0) return;
    if (files.length > MAX_FILES) {
      setResult({ ok: false, message: `한 번에 ${MAX_FILES}장까지 올릴 수 있어요.` });
      return;
    }
    setResult(null);
    const supabase = createClient();
    let done = 0;
    const failed: string[] = [];
    for (const file of files) {
      setProgress(`올리는 중… (${done + 1}/${files.length})`);
      try {
        const { blob, ext } = await shrink(file);
        const path = `${productId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage
          .from("product-images")
          .upload(path, blob, { contentType: ext === "webp" ? "image/webp" : "image/jpeg", cacheControl: "31536000" });
        if (error) throw error;
        const r = await addImage(productId, path);
        if (!r.ok) throw new Error(r.message ?? "");
        done++;
      } catch {
        failed.push(file.name);
      }
    }
    setProgress(null);
    if (inputRef.current) inputRef.current.value = "";
    setResult(
      failed.length === 0
        ? { ok: true, message: `사진 ${done}장을 올렸어요.` }
        : {
            ok: false,
            message: `${failed.join(", ")} 사진을 올리지 못했어요. JPG·PNG·WebP 사진인지 확인하고 다시 올려 주세요.`,
          },
    );
  }

  function run(action: () => Promise<{ ok: boolean; message: string | null }>) {
    setResult(null);
    startTransition(async () => {
      const r = await action();
      if (r.message) setResult({ ok: r.ok, message: r.message });
    });
  }

  return (
    <div className="space-y-4">
      {images.length === 0 ? (
        <p className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          아직 사진이 없어요. 손님에게는 이름 첫 글자가 대신 보여요.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((img, i) => (
            <li key={img.id} className="overflow-hidden rounded-md border border-border bg-background">
              <div className="relative aspect-square bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={`${productName} 사진 ${i + 1}`} className="h-full w-full object-cover" />
                {i === 0 && (
                  <span className="absolute top-2 left-2 rounded bg-foreground px-2 py-0.5 text-xs text-background">
                    대표
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1 p-2">
                {i > 0 && (
                  <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => run(() => moveImage(img.id, "first"))}>
                    대표로
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busy || i === 0}
                  aria-label="앞으로"
                  onClick={() => run(() => moveImage(img.id, "prev"))}
                >
                  ←
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busy || i === images.length - 1}
                  aria-label="뒤로"
                  onClick={() => run(() => moveImage(img.id, "next"))}
                >
                  →
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="ml-auto text-red-700"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("이 사진을 지울까요? 되돌릴 수 없어요.")) run(() => deleteImage(img.id));
                  }}
                >
                  지우기
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            startTransition(() => upload(files));
          }}
        />
        <Button type="button" variant="outline" disabled={busy} onClick={() => inputRef.current?.click()}>
          + 사진 올리기
        </Button>
        <span className="text-xs text-muted-foreground">JPG·PNG·WebP, 여러 장 한꺼번에 골라도 돼요.</span>
        {progress && <span className="text-sm">{progress}</span>}
        {result && (
          <span role="alert" className={result.ok ? "text-sm text-emerald-700" : "text-sm text-red-700"}>
            {result.message}
          </span>
        )}
      </div>
    </div>
  );
}

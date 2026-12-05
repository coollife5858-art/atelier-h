"use client";

import { useState } from "react";

import { ProductImage } from "@/components/product-image";
import { cn } from "@/lib/utils";

/** 상품 사진 여러 장: 큰 사진 + 아래 작은 사진을 눌러 바꿔 보기 */
export function ProductGallery({ images, name }: { images: { url: string; alt: string }[]; name: string }) {
  const [index, setIndex] = useState(0);
  const current = images[index] ?? images[0] ?? null;

  return (
    <div className="space-y-3">
      <ProductImage image={current} name={name} />
      {images.length > 1 && (
        <ul className="grid grid-cols-5 gap-2">
          {images.map((img, i) => (
            <li key={img.url}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`${i + 1}번째 사진 보기`}
                aria-current={i === index}
                className={cn(
                  "block aspect-square w-full overflow-hidden rounded bg-muted ring-offset-2 transition",
                  i === index ? "ring-2 ring-foreground" : "opacity-70 hover:opacity-100",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt="" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

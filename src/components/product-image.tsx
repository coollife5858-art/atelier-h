import { cn } from "@/lib/utils";

/**
 * 상품 사진. 아직 사진이 없으면 이름 첫 글자를 넣은 빈 칸을 보여줘요.
 * (사진은 관리자 화면 → 상품·재고 → 수정·사진에서 올려요.)
 */
export function ProductImage({
  image,
  name,
  className,
}: {
  image: { url: string; alt: string } | null;
  name: string;
  className?: string;
}) {
  return (
    <div className={cn("relative aspect-square overflow-hidden rounded-md bg-muted", className)}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image.url} alt={image.alt || name} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center font-serif text-6xl text-muted-foreground/40">
          {name.slice(0, 1)}
        </div>
      )}
    </div>
  );
}

import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-24 text-center">
      <p className="text-xs tracking-[0.3em] text-muted-foreground uppercase">
        Coming soon
      </p>
      <h1 className="font-serif text-5xl tracking-wide sm:text-7xl">Atelier H</h1>
      <p className="max-w-md text-muted-foreground">
        손끝에서 완성되는 일상의 소품. 곧 문을 엽니다.
      </p>
      <Button size="lg" asChild>
        <Link href="/products">쇼핑하기</Link>
      </Button>
    </main>
  );
}

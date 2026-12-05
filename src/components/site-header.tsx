import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="font-serif text-2xl tracking-wide">
          Atelier H
        </Link>
        <nav className="flex gap-6 text-sm">
          <Link href="/products" className="hover:text-muted-foreground">
            전체 상품
          </Link>
        </nav>
      </div>
    </header>
  );
}

import Link from "next/link";
import { Compass } from "lucide-react";

export function BrandLogo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group">
      <div className="clay-elevated flex h-9 w-9 items-center justify-center rounded-xl text-[var(--accent)] transition-transform group-hover:scale-105">
        <Compass className="h-5 w-5" strokeWidth={2.1} />
      </div>
      <div className="flex flex-col leading-none">
        <span className="text-base font-bold tracking-tight text-[var(--text-primary)]">
          Sankalp
        </span>
        <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--text-secondary)]">
          JEE Focus
        </span>
      </div>
    </Link>
  );
}

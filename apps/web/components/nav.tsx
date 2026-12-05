"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Coalition" },
  { href: "/treasury", label: "Treasury" },
  { href: "/evidence", label: "Evidence" },
] as const;

export function Nav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-engrave bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-6 sm:gap-8">
          <Link
            href="/"
            className="rounded-[4px] font-serif text-[20px] font-semibold tracking-tight text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            PACT
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-5 sm:gap-6">
            {NAV_ITEMS.map(({ href, label }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center border-b-2 text-[14px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                    active
                      ? "border-ink text-ink"
                      : "border-transparent text-ink-muted hover:text-ink",
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-4 text-[14px] md:flex">
          <div className="flex items-center gap-1.5">
            <span className="text-ink-muted">Ledger</span>
            <span className="font-medium text-ink">Hedera testnet</span>
          </div>
          <span className="h-3.5 w-px bg-engrave/70" aria-hidden="true" />
          <div className="flex items-center gap-1.5">
            <span className="text-ink-muted">Directory</span>
            <span className="font-medium text-ink">Sepolia ENS</span>
          </div>
        </div>
      </div>
    </header>
  );
}

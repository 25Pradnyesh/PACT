"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, FileCheck2, Landmark, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Coalition Live", icon: Activity },
  { href: "/treasury", label: "Agent Treasury", icon: Landmark },
  { href: "/evidence", label: "Sponsor Evidence", icon: FileCheck2 },
] as const;

export function Nav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <ShieldCheck className="size-4" aria-hidden="true" />
          </span>
          <div className="flex flex-col">
            <span className="text-sm font-semibold tracking-tight text-foreground">
              PACT
            </span>
            <span className="hidden text-[11px] text-muted-foreground sm:block">
              Buy together. Spend less. Guarantee execution.
            </span>
          </div>
        </Link>

        <nav aria-label="Primary" className="flex flex-wrap items-center gap-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm",
                  active
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                )}
              >
                <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] text-muted-foreground md:inline-flex">
          <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
          <span>Hedera Testnet (296) · Sepolia ENS</span>
        </div>
      </div>
    </header>
  );
}

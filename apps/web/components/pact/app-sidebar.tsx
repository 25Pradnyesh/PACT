"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Activity, Calculator, Home, Settings, ShieldCheck, ShoppingCart, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import { PUBLIC_AGENTS } from "@/lib/public-env";
import { cn } from "@/lib/utils";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/join", label: "Join a group buy", icon: ShoppingCart },
  { href: "/market", label: "The market", icon: Home },
  { href: "/coalition", label: "Coalitions", icon: UsersRound },
  { href: "/agents", label: "Agents", icon: UserRound },
  { href: "/underwriting", label: "Underwriting", icon: ShieldCheck },
  { href: "/simulator", label: "Simulator", icon: Calculator },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/onboarding", label: "Operator setup", icon: Settings },
];

const short = (evm?: string) => (evm ? `${evm.slice(0, 6)}…${evm.slice(-4)}` : "Hedera testnet");

/** Cobalt rail on desktop, a wrapped top bar on small screens. */
/** Run-specific pages keep the selected coalition, so moving between them never swaps the run. */
const KEEPS_ID = new Set(["/coalition", "/underwriting", "/activity", "/agents"]);

function NavLinks({ id }: { id: string | null }) {
  const pathname = usePathname();
  return (
    <nav aria-label="App" className="flex flex-wrap gap-1 lg:mt-10 lg:flex-col lg:gap-1.5">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={id && KEEPS_ID.has(href) ? `${href}?id=${id}` : href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-10 items-center gap-3 rounded-lg px-3 text-[14px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white",
              active ? "bg-brand text-white shadow-sm" : "text-white/85 hover:bg-white/10 hover:text-white",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function NavWithId() {
  return <NavLinks id={useSearchParams().get("id")} />;
}

export function AppSidebar() {
  const treasury = PUBLIC_AGENTS.treasury;

  return (
    <aside className="pact-cobalt-textured text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[220px] lg:shrink-0 lg:flex-col">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 lg:block lg:px-6 lg:pt-8 lg:pb-0">
        <Link
          href="/"
          className="font-wordmark text-[34px] leading-none text-white outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-cobalt"
        >
          PACT
        </Link>

        <Suspense fallback={<NavLinks id={null} />}>
          <NavWithId />
        </Suspense>
      </div>

      <div className="mt-auto hidden px-6 pb-8 lg:block">
        <div className="mb-6 h-px bg-white/25" />
        <div
          className="flex flex-col gap-0.5 rounded-lg border border-white/30 px-3 py-2 font-mono text-[12px] text-white/90"
          title="Public treasury account on Hedera testnet"
        >
          <span className="text-white/70">Treasury · Hedera testnet</span>
          {short(treasury?.evm)}
        </div>
      </div>
    </aside>
  );
}

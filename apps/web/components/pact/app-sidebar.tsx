"use client";

import { Suspense, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Activity, Calculator, Home, PanelLeftClose, PanelLeftOpen, Settings, ShieldCheck, ShoppingCart, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import { PUBLIC_AGENTS } from "@/lib/public-env";
import { cn } from "@/lib/utils";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/market", label: "The market", icon: Home },
  { href: "/coalition", label: "Coalitions", icon: UsersRound },
  { href: "/agents", label: "Agents", icon: UserRound },
  { href: "/underwriting", label: "Underwriting", icon: ShieldCheck },
  { href: "/simulator", label: "Simulator", icon: Calculator },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/onboarding", label: "Operator setup", icon: Settings },
];

const short = (evm?: string) => (evm ? `${evm.slice(0, 6)}…${evm.slice(-4)}` : "Hedera testnet");

/** Cobalt rail on desktop; on small screens one row that scrolls sideways. */
/** Run-specific pages keep the selected coalition, so moving between them never swaps the run. */
const KEEPS_ID = new Set(["/coalition", "/underwriting", "/activity", "/agents"]);

/** Desktop rail can collapse to icons; the choice is remembered in this browser. */
const COLLAPSE_KEY = "pact.sidebar.collapsed";
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};
const readCollapsed = () => localStorage.getItem(COLLAPSE_KEY) === "1";
function setCollapsed(v: boolean) {
  localStorage.setItem(COLLAPSE_KEY, v ? "1" : "0");
  listeners.forEach((f) => f());
}

function NavLinks({ id, collapsed = false }: { id: string | null; collapsed?: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="App" className="-mx-5 flex w-[calc(100%+2.5rem)] gap-1 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:mt-3 lg:w-auto lg:flex-col lg:gap-1.5 lg:overflow-visible lg:px-0 lg:pb-0">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={id && KEEPS_ID.has(href) ? `${href}?id=${id}` : href}
            aria-current={active ? "page" : undefined}
            title={collapsed ? label : undefined}
            ref={active ? (el) => el?.scrollIntoView({ block: "nearest", inline: "center" }) : undefined}
            className={cn(
              "flex min-h-10 shrink-0 items-center gap-3 whitespace-nowrap rounded-lg px-3 text-[14px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-inset",
              collapsed && "lg:justify-center lg:px-0",
              active ? "bg-white/15 font-semibold text-white ring-1 ring-inset ring-white/35" : "text-white/85 hover:bg-white/10 hover:text-white",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span className={collapsed ? "lg:sr-only" : undefined}>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** The one main action, kept out of the nav list so it is never scrolled away or mistaken for a page link. */
function JoinCta({ collapsed = false }: { collapsed?: boolean }) {
  const onJoin = usePathname() === "/join";
  return (
    <Link
      href="/join"
      aria-current={onJoin ? "page" : undefined}
      title={collapsed ? "Join a group buy" : undefined}
      className={cn(
        "ml-auto flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-[15px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-cobalt lg:mt-7 lg:ml-0 lg:w-full",
        onJoin ? "bg-white text-cobalt" : "bg-brand text-white shadow-sm hover:bg-brand-ink",
      )}
    >
      <ShoppingCart className="size-4 shrink-0" aria-hidden="true" />
      <span className={collapsed ? "lg:sr-only" : undefined}>Join a group buy</span>
    </Link>
  );
}

function NavWithId({ collapsed }: { collapsed: boolean }) {
  return <NavLinks id={useSearchParams().get("id")} collapsed={collapsed} />;
}

export function AppSidebar() {
  const treasury = PUBLIC_AGENTS.treasury;
  const collapsed = useSyncExternalStore(subscribe, readCollapsed, () => false);
  const Toggle = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <aside className={cn("pact-cobalt-textured text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:shrink-0 lg:flex-col", collapsed ? "lg:w-[76px]" : "lg:w-[220px]")} data-collapsed={collapsed || undefined}>
      <div className={cn("flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 lg:block lg:pt-8 lg:pb-0", collapsed ? "lg:px-3" : "lg:px-6")}>
        <div className={cn("flex items-center justify-between gap-2", collapsed && "lg:flex-col lg:gap-4")}>
          <Link
            href="/"
            aria-label="PACT home"
            className="font-wordmark text-[34px] leading-none text-white outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-cobalt"
          >
            {collapsed ? <span className="hidden lg:inline">P</span> : null}
            <span className={collapsed ? "lg:hidden" : undefined}>PACT</span>
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden size-9 items-center justify-center rounded-lg text-white/85 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white lg:flex"
          >
            <Toggle className="size-5" aria-hidden="true" />
          </button>
        </div>

        <JoinCta collapsed={collapsed} />

        <Suspense fallback={<NavLinks id={null} collapsed={collapsed} />}>
          <NavWithId collapsed={collapsed} />
        </Suspense>
      </div>

      <div className={cn("mt-auto hidden px-6 pb-8", !collapsed && "lg:block")}>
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

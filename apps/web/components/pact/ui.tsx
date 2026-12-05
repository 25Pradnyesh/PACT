import Image from "next/image";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ArrowRight, Hexagon, ShieldCheck, Sparkle, Square, type LucideIcon } from "lucide-react";
import type { Role } from "@pact/core";
import { cn } from "@/lib/utils";

/** Cream card with a hairline border: the one surface every app page is built from. */
export function Panel({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("min-w-0 rounded-xl border border-engrave bg-surface p-5", className)} {...props} />;
}

export function PanelTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="font-heading text-[20px] leading-tight text-ink">{children}</h2>
      {action}
    </div>
  );
}

const TONE = {
  green: "bg-note-soft text-note",
  amber: "bg-amber-soft text-amber-ink",
  orange: "bg-[#FBE3D6] text-brand-ink",
  grey: "bg-secondary text-ink-muted",
  red: "bg-seal/10 text-seal",
} as const;
export type PillTone = keyof typeof TONE;

export function Pill({ tone = "grey", children, className }: { tone?: PillTone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-[12px] font-medium whitespace-nowrap", TONE[tone], className)}>
      {children}
    </span>
  );
}

const ROLE_ICON: Record<Role, LucideIcon> = {
  buyer: Hexagon,
  supplier: Square,
  underwriter: ShieldCheck,
  treasury: Sparkle,
  orchestrator: Sparkle,
};

/** Round forest-green badge with a role glyph, as on the agent cards. */
const AVATAR_SVG = ["agent-alpha", "agent-beta", "agent-gamma"] as const;

/** Supplied SVG avatars: buyers cycle alpha/beta/gamma by index, underwriter has its shield. */
export function AgentAvatar({ role, index = 0, className }: { role: Role; index?: number; className?: string }) {
  const svg = role === "buyer" ? AVATAR_SVG[index % 3] : role === "underwriter" ? "agent-underwriter" : null;
  if (svg) {
    return <Image src={`/pact/icons/${svg}.svg`} width={40} height={40} alt="" unoptimized className={cn("size-10 shrink-0", className)} />;
  }
  const Icon = ROLE_ICON[role];
  return (
    <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[#103a20] text-[#e4efb3]", className)}>
      <Icon className="size-4.5" aria-hidden="true" />
    </span>
  );
}

/** Label on the left, value on the right, hairline between rows. */
export function Row({ label, value, strong, className }: { label: ReactNode; value: ReactNode; strong?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 border-b border-engrave/70 py-2 text-[14px] last:border-b-0", className)}>
      <dt className={strong ? "font-semibold text-ink" : "text-ink-muted"}>{label}</dt>
      <dd className={cn("text-right tabular-nums", strong ? "font-semibold text-ink" : "text-ink")}>{value}</dd>
    </div>
  );
}

const BTN = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-[14px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper";

export function ActionLink({ href, children, className, external }: { href: string; children: ReactNode; className?: string; external?: boolean }) {
  const cls = cn(BTN, "bg-brand text-white shadow-[0_1px_0_#8f2a14] hover:bg-brand-ink", className);
  const inner = (
    <>
      {children}
      <ArrowRight className="size-4" aria-hidden="true" />
    </>
  );
  return external ? (
    <a href={href} className={cls}>
      {inner}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  );
}

export function GhostLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn(BTN, "border border-ink/70 bg-surface text-ink hover:bg-secondary", className)}>
      {children}
    </Link>
  );
}

/** Small orange "View all" style text link. */
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 rounded text-[13px] font-medium text-brand-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ink">
      {children}
      <ArrowRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
}

/** Underlined tab strip; tabs are links so the filter lives in the URL. */
export function Tabs({ items, current }: { items: { key: string; label: string; href: string }[]; current: string }) {
  return (
    <nav aria-label="Filter" className="mb-5 flex flex-wrap gap-6 border-b border-engrave">
      {items.map((t) => {
        const active = t.key === current;
        return (
          <Link
            key={t.key}
            href={t.href}
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-1 pb-2 text-[14px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ink",
              active ? "border-brand text-brand-ink" : "border-transparent text-ink hover:text-brand-ink",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

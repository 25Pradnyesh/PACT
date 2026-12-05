"use client";

import { useState, type ReactNode } from "react";
import type {
  AgentIdentity,
  Coalition,
  LoadState,
  SupplierQuote,
} from "@pact/core";
import { AgentCards } from "@/components/coalition/agent-cards";
import { HcsFeed, type HcsFeedEntry } from "@/components/coalition/hcs-feed";
import { PactCertificate } from "@/components/coalition/pact-certificate";
import { SavingsBreakdown } from "@/components/coalition/savings-breakdown";
import { StateTimeline } from "@/components/coalition/state-timeline";
import { StateGate } from "@/components/state-gate";
import { cn } from "@/lib/utils";

export type DemoViewMode =
  | "settled"
  | "loading"
  | "waiting-chain"
  | "error"
  | "breach"
  | "expired";

export interface CoalitionLiveViewProps {
  agents: AgentIdentity[];
  coalition: Coalition;
  breachedCoalition?: Coalition;
  expiredCoalition?: Coalition;
  quotes: SupplierQuote[];
  minSavingsUsdc: bigint;
  feed: HcsFeedEntry[];
  state?: DemoViewMode;
  loadState?: LoadState;
  /** false on live data: the demo-state buttons only switch between mock fixtures */
  showDemoControls?: boolean;
  /** shown under the page header, e.g. the live / demo data banner */
  banner?: ReactNode;
}

const MODE_LABELS: { mode: DemoViewMode; label: string }[] = [
  { mode: "settled", label: "Settled" },
  { mode: "loading", label: "Loading" },
  { mode: "waiting-chain", label: "Waiting" },
  { mode: "breach", label: "Breached" },
  { mode: "expired", label: "Expired" },
  { mode: "error", label: "Error" },
];

export function CoalitionLiveView({
  agents,
  coalition,
  breachedCoalition,
  expiredCoalition,
  quotes,
  minSavingsUsdc,
  feed,
  state = "settled",
  loadState,
  showDemoControls = true,
  banner,
}: CoalitionLiveViewProps) {
  const [mode, setMode] = useState<DemoViewMode>(state);

  const activeLoadState: LoadState =
    loadState && mode === state
      ? loadState
      : mode === "loading"
        ? { status: "loading" }
        : mode === "waiting-chain"
          ? {
              status: "waiting-chain",
              txId: "0.0.5104205@1796428870.0001",
            }
          : mode === "error"
            ? {
                status: "error",
                message:
                  "Hedera Mirror Node 503: upstream testnet.mirrornode.hedera.com timed out.",
              }
            : { status: "ready" };

  const activeCoalition =
    mode === "breach" && breachedCoalition
      ? breachedCoalition
      : mode === "expired" && expiredCoalition
        ? expiredCoalition
        : coalition;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-[1.2] tracking-tight text-ink">
            Coalition live
          </h1>
          <p className="mt-1 text-[14px] text-ink-muted">
            Three buyer agents pool HBAR in escrow, an underwriter guarantees delivery, every step is logged on Hedera
          </p>
        </div>

        {/* Dev state switcher styled as a segmented control */}
        {showDemoControls && (
        <div
          role="group"
          aria-label="Preview UI state"
          className="inline-flex flex-wrap items-center self-start rounded-lg border sm:shrink-0 sm:flex-nowrap border-engrave bg-surface p-0.5"
        >
          {MODE_LABELS.map((item) => {
            const active = mode === item.mode;
            return (
              <button
                key={item.mode}
                type="button"
                onClick={() => setMode(item.mode)}
                aria-pressed={active}
                className={cn(
                  "min-h-11 rounded-md px-3 text-[14px] sm:min-h-8 font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ink",
                  active
                    ? "bg-ink text-paper"
                    : "text-ink-muted hover:text-ink",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        )}
      </div>

      {banner}

      <StateGate loadState={activeLoadState} coalitionState={activeCoalition.state}>
        <PactCertificate coalition={activeCoalition} agents={agents} />

        <StateTimeline
          state={activeCoalition.state}
          coalitionId={activeCoalition.id}
          skuId={activeCoalition.skuId}
        />

        <div className="grid items-start gap-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <SavingsBreakdown
              quotes={quotes}
              members={activeCoalition.members}
              economics={activeCoalition.economics}
              minSavingsUsdc={minSavingsUsdc}
            />
          </div>
          <div className="min-w-0 lg:col-span-4">
            <AgentCards agents={agents} members={activeCoalition.members} />
          </div>
        </div>

        <HcsFeed items={feed} />
      </StateGate>
    </div>
  );
}

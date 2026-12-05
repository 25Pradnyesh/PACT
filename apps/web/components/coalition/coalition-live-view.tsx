"use client";

import { useState } from "react";
import type {
  AgentIdentity,
  Coalition,
  LoadState,
  SupplierQuote,
} from "@pact/core";
import { AgentCards } from "@/components/coalition/agent-cards";
import { HcsFeed, type HcsFeedEntry } from "@/components/coalition/hcs-feed";
import { SavingsBreakdown } from "@/components/coalition/savings-breakdown";
import { StateTimeline } from "@/components/coalition/state-timeline";
import { StateGate } from "@/components/state-gate";
import { Button } from "@/components/ui/button";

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
}

const MODE_LABELS: { mode: DemoViewMode; label: string }[] = [
  { mode: "settled", label: "Settled" },
  { mode: "loading", label: "Loading" },
  { mode: "waiting-chain", label: "Waiting Chain" },
  { mode: "breach", label: "Breached" },
  { mode: "expired", label: "Expired" },
  { mode: "error", label: "RPC Error" },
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
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Coalition Live
          </h1>
          <p className="text-sm text-muted-foreground">
            Deterministic group purchasing with on-chain escrow and HCS audit trail.
          </p>
        </div>

        {/* Dev-only state switcher for inspecting all required UI states */}
        <div
          role="group"
          aria-label="Preview UI state"
          className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-card p-1"
        >
          <span className="px-2 text-[11px] font-medium text-muted-foreground">
            State:
          </span>
          {MODE_LABELS.map((item) => (
            <Button
              key={item.mode}
              type="button"
              size="xs"
              variant={mode === item.mode ? "default" : "ghost"}
              onClick={() => setMode(item.mode)}
              aria-pressed={mode === item.mode}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>

      <StateGate loadState={activeLoadState} coalitionState={activeCoalition.state}>
        <StateTimeline
          state={activeCoalition.state}
          coalitionId={activeCoalition.id}
          skuId={activeCoalition.skuId}
        />

        <AgentCards agents={agents} members={activeCoalition.members} />

        <SavingsBreakdown
          quotes={quotes}
          members={activeCoalition.members}
          economics={activeCoalition.economics}
          minSavingsUsdc={minSavingsUsdc}
        />

        <HcsFeed items={feed} />
      </StateGate>
    </div>
  );
}

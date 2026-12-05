"use client";

import { useState, type ReactNode } from "react";
import type { EvidenceItem, LoadState } from "@pact/core";
import { EvidenceList } from "@/components/evidence/evidence-list";
import { StateGate } from "@/components/state-gate";
import { cn } from "@/lib/utils";

export type EvidenceDemoMode = "ready" | "loading" | "waiting-chain" | "error";

export interface EvidenceViewProps {
  items: EvidenceItem[];
  state?: EvidenceDemoMode;
  loadState?: LoadState;
  /** false on live data: the demo-state buttons only switch between mock fixtures */
  showDemoControls?: boolean;
  /** shown under the page header, e.g. the live / demo data banner */
  banner?: ReactNode;
}

const MODE_LABELS: { mode: EvidenceDemoMode; label: string }[] = [
  { mode: "ready", label: "Verified" },
  { mode: "loading", label: "Loading" },
  { mode: "waiting-chain", label: "Waiting" },
  { mode: "error", label: "Error" },
];

export function EvidenceView({
  items,
  state = "ready",
  loadState,
  showDemoControls = true,
  banner,
}: EvidenceViewProps) {
  const [mode, setMode] = useState<EvidenceDemoMode>(state);

  const activeLoadState: LoadState =
    loadState && mode === state
      ? loadState
      : mode === "loading"
        ? { status: "loading" }
        : mode === "waiting-chain"
          ? {
              status: "waiting-chain",
              txId: "0.0.5104999 (seq 111 pending)",
            }
          : mode === "error"
            ? {
                status: "error",
                message: "Sepolia ENS RPC timeout while verifying text records.",
              }
            : { status: "ready" };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-[1.2] tracking-tight text-ink">
            Sponsor evidence
          </h1>
          <p className="mt-1 text-[14px] text-ink-muted">
            Links to the real Hedera testnet, SaucerSwap and Sepolia ENS records
          </p>
        </div>

        {showDemoControls && (
        <div
          role="group"
          aria-label="Preview evidence state"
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

      <StateGate loadState={activeLoadState}>
        <EvidenceList items={items} />
      </StateGate>
    </div>
  );
}

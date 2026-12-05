"use client";

import { useState } from "react";
import type { EvidenceItem, LoadState } from "@pact/core";
import { EvidenceList } from "@/components/evidence/evidence-list";
import { StateGate } from "@/components/state-gate";
import { Button } from "@/components/ui/button";

export type EvidenceDemoMode = "ready" | "loading" | "waiting-chain" | "error";

export interface EvidenceViewProps {
  items: EvidenceItem[];
  state?: EvidenceDemoMode;
  loadState?: LoadState;
}

const MODE_LABELS: { mode: EvidenceDemoMode; label: string }[] = [
  { mode: "ready", label: "Verified" },
  { mode: "loading", label: "Loading" },
  { mode: "waiting-chain", label: "Waiting Chain" },
  { mode: "error", label: "RPC Error" },
];

export function EvidenceView({
  items,
  state = "ready",
  loadState,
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
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Sponsor Evidence
          </h1>
          <p className="text-sm text-muted-foreground">
            Verifiable Hedera Testnet, SaucerSwap, HCS, and Sepolia ENS artifacts.
          </p>
        </div>

        <div
          role="group"
          aria-label="Preview evidence state"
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

      <StateGate loadState={activeLoadState}>
        <EvidenceList items={items} />
      </StateGate>
    </div>
  );
}

"use client";

import { useState } from "react";
import type { GuardrailResult, LedgerEntry, LoadState, SwapQuote } from "@pact/core";
import { GuardrailRejectedBanner, StateGate } from "@/components/state-gate";
import { LedgerTable } from "@/components/treasury/ledger-table";
import { SwapDecisionCard } from "@/components/treasury/swap-decision-card";
import { TreasuryBalances } from "@/components/treasury/treasury-balances";
import { Button } from "@/components/ui/button";

export type TreasuryDemoMode =
  | "pass"
  | "rejected"
  | "loading"
  | "waiting-chain"
  | "error";

export interface TreasuryViewProps {
  hbarTinybar: bigint;
  usdcMicro: bigint;
  reserveFloorTinybar: bigint;
  quote: SwapQuote;
  guardrailsPass: GuardrailResult;
  guardrailsReject?: GuardrailResult;
  ledger: LedgerEntry[];
  state?: TreasuryDemoMode;
  loadState?: LoadState;
}

const MODE_LABELS: { mode: TreasuryDemoMode; label: string }[] = [
  { mode: "pass", label: "Guardrails Pass" },
  { mode: "rejected", label: "Guardrail Reject" },
  { mode: "loading", label: "Loading" },
  { mode: "waiting-chain", label: "Waiting Chain" },
  { mode: "error", label: "RPC Error" },
];

export function TreasuryView({
  hbarTinybar,
  usdcMicro,
  reserveFloorTinybar,
  quote,
  guardrailsPass,
  guardrailsReject,
  ledger,
  state = "pass",
  loadState,
}: TreasuryViewProps) {
  const [mode, setMode] = useState<TreasuryDemoMode>(state);

  const activeLoadState: LoadState =
    loadState && mode === state
      ? loadState
      : mode === "loading"
        ? { status: "loading" }
        : mode === "waiting-chain"
          ? {
              status: "waiting-chain",
              txId: "0x8b4e2f19a3c70d5e6b1a9f4c8d2e7a3b5c9d1e4f",
            }
          : mode === "error"
            ? {
                status: "error",
                message: "Hashio RPC error: failed to fetch SaucerSwap quoter.",
              }
            : { status: "ready" };

  const activeGuardrails =
    mode === "rejected" && guardrailsReject ? guardrailsReject : guardrailsPass;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Agent Treasury
          </h1>
          <p className="text-sm text-muted-foreground">
            SaucerSwap HBAR → USDC execution governed by five deterministic guardrails.
          </p>
        </div>

        <div
          role="group"
          aria-label="Preview treasury state"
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
        {!activeGuardrails.ok && (
          <GuardrailRejectedBanner failures={activeGuardrails.failures} />
        )}

        <TreasuryBalances
          hbarTinybar={hbarTinybar}
          usdcMicro={usdcMicro}
          reserveFloorTinybar={reserveFloorTinybar}
        />

        <SwapDecisionCard quote={quote} guardrails={activeGuardrails} />

        <LedgerTable entries={ledger} />
      </StateGate>
    </div>
  );
}

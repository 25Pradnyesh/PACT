"use client";

import { useState, type ReactNode } from "react";
import type { GuardrailResult, LedgerEntry, LoadState, SwapQuote } from "@pact/core";
import { GuardrailRejectedBanner, StateGate } from "@/components/state-gate";
import { LedgerTable } from "@/components/treasury/ledger-table";
import { SwapDecisionCard } from "@/components/treasury/swap-decision-card";
import { TreasuryBalances } from "@/components/treasury/treasury-balances";
import { cn } from "@/lib/utils";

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
  /** false on live data: the demo-state buttons only switch between mock fixtures */
  showDemoControls?: boolean;
  /** shown under the page header, e.g. the live / demo data banner */
  banner?: ReactNode;
}

const MODE_LABELS: { mode: TreasuryDemoMode; label: string }[] = [
  { mode: "pass", label: "Passed" },
  { mode: "rejected", label: "Rejected" },
  { mode: "loading", label: "Loading" },
  { mode: "waiting-chain", label: "Waiting" },
  { mode: "error", label: "Error" },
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
  showDemoControls = true,
  banner,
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
          <h1 className="text-[28px] font-semibold leading-[1.2] tracking-tight text-ink">
            Agent treasury
          </h1>
          <p className="mt-1 text-[14px] text-ink-muted">
            The treasury agent swaps HBAR for USDC on SaucerSwap only when all five guardrails pass
          </p>
        </div>

        {showDemoControls && (
        <div
          role="group"
          aria-label="Preview treasury state"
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
        {!activeGuardrails.ok && (
          <GuardrailRejectedBanner failures={activeGuardrails.failures} />
        )}

        <div className="grid items-start gap-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <SwapDecisionCard quote={quote} guardrails={activeGuardrails} />
          </div>
          <div className="min-w-0 lg:col-span-4">
            <TreasuryBalances
              hbarTinybar={hbarTinybar}
              usdcMicro={usdcMicro}
              reserveFloorTinybar={reserveFloorTinybar}
            />
          </div>
        </div>

        <LedgerTable entries={ledger} />
      </StateGate>
    </div>
  );
}

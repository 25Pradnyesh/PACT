"use client";

import type { AgentIdentity, Coalition, CoalitionProjection, EvidenceItem, GuardrailResult, LedgerEntry, SupplierQuote, SwapQuote } from "@pact/core";
import { minSavingsOf, RESERVE_FLOOR_TINYBAR, toAgents, toCoalition, toFeed, toQuotes, toSwapDecision, type HcsFeedEntry, type LiveStatus } from "@/lib/live";
import { summarizeProjection, type CoalitionSummary } from "@/lib/pact-data";
import { PUBLIC_AGENTS } from "@/lib/public-env";
import { useLiveCoalition, useTreasuryBalances, type TreasuryBalances } from "@/lib/use-live-coalition";

export interface PactRecord {
  status: Extract<LiveStatus, { kind: "live" }>;
  ready: true;
  live: true;
  projection: CoalitionProjection;
  coalition: Coalition;
  coalitions: CoalitionSummary[];
  agents: AgentIdentity[];
  quotes: SupplierQuote[];
  minSavingsUsdc: bigint;
  feed: HcsFeedEntry[];
  decision: { quote: SwapQuote; guardrails: GuardrailResult } | null;
  evidence: EvidenceItem[];
  ledger: LedgerEntry[];
  /** Current account balances, read now: never the balance a past decision saw. */
  treasury: TreasuryBalances;
  reserveFloorTinybar: bigint;
}

/** No record to show: loading, unavailable, empty topic or an unknown id. Carries no money or evidence. */
export interface PactPending {
  status: Exclude<LiveStatus, { kind: "live" }>;
  ready: false;
  live: false;
  coalitions: CoalitionSummary[];
}

export type PactData = PactRecord | PactPending;

/** Everything the app pages show, from the HCS topic. There is no fixture fallback. */
export function usePactData(): PactData {
  const { status, coalition, all } = useLiveCoalition();
  const treasury = useTreasuryBalances();
  const coalitions = all.map(summarizeProjection);
  if (status.kind !== "live" || !coalition) return { status: status.kind === "live" ? { kind: "empty", topicId: status.topicId } : status, ready: false, live: false, coalitions };
  return {
    status,
    ready: true,
    live: true,
    projection: coalition,
    coalition: toCoalition(coalition, PUBLIC_AGENTS),
    coalitions,
    agents: toAgents(coalition, PUBLIC_AGENTS),
    quotes: toQuotes(coalition),
    minSavingsUsdc: minSavingsOf(coalition),
    feed: toFeed(coalition),
    decision: toSwapDecision(coalition),
    evidence: coalition.evidence,
    ledger: coalition.ledger,
    treasury,
    reserveFloorTinybar: RESERVE_FLOOR_TINYBAR,
  };
}

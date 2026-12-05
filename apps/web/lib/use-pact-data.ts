"use client";

import type { AgentIdentity, Coalition, EvidenceItem, GuardrailResult, LedgerEntry, SupplierQuote, SwapQuote } from "@pact/core";
import type { HcsFeedEntry } from "@/components/coalition/hcs-feed";
import { minSavingsOf, RESERVE_FLOOR_TINYBAR, toAgents, toCoalition, toFeed, toQuotes, toSwapDecision, type LiveStatus } from "@/lib/live";
import { summarize, summarizeProjection, type CoalitionSummary } from "@/lib/pact-data";
import { PUBLIC_AGENTS } from "@/lib/public-env";
import { useLiveCoalition, useTreasuryBalances } from "@/lib/use-live-coalition";
import * as M from "@/mock";

export interface PactData {
  status: LiveStatus;
  live: boolean;
  coalition: Coalition;
  coalitions: CoalitionSummary[];
  agents: AgentIdentity[];
  quotes: SupplierQuote[];
  minSavingsUsdc: bigint;
  feed: HcsFeedEntry[];
  decision: { quote: SwapQuote; guardrails: GuardrailResult } | null;
  evidence: EvidenceItem[];
  ledger: LedgerEntry[];
  treasury: { hbarTinybar: bigint; usdcMicro: bigint; reserveFloorTinybar: bigint };
}

const DEMO = {
  coalition: M.MOCK_COALITION_SETTLED,
  coalitions: [summarize(M.MOCK_COALITION_SETTLED)],
  agents: M.MOCK_AGENTS,
  quotes: M.MOCK_QUOTES,
  minSavingsUsdc: M.MOCK_MIN_SAVINGS_USDC,
  feed: M.MOCK_HCS_FEED,
  decision: { quote: M.MOCK_SWAP_QUOTE, guardrails: M.MOCK_GUARDRAILS_PASS },
  evidence: M.MOCK_EVIDENCE,
  ledger: M.MOCK_LEDGER,
  treasury: M.MOCK_TREASURY_BALANCES,
};

/** Everything the app pages show: the live HCS run when there is one, else the demo fixtures. */
export function usePactData(): PactData {
  const { status, coalition, all } = useLiveCoalition();
  const balances = useTreasuryBalances();
  if (!coalition) return { status, live: false, ...DEMO };
  return {
    status,
    live: true,
    coalition: toCoalition(coalition, PUBLIC_AGENTS),
    coalitions: all.map(summarizeProjection),
    agents: toAgents(coalition, PUBLIC_AGENTS),
    quotes: toQuotes(coalition),
    minSavingsUsdc: minSavingsOf(coalition),
    feed: toFeed(coalition),
    decision: toSwapDecision(coalition),
    evidence: coalition.evidence,
    ledger: coalition.ledger,
    treasury: { hbarTinybar: balances?.hbarTinybar ?? 0n, usdcMicro: balances?.usdcMicro ?? 0n, reserveFloorTinybar: RESERVE_FLOOR_TINYBAR },
  };
}

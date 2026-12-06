import { CoalitionState, type CoalitionProjection } from "@pact/core";
import type { PillTone } from "../components/pact/ui";

/** Short, readable handle for a 32-byte coalition id: "C-7A9C". */
export const shortId = (id: string) => `C-${id.slice(2, 6).toUpperCase()}`;

export const STATE_LABEL: Record<CoalitionState, { label: string; tone: PillTone }> = {
  [CoalitionState.None]: { label: "Not started", tone: "grey" },
  [CoalitionState.Proposed]: { label: "Forming", tone: "green" },
  [CoalitionState.Ready]: { label: "Funded", tone: "green" },
  [CoalitionState.Executing]: { label: "Executing", tone: "grey" },
  [CoalitionState.Delivered]: { label: "Delivered", tone: "amber" },
  [CoalitionState.Settled]: { label: "Settled", tone: "green" },
  [CoalitionState.Breached]: { label: "Breached", tone: "red" },
  [CoalitionState.Expired]: { label: "Expired", tone: "grey" },
};

/** Savings are only realized once a coalition settles; before that, or if it fails, they are a projection. */
export function savingsLabel(state: CoalitionState): { label: string; realized: boolean } {
  if (state === CoalitionState.Settled) return { label: "Net savings", realized: true };
  if (state === CoalitionState.Breached || state === CoalitionState.Expired) return { label: "Projected savings, not realized", realized: false };
  return { label: "Projected savings", realized: false };
}

export const STEPS = [
  { title: "Formation", note: "Buyers join" },
  { title: "Quote", note: "Group price" },
  { title: "Bond", note: "Stake collateral" },
  { title: "Execution", note: "Purchase & deliver" },
  { title: "Settlement", note: "Distribute & close" },
] as const;

/** Index of the step in progress; STEPS.length once the coalition has closed. */
export function currentStep(state: CoalitionState): number {
  switch (state) {
    case CoalitionState.None:
      return 0;
    case CoalitionState.Proposed:
      return 1;
    case CoalitionState.Ready:
    case CoalitionState.Executing:
      return 3;
    case CoalitionState.Delivered:
      return 4;
    default:
      return STEPS.length;
  }
}

export interface CoalitionSummary {
  id: string;
  state: CoalitionState;
  skuId: string;
  buyers: number;
  netSavingsUsdc: bigint | null;
  allInUsdc: bigint | null;
  /** Total lots across INTENT events (1 lot = 1,000 credits). */
  lots: number;
  startedAt: number;
  /** Collateral slashed, from the BREACH event; null when not recorded. */
  slashedTinybar: bigint | null;
  /** Deposits refunded, from the EXPIRED event; null when not recorded. */
  refundedTinybar: bigint | null;
}

export type OutcomeFilter = "all" | "settled" | "breached" | "expired";
export const OUTCOME_FILTERS: OutcomeFilter[] = ["all", "settled", "breached", "expired"];
const FILTER_STATE: Record<Exclude<OutcomeFilter, "all">, CoalitionState> = { settled: CoalitionState.Settled, breached: CoalitionState.Breached, expired: CoalitionState.Expired };

/** Unknown or missing ?outcome= falls back to "all". */
export const parseOutcome = (v: string | null): OutcomeFilter => (OUTCOME_FILTERS.includes(v as OutcomeFilter) ? (v as OutcomeFilter) : "all");

/** Newest first by recorded start time, optionally limited to one outcome. */
export function filterRuns(list: CoalitionSummary[], outcome: OutcomeFilter): CoalitionSummary[] {
  return list.filter((c) => outcome === "all" || c.state === FILTER_STATE[outcome]).sort((a, b) => b.startedAt - a.startedAt);
}

/** Newest run in the given state (by startedAt), not simply the newest run overall. */
export const latestInState = (list: CoalitionSummary[], state: CoalitionState): CoalitionSummary | null =>
  list.filter((c) => c.state === state).sort((a, b) => b.startedAt - a.startedAt)[0] ?? null;

/** Net savings buyers actually got: settled coalitions only (breach and expiry deliver nothing to save on). */
export function realizedSavings(list: CoalitionSummary[]): { totalUsdc: bigint; settled: number } {
  const settled = list.filter((c) => c.state === CoalitionState.Settled);
  return { totalUsdc: settled.reduce((s, c) => s + (c.netSavingsUsdc ?? 0n), 0n), settled: settled.length };
}

export function summarizeProjection(p: CoalitionProjection): CoalitionSummary {
  const intents = p.events.flatMap((e) => (e.message.type === "INTENT" ? [e.message] : []));
  const breach = p.events.find((e) => e.message.type === "BREACH")?.message;
  const expired = p.events.find((e) => e.message.type === "EXPIRED")?.message;
  return {
    id: p.coalitionId,
    state: p.state,
    skuId: intents[0]?.data.skuId ?? "unknown",
    buyers: intents.length,
    netSavingsUsdc: p.economics?.netSavingsUsdc ?? null,
    allInUsdc: p.economics?.coalitionCostUsdc ?? null,
    lots: intents.reduce((s, m) => s + m.data.lots, 0),
    startedAt: p.startedAt,
    slashedTinybar: breach?.type === "BREACH" ? breach.data.slashedTinybar : null,
    refundedTinybar: expired?.type === "EXPIRED" ? expired.data.refundedTinybar : null,
  };
}

import { CoalitionState, type Coalition, type CoalitionProjection } from "@pact/core";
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
}

/** Net savings buyers actually got: settled coalitions only (breach and expiry deliver nothing to save on). */
export function realizedSavings(list: CoalitionSummary[]): { totalUsdc: bigint; settled: number } {
  const settled = list.filter((c) => c.state === CoalitionState.Settled);
  return { totalUsdc: settled.reduce((s, c) => s + (c.netSavingsUsdc ?? 0n), 0n), settled: settled.length };
}

export function summarize(c: Coalition): CoalitionSummary {
  return { id: c.id, state: c.state, skuId: c.skuId, buyers: c.members.length, netSavingsUsdc: c.economics?.netSavingsUsdc ?? null };
}

export function summarizeProjection(p: CoalitionProjection): CoalitionSummary {
  const intent = p.events.find((e) => e.message.type === "INTENT")?.message;
  return {
    id: p.coalitionId,
    state: p.state,
    skuId: intent?.type === "INTENT" ? intent.data.skuId : "unknown",
    buyers: p.events.filter((e) => e.message.type === "INTENT").length,
    netSavingsUsdc: p.economics?.netSavingsUsdc ?? null,
  };
}

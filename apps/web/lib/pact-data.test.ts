import { CoalitionState } from "@pact/core";
import { describe, expect, it } from "vitest";
import { filterRuns, latestInState, parseOutcome, realizedSavings, savingsLabel, type CoalitionSummary } from "./pact-data";

const mk = (id: string, state: CoalitionState, startedAt: number, netSavingsUsdc: bigint | null = null): CoalitionSummary => ({
  id, state, skuId: "s", buyers: 3, netSavingsUsdc, allInUsdc: null, lots: 3, startedAt, slashedTinybar: null, refundedTinybar: null,
});

describe("savingsLabel", () => {
  it("only calls savings realized once the coalition settles", () => {
    expect(savingsLabel(CoalitionState.Settled)).toEqual({ label: "Net savings", realized: true });
    expect(savingsLabel(CoalitionState.Expired).realized).toBe(false);
    expect(savingsLabel(CoalitionState.Breached).label).toBe("Projected savings, not realized");
    expect(savingsLabel(CoalitionState.Ready).label).toBe("Projected savings");
  });
});

describe("realizedSavings", () => {
  it("sums only settled coalitions", () => {
    const c = (state: CoalitionState, netSavingsUsdc: bigint | null) => mk("x", state, 0, netSavingsUsdc);
    expect(realizedSavings([c(CoalitionState.Settled, 5_310_000n), c(CoalitionState.Breached, 5_310_000n), c(CoalitionState.Settled, null), c(CoalitionState.Expired, 1n)])).toEqual({ totalUsdc: 5_310_000n, settled: 2 });
  });
});

describe("run filtering", () => {
  const runs = [mk("a", CoalitionState.Settled, 1), mk("b", CoalitionState.Settled, 3), mk("c", CoalitionState.Breached, 5), mk("d", CoalitionState.Executing, 4)];
  it("parses unknown outcomes as all", () => {
    expect(parseOutcome("breached")).toBe("breached");
    expect(parseOutcome("nope")).toBe("all");
    expect(parseOutcome(null)).toBe("all");
  });
  it("sorts newest first and filters by outcome", () => {
    expect(filterRuns(runs, "all").map((r) => r.id)).toEqual(["c", "d", "b", "a"]);
    expect(filterRuns(runs, "settled").map((r) => r.id)).toEqual(["b", "a"]);
    expect(filterRuns(runs, "expired")).toEqual([]);
  });
  it("latest settled is the newest settled, not the newest run", () => {
    expect(latestInState(runs, CoalitionState.Settled)?.id).toBe("b");
    expect(latestInState(runs, CoalitionState.Expired)).toBeNull();
  });
});

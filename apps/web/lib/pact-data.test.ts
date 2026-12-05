import { CoalitionState } from "@pact/core";
import { describe, expect, it } from "vitest";
import { realizedSavings, savingsLabel } from "./pact-data";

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
    const c = (state: CoalitionState, netSavingsUsdc: bigint | null) => ({ id: "x", state, skuId: "s", buyers: 3, netSavingsUsdc });
    expect(realizedSavings([c(CoalitionState.Settled, 5_310_000n), c(CoalitionState.Breached, 5_310_000n), c(CoalitionState.Settled, null), c(CoalitionState.Expired, 1n)])).toEqual({ totalUsdc: 5_310_000n, settled: 2 });
  });
});

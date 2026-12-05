import { CoalitionState } from "@pact/core";
import { describe, expect, it } from "vitest";
import { savingsLabel } from "./pact-data";

describe("savingsLabel", () => {
  it("only calls savings realized once the coalition settles", () => {
    expect(savingsLabel(CoalitionState.Settled)).toEqual({ label: "Net savings", realized: true });
    expect(savingsLabel(CoalitionState.Expired).realized).toBe(false);
    expect(savingsLabel(CoalitionState.Breached).label).toBe("Projected savings, not realized");
    expect(savingsLabel(CoalitionState.Ready).label).toBe("Projected savings");
  });
});

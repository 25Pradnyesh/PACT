import { describe, expect, it } from "vitest";
import { netSavings, underwriterOffer } from "./economics";
import type { EconomicsInput, UnderwriterPolicy } from "./types";

describe("netSavings", () => {
  const input: EconomicsInput = {
    baselinesUsdc: [60n, 40n],
    supplierPriceUsdc: 75n,
    underwriterFeeUsdc: 5n,
    swapCostUsdc: 8n,
    chainFeesUsdc: 2n,
    minSavingsUsdc: 10n,
  };

  it("includes every cost and passes at the exact minimum savings", () => {
    expect(netSavings(input)).toEqual({
      baselineTotalUsdc: 100n,
      coalitionCostUsdc: 90n,
      netSavingsUsdc: 10n,
      pass: true,
    });
    expect(netSavings({ ...input, minSavingsUsdc: 11n }).pass).toBe(false);
  });

  it("preserves precision for large money amounts", () => {
    const amount = 9_007_199_254_740_993n;
    expect(netSavings({ ...input, baselinesUsdc: [amount, 25n], supplierPriceUsdc: amount })).toEqual({
      baselineTotalUsdc: amount + 25n,
      coalitionCostUsdc: amount + 15n,
      netSavingsUsdc: 10n,
      pass: true,
    });
  });

  it("passes with zero savings only if the minimum is zero", () => {
    const breakEven = { ...input, supplierPriceUsdc: 85n };
    expect(netSavings({ ...breakEven, minSavingsUsdc: 0n })).toMatchObject({ netSavingsUsdc: 0n, pass: true });
    expect(netSavings(breakEven)).toMatchObject({ netSavingsUsdc: 0n, pass: false });
  });

  it("returns negative savings and fails even with a zero minimum", () => {
    expect(netSavings({ ...input, supplierPriceUsdc: 86n, minSavingsUsdc: 0n })).toMatchObject({
      netSavingsUsdc: -1n,
      pass: false,
    });
  });

  it("rejects empty baselines", () => {
    expect(() => netSavings({ ...input, baselinesUsdc: [] })).toThrow(/baseline/i);
  });

  it.each([
    { baselinesUsdc: [100n, -1n] },
    { supplierPriceUsdc: -1n },
    { underwriterFeeUsdc: -1n },
    { swapCostUsdc: -1n },
    { chainFeesUsdc: -1n },
    { minSavingsUsdc: -1n },
  ])("rejects a negative input %o", (negativeInput) => {
    expect(() => netSavings({ ...input, ...negativeInput })).toThrow(/non-negative/);
  });
});

describe("underwriterOffer", () => {
  const policy: UnderwriterPolicy = {
    riskBps: 200,
    collateralBps: 12_500,
    maxExposureTinybar: 101n,
    reserveTinybar: 126n,
  };

  it("rounds both amounts down and accepts exact exposure and reserve limits", () => {
    expect(underwriterOffer(101n, policy)).toEqual({
      accepted: true,
      collateralTinybar: 126n,
      feeTinybar: 2n,
      reason: null,
    });
  });

  it("preserves precision for large exposures", () => {
    const exposure = 10_000_000_000_000_000_101n;
    const collateral = 12_500_000_000_000_000_126n;
    expect(underwriterOffer(exposure, { ...policy, maxExposureTinybar: exposure, reserveTinybar: collateral })).toEqual({
      accepted: true,
      collateralTinybar: collateral,
      feeTinybar: 200_000_000_000_000_002n,
      reason: null,
    });
  });

  it.each([
    { exposure: 102n, limits: { reserveTinybar: 1_000n }, reason: /maximum/i },
    { exposure: 101n, limits: { reserveTinybar: 125n }, reason: /reserve/i },
    { exposure: 0n, limits: {}, reason: /positive/i },
    { exposure: -1n, limits: {}, reason: /positive/i },
  ])("returns zero amounts and a reason for rejected exposure $exposure", ({ exposure, limits, reason }) => {
    expect(underwriterOffer(exposure, { ...policy, ...limits })).toEqual({
      accepted: false,
      collateralTinybar: 0n,
      feeTinybar: 0n,
      reason: expect.stringMatching(reason),
    });
  });
});

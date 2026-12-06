import { describe, expect, it } from "vitest";
import { guardrails, TREASURY_POLICY } from "./guardrails";
import {
  parseDecimalUnits, PURCHASE_PRESETS, simulatePurchase, swapSizeAtConversionPrice,
  type SimulatePurchaseInput,
} from "./index";
import { HBAR_DECIMALS, USDC_DECIMALS, type GuardrailName, type TreasuryPolicy } from "./types";

const boundaryPolicy: TreasuryPolicy = {
  maxSlippageBps: 75,
  maxQuoteAgeMs: 20_000,
  minSavingsUsdc: 250_000n,
  reserveFloorTinybar: 300_000_000n,
  maxAmountInTinybar: 700_000_000n,
};

const atLimits: SimulatePurchaseInput = {
  buyers: 2,
  lotsEach: 2,
  baselinePerLotUsdc: 1_000_000n,
  supplierGroupPriceUsdc: 3_400_000n,
  underwriterFeeUsdc: 100_000n,
  swapCostUsdc: 200_000n,
  chainFeesUsdc: 50_000n,
  quoteAgeMs: 20_000,
  slippageBps: 75,
  treasuryHbarTinybar: 1_000_000_000n,
  swapAmountInTinybar: 700_000_000n,
  policy: boundaryPolicy,
};

const boundaryCases: {
  label: string;
  patch: Partial<SimulatePurchaseInput>;
  netSavingsUsdc: bigint;
  failures: GuardrailName[];
}[] = [
  { label: "exactly at every limit", patch: {}, netSavingsUsdc: 250_000n, failures: [] },
  { label: "one bps over slippage", patch: { slippageBps: 76 }, netSavingsUsdc: 250_000n, failures: ["slippage"] },
  { label: "one ms over quote age", patch: { quoteAgeMs: 20_001 }, netSavingsUsdc: 250_000n, failures: ["quoteAge"] },
  {
    label: "one micro-USDC below minimum savings",
    patch: { supplierGroupPriceUsdc: 3_400_001n },
    netSavingsUsdc: 249_999n,
    failures: ["minSavings"],
  },
  {
    label: "one tinybar below the remaining reserve floor",
    patch: { treasuryHbarTinybar: 999_999_999n },
    netSavingsUsdc: 250_000n,
    failures: ["reserve"],
  },
  {
    label: "one tinybar over the swap limit",
    patch: { swapAmountInTinybar: 700_000_001n, treasuryHbarTinybar: 1_000_000_001n },
    netSavingsUsdc: 250_000n,
    failures: ["amountLimit"],
  },
];

describe("simulatePurchase", () => {
  it.each(boundaryCases)("matches treasury guardrails $label", ({ patch, netSavingsUsdc, failures }) => {
    const input = { ...atLimits, ...patch };
    const expected = guardrails({
      quote: {
        dex: "saucerswap",
        route: ["HBAR", "USDC"],
        amountInTinybar: input.swapAmountInTinybar,
        amountOutUsdc: input.supplierGroupPriceUsdc,
        minAmountOutUsdc: input.supplierGroupPriceUsdc,
        expectedSlippageBps: input.slippageBps,
        fetchedAt: 1_000,
      },
      now: 1_000 + input.quoteAgeMs,
      policy: boundaryPolicy,
      netSavingsUsdc,
      treasuryBalanceTinybar: input.treasuryHbarTinybar,
    });
    const simulation = simulatePurchase(input);

    expect(simulation.economics.netSavingsUsdc).toBe(netSavingsUsdc);
    expect(simulation.checks.map(({ name, ok, detail }) => ({ name, ok, detail }))).toEqual(expected.checks);
    expect(simulation.outcome).toBe(expected.ok ? "proceed" : "reject");
    expect(simulation.reasons).toEqual(expected.failures);
    expect(simulation.reasons).toEqual(failures);
    expect(simulation.checks.filter(({ observed, limit }) => observed !== limit).map(({ name }) => name)).toEqual(failures);
  });

  it("includes all costs and the measured rule values in their original units", () => {
    const simulation = simulatePurchase(atLimits);

    expect(simulation.origin).toBe("simulated");
    expect(simulation.economics).toEqual({
      baselineTotalUsdc: 4_000_000n,
      coalitionCostUsdc: 3_750_000n,
      netSavingsUsdc: 250_000n,
      pass: true,
    });
    expect(simulation.checks.map(({ name, observed, limit, unit, bound }) => [name, observed, limit, unit, bound])).toEqual([
      ["slippage", 75, 75, "bps", "maximum"],
      ["quoteAge", 20_000, 20_000, "ms", "maximum"],
      ["minSavings", 250_000n, 250_000n, "usdc", "minimum"],
      ["reserve", 300_000_000n, 300_000_000n, "tinybar", "minimum"],
      ["amountLimit", 700_000_000n, 700_000_000n, "tinybar", "maximum"],
    ]);
  });

  it.each([
    ["economical", []],
    ["staleQuote", ["quoteAge"]],
    ["excessiveSlippage", ["slippage"]],
    ["reserveTooLow", ["reserve"]],
    ["insufficientSavings", ["minSavings"]],
  ] as const)("evaluates the %s preset", (preset, reasons) => {
    const simulation = simulatePurchase(PURCHASE_PRESETS[preset]);

    expect(simulation.checks).toHaveLength(5);
    expect(simulation.outcome).toBe(reasons.length === 0 ? "proceed" : "reject");
    expect(simulation.reasons).toEqual(reasons);
    expect(simulation.checks.find(({ name }) => name === "minSavings")?.limit).toBe(TREASURY_POLICY.minSavingsUsdc);
  });

  it("reports every failed rule and keeps negative savings and reserve exact", () => {
    const simulation = simulatePurchase({
      ...atLimits,
      supplierGroupPriceUsdc: 4_000_001n,
      slippageBps: 76,
      quoteAgeMs: 20_001,
      treasuryHbarTinybar: 700_000_000n,
      swapAmountInTinybar: 700_000_001n,
    });

    expect(simulation.outcome).toBe("reject");
    expect(simulation.reasons).toEqual(["slippage", "quoteAge", "minSavings", "reserve", "amountLimit"]);
    expect(simulation.economics.netSavingsUsdc).toBe(-350_001n);
    expect(simulation.checks.find(({ name }) => name === "reserve")?.observed).toBe(-1n);
  });

  it("can evaluate frozen inputs and policy repeatedly without mutation", () => {
    const input = Object.freeze({ ...atLimits, policy: Object.freeze({ ...boundaryPolicy }) });
    expect(simulatePurchase(input)).toEqual(simulatePurchase(input));
    expect(input.policy).toEqual(boundaryPolicy);
  });

  it.each([
    { lotsEach: 0 }, { lotsEach: 1.5 }, { quoteAgeMs: -1 }, { slippageBps: Infinity },
    { treasuryHbarTinybar: -1n }, { swapAmountInTinybar: -1n }, { underwriterFeeUsdc: -1n },
  ])("rejects invalid input %o", (patch) => {
    expect(() => simulatePurchase({ ...atLimits, ...patch })).toThrow();
  });
});

describe("parseDecimalUnits", () => {
  it.each([
    ["0", USDC_DECIMALS, 0n],
    [" 001.024 ", USDC_DECIMALS, 1_024_000n],
    ["1.", USDC_DECIMALS, 1_000_000n],
    [".000001", USDC_DECIMALS, 1n],
    ["5.00000001", HBAR_DECIMALS, 500_000_001n],
    ["9007199254740993.123456", USDC_DECIMALS, 9_007_199_254_740_993_123_456n],
  ] as const)("parses %s at %i decimals exactly", (text, decimals, units) => {
    expect(parseDecimalUnits(text, decimals)).toBe(units);
  });

  it.each(["", " ", ".", "-1", "+1", "1.0000000", "9e1", "1,000", "0x10", "1_000", "1.2.3", "1 2", "NaN"])(
    "rejects %j",
    (text) => expect(parseDecimalUnits(text, USDC_DECIMALS)).toBeNull(),
  );
});

describe("swapSizeAtConversionPrice", () => {
  it("converts the total and rounds up only when a fractional tinybar is required", () => {
    expect(swapSizeAtConversionPrice(24_000_000n, 2_000_000n)).toBe(1_200_000_000n);
    expect(swapSizeAtConversionPrice(1n, 3_000_000n)).toBe(34n);
    expect(swapSizeAtConversionPrice(0n, 3_000_000n)).toBe(0n);
  });

  it("requires a positive conversion price", () => {
    expect(() => swapSizeAtConversionPrice(1n, 0n)).toThrow(RangeError);
  });
});

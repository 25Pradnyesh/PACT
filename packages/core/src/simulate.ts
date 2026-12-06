import { netSavings } from "./economics";
import { guardrails, TREASURY_POLICY } from "./guardrails";
import { TINYBAR_PER_HBAR } from "./types";
import type { EconomicsResult, GuardrailCheck, GuardrailName, SwapFailure, TreasuryPolicy } from "./types";

export interface SimulatePurchaseInput {
  buyers: 2 | 3;
  lotsEach: number;
  baselinePerLotUsdc: bigint;
  supplierGroupPriceUsdc: bigint;
  underwriterFeeUsdc: bigint;
  swapCostUsdc: bigint;
  chainFeesUsdc: bigint;
  quoteAgeMs: number;
  slippageBps: number;
  treasuryHbarTinybar: bigint;
  swapAmountInTinybar: bigint;
  policy?: TreasuryPolicy;
}

type Measurement =
  | { unit: "bps" | "ms"; observed: number; limit: number }
  | { unit: "usdc" | "tinybar"; observed: bigint; limit: bigint };

export type SimulatedGuardrailCheck = GuardrailCheck & Measurement & {
  name: GuardrailName;
  bound: "minimum" | "maximum";
};

export interface PurchaseSimulation {
  origin: "simulated";
  economics: EconomicsResult;
  checks: SimulatedGuardrailCheck[];
  outcome: "proceed" | "reject";
  reasons: SwapFailure[];
}

/** Evaluate a hypothetical purchase with the same economics and guardrails as the treasury. */
export function simulatePurchase(input: SimulatePurchaseInput): PurchaseSimulation {
  const {
    buyers, lotsEach, baselinePerLotUsdc, supplierGroupPriceUsdc, underwriterFeeUsdc,
    swapCostUsdc, chainFeesUsdc, quoteAgeMs, slippageBps, treasuryHbarTinybar,
    swapAmountInTinybar, policy = TREASURY_POLICY,
  } = input;

  if ((buyers !== 2 && buyers !== 3) || !Number.isSafeInteger(lotsEach) || lotsEach < 1) {
    throw new RangeError("Use 2 or 3 buyers and a positive whole number of lots per buyer");
  }
  if ([quoteAgeMs, slippageBps].some((value) => !Number.isSafeInteger(value) || value < 0)) {
    throw new RangeError("Quote age and slippage must be non-negative whole numbers");
  }
  if (treasuryHbarTinybar < 0n || swapAmountInTinybar < 0n) {
    throw new RangeError("Treasury balance and swap size must be non-negative");
  }

  const economics = netSavings({
    baselinesUsdc: Array<bigint>(buyers).fill(baselinePerLotUsdc * BigInt(lotsEach)),
    supplierPriceUsdc: supplierGroupPriceUsdc,
    underwriterFeeUsdc,
    swapCostUsdc,
    chainFeesUsdc,
    minSavingsUsdc: policy.minSavingsUsdc,
  });
  const result = guardrails({
    quote: {
      dex: "saucerswap",
      route: ["HBAR", "USDC"],
      amountInTinybar: swapAmountInTinybar,
      amountOutUsdc: supplierGroupPriceUsdc,
      minAmountOutUsdc: supplierGroupPriceUsdc,
      expectedSlippageBps: slippageBps,
      fetchedAt: 0,
    },
    now: quoteAgeMs,
    policy,
    netSavingsUsdc: economics.netSavingsUsdc,
    treasuryBalanceTinybar: treasuryHbarTinybar,
  });

  const measurements = {
    slippage: { unit: "bps", observed: slippageBps, limit: policy.maxSlippageBps, bound: "maximum" },
    quoteAge: { unit: "ms", observed: quoteAgeMs, limit: policy.maxQuoteAgeMs, bound: "maximum" },
    minSavings: { unit: "usdc", observed: economics.netSavingsUsdc, limit: policy.minSavingsUsdc, bound: "minimum" },
    reserve: { unit: "tinybar", observed: treasuryHbarTinybar - swapAmountInTinybar, limit: policy.reserveFloorTinybar, bound: "minimum" },
    amountLimit: { unit: "tinybar", observed: swapAmountInTinybar, limit: policy.maxAmountInTinybar, bound: "maximum" },
  } as const satisfies Record<GuardrailName, Measurement & { bound: SimulatedGuardrailCheck["bound"] }>;

  return {
    origin: "simulated",
    economics,
    checks: result.checks.map(({ name, ...check }) => {
      // The funded cap belongs to the live scenario. The treasury policy has five checks.
      if (name === "fundedCap") throw new Error("Unexpected funded-cap check in treasury policy");
      return { name, ...check, ...measurements[name] };
    }),
    outcome: result.ok ? "proceed" : "reject",
    reasons: result.failures,
  };
}

/** Parse unsigned decimal text into exact smallest units without rounding. */
export function parseDecimalUnits(text: string, decimals: number): bigint | null {
  const match = /^(\d*)(?:\.(\d*))?$/.exec(text.trim());
  if (!match) return null;
  const [, whole, fraction = ""] = match;
  if ((!whole && !fraction) || fraction.length > decimals) return null;

  return BigInt(`${whole}${fraction.padEnd(decimals, "0")}`);
}

/** Convert the supplier's exact USDC total to HBAR at a hypothetical USDC-per-HBAR rate. */
export function swapSizeAtConversionPrice(supplierGroupPriceUsdc: bigint, usdcPerHbar: bigint): bigint {
  if (supplierGroupPriceUsdc < 0n || usdcPerHbar <= 0n) {
    throw new RangeError("Use a non-negative supplier price and a positive conversion price");
  }

  // Round up to the next tinybar when the exact amount is fractional.
  return (supplierGroupPriceUsdc * TINYBAR_PER_HBAR + usdcPerHbar - 1n) / usdcPerHbar;
}

const economical = {
  buyers: 3,
  lotsEach: 1,
  baselinePerLotUsdc: 10_000_000n,
  supplierGroupPriceUsdc: 24_000_000n,
  underwriterFeeUsdc: 480_000n,
  swapCostUsdc: 120_000n,
  chainFeesUsdc: 100_000n,
  quoteAgeMs: 4_200,
  slippageBps: 38,
  treasuryHbarTinybar: 2_000_000_000n,
  swapAmountInTinybar: 1_236_000_000n,
} as const satisfies SimulatePurchaseInput;

export const PURCHASE_PRESETS = {
  economical,
  staleQuote: { ...economical, quoteAgeMs: 31_000 },
  excessiveSlippage: { ...economical, slippageBps: 140 },
  reserveTooLow: { ...economical, treasuryHbarTinybar: 1_600_000_000n },
  insufficientSavings: { ...economical, supplierGroupPriceUsdc: 28_000_000n },
} as const;

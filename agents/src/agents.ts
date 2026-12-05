import {
  allocate,
  netSavings,
  underwriterOffer,
  type EconomicsResult,
  type SupplierQuote,
  type UnderwriterOffer,
  type UnderwriterPolicy,
} from "@pact/core";

/** Deterministic agent decision loops (PRD §4: no LLM in the money path). */

export interface BuyerPolicy {
  ens: string;
  maxBudgetUsdc: bigint;
  /** minimum saving this buyer demands vs its own baseline before joining */
  minPersonalSavingsUsdc: bigint;
}

export const BUYERS: BuyerPolicy[] = [
  { ens: "buyer-a.pactdemo.eth", maxBudgetUsdc: 12_000_000n, minPersonalSavingsUsdc: 500_000n },
  { ens: "buyer-b.pactdemo.eth", maxBudgetUsdc: 11_000_000n, minPersonalSavingsUsdc: 500_000n },
  { ens: "buyer-c.pactdemo.eth", maxBudgetUsdc: 10_500_000n, minPersonalSavingsUsdc: 250_000n },
];

export interface BuyerDecision {
  ens: string;
  join: boolean;
  shareUsdc: bigint;
  baselineUsdc: bigint;
  reason: string;
}

/** Each buyer independently decides on its own share vs its own baseline + budget. */
export function buyerDecides(p: BuyerPolicy, baseline: SupplierQuote, shareUsdc: bigint): BuyerDecision {
  const saving = baseline.priceUsdc - shareUsdc;
  if (shareUsdc > p.maxBudgetUsdc) return { ens: p.ens, join: false, shareUsdc, baselineUsdc: baseline.priceUsdc, reason: "share exceeds budget" };
  if (saving < p.minPersonalSavingsUsdc) return { ens: p.ens, join: false, shareUsdc, baselineUsdc: baseline.priceUsdc, reason: "saving below my threshold" };
  return { ens: p.ens, join: true, shareUsdc, baselineUsdc: baseline.priceUsdc, reason: `saves ${saving} µUSDC vs my baseline` };
}

export interface CoalitionPlan {
  economics: EconomicsResult;
  /** each buyer's USDC share of total coalition cost, pro rata to baselines */
  sharesUsdc: bigint[];
}

/** Matcher: price the coalition and split cost pro rata to each buyer's baseline. */
export function planCoalition(args: {
  baselines: SupplierQuote[];
  coalition: SupplierQuote;
  underwriterFeeUsdc: bigint;
  swapCostUsdc: bigint;
  chainFeesUsdc: bigint;
  minSavingsUsdc: bigint;
}): CoalitionPlan {
  const economics = netSavings({
    baselinesUsdc: args.baselines.map((b) => b.priceUsdc),
    supplierPriceUsdc: args.coalition.priceUsdc,
    underwriterFeeUsdc: args.underwriterFeeUsdc,
    swapCostUsdc: args.swapCostUsdc,
    chainFeesUsdc: args.chainFeesUsdc,
    minSavingsUsdc: args.minSavingsUsdc,
  });
  const sharesUsdc = allocate(economics.coalitionCostUsdc, args.baselines.map((b) => b.priceUsdc));
  return { economics, sharesUsdc };
}

export const UNDERWRITER_ENS = "underwriter.pactdemo.eth";
export const UNDERWRITER_POLICY = (reserveTinybar: bigint): UnderwriterPolicy => ({
  riskBps: 200, // 2% fee
  collateralBps: 10_000, // 100% of buyer exposure
  reserveTinybar,
  maxExposureTinybar: 200n * 100_000_000n, // 200 HBAR
});

/** Underwriter prices the risk of supplier non-delivery on the funds the treasury will spend. */
export function underwriterDecides(exposureTinybar: bigint, reserveTinybar: bigint): UnderwriterOffer {
  return underwriterOffer(exposureTinybar, UNDERWRITER_POLICY(reserveTinybar));
}

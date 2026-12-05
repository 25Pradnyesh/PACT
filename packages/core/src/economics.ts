// OWNER: Codex (Task C1). Implement per PRD.md §5. Signatures are fixed.
import type { EconomicsInput, EconomicsResult, UnderwriterOffer, UnderwriterPolicy } from "./types";

/** NetSavings = Σbaselines − (supplier + uwFee + swap + chain); pass when ≥ minSavings. */
export function netSavings(input: EconomicsInput): EconomicsResult {
  const {
    baselinesUsdc,
    supplierPriceUsdc,
    underwriterFeeUsdc,
    swapCostUsdc,
    chainFeesUsdc,
    minSavingsUsdc,
  } = input;

  if (baselinesUsdc.length === 0) {
    throw new Error("At least one baseline is required");
  }
  const costs = [supplierPriceUsdc, underwriterFeeUsdc, swapCostUsdc, chainFeesUsdc];
  if (baselinesUsdc.some((amount) => amount < 0n) || costs.some((amount) => amount < 0n) || minSavingsUsdc < 0n) {
    throw new Error("Baselines, costs, and minimum savings must be non-negative");
  }

  const baselineTotalUsdc = baselinesUsdc.reduce((sum, amount) => sum + amount, 0n);
  const coalitionCostUsdc = costs.reduce((sum, amount) => sum + amount, 0n);
  const netSavingsUsdc = baselineTotalUsdc - coalitionCostUsdc;
  return { baselineTotalUsdc, coalitionCostUsdc, netSavingsUsdc, pass: netSavingsUsdc >= minSavingsUsdc };
}

/** Rule-based offer in tinybar. Rejects non-positive exposure, exposure above the maximum, or collateral above reserve. */
export function underwriterOffer(exposureTinybar: bigint, policy: UnderwriterPolicy): UnderwriterOffer {
  if (exposureTinybar <= 0n) {
    return { accepted: false, collateralTinybar: 0n, feeTinybar: 0n, reason: "Exposure must be positive" };
  }
  if (exposureTinybar > policy.maxExposureTinybar) {
    return { accepted: false, collateralTinybar: 0n, feeTinybar: 0n, reason: "Exposure exceeds maximum" };
  }

  const collateralTinybar = (exposureTinybar * BigInt(policy.collateralBps)) / 10_000n;
  if (collateralTinybar > policy.reserveTinybar) {
    return { accepted: false, collateralTinybar: 0n, feeTinybar: 0n, reason: "Collateral exceeds reserve" };
  }

  const feeTinybar = (exposureTinybar * BigInt(policy.riskBps)) / 10_000n;
  return { accepted: true, collateralTinybar, feeTinybar, reason: null };
}

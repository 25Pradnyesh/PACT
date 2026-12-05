// OWNER: Codex (Task C1). Implement per PRD.md §5. Signatures are fixed.
import type { EconomicsInput, EconomicsResult, UnderwriterOffer, UnderwriterPolicy } from "./types.js";

/** NetSavings = Σbaselines − (supplier + uwFee + swap + chain); pass when ≥ minSavings. */
export function netSavings(_input: EconomicsInput): EconomicsResult {
  throw new Error("not implemented: netSavings (Codex C1)");
}

/** Rule-based underwriter offer for an exposure (tinybar). Rejects if exposure > max or collateral > reserve. */
export function underwriterOffer(_exposureTinybar: bigint, _policy: UnderwriterPolicy): UnderwriterOffer {
  throw new Error("not implemented: underwriterOffer (Codex C1)");
}

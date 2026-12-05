// OWNER: Codex (Task C1). Implement per PRD.md §1 step 7 / §5. Signature is fixed.
import type { GuardrailContext, GuardrailResult } from "./types.js";

/**
 * Evaluate the 5 treasury guardrails in this fixed order:
 * slippage, quoteAge, minSavings, reserve, amountLimit.
 *  - slippage:    quote.expectedSlippageBps <= policy.maxSlippageBps
 *  - quoteAge:    now - quote.fetchedAt <= policy.maxQuoteAgeMs
 *  - minSavings:  netSavingsUsdc >= policy.minSavingsUsdc
 *  - reserve:     treasuryBalanceTinybar - quote.amountInTinybar >= policy.reserveFloorTinybar
 *  - amountLimit: quote.amountInTinybar <= policy.maxAmountInTinybar
 */
export function guardrails(_ctx: GuardrailContext): GuardrailResult {
  throw new Error("not implemented: guardrails (Codex C1)");
}

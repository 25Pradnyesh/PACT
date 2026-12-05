// OWNER: Codex (Task C1). Implement per PRD.md §1 step 7 / §5. Signature is fixed.
import type { GuardrailCheck, GuardrailContext, GuardrailResult, TreasuryPolicy } from "./types";

/** The treasury's hard limits. One copy: the agent enforces them and the site displays them. */
export const TREASURY_POLICY: TreasuryPolicy = {
  maxSlippageBps: 100, // 1%
  maxQuoteAgeMs: 30_000,
  minSavingsUsdc: 2_000_000n, // 2 USDC
  reserveFloorTinybar: 5n * 100_000_000n, // keep at least 5 HBAR for gas
  maxAmountInTinybar: 50n * 100_000_000n, // never swap more than 50 HBAR in one go
};

/**
 * Evaluate the 5 treasury guardrails in this fixed order:
 * slippage, quoteAge, minSavings, reserve, amountLimit.
 *  - slippage:    quote.expectedSlippageBps <= policy.maxSlippageBps
 *  - quoteAge:    now - quote.fetchedAt <= policy.maxQuoteAgeMs
 *  - minSavings:  netSavingsUsdc >= policy.minSavingsUsdc
 *  - reserve:     treasuryBalanceTinybar - quote.amountInTinybar >= policy.reserveFloorTinybar
 *  - amountLimit: quote.amountInTinybar <= policy.maxAmountInTinybar
 */
export function guardrails(ctx: GuardrailContext): GuardrailResult {
  const { quote, now, policy, netSavingsUsdc, treasuryBalanceTinybar } = ctx;
  const quoteAgeMs = now - quote.fetchedAt;
  const remainingReserveTinybar = treasuryBalanceTinybar - quote.amountInTinybar;

  const checks: GuardrailCheck[] = [
    {
      name: "slippage",
      ok: quote.expectedSlippageBps <= policy.maxSlippageBps,
      detail: `Expected slippage ${quote.expectedSlippageBps} bps (maximum ${policy.maxSlippageBps} bps)`,
    },
    {
      name: "quoteAge",
      ok: quoteAgeMs <= policy.maxQuoteAgeMs,
      detail: `Quote age ${quoteAgeMs} ms (maximum ${policy.maxQuoteAgeMs} ms)`,
    },
    {
      name: "minSavings",
      ok: netSavingsUsdc >= policy.minSavingsUsdc,
      detail: `Net savings ${netSavingsUsdc} micro-USDC (minimum ${policy.minSavingsUsdc} micro-USDC)`,
    },
    {
      name: "reserve",
      ok: remainingReserveTinybar >= policy.reserveFloorTinybar,
      detail: `Reserve after swap ${remainingReserveTinybar} tinybar (minimum ${policy.reserveFloorTinybar} tinybar)`,
    },
    {
      name: "amountLimit",
      ok: quote.amountInTinybar <= policy.maxAmountInTinybar,
      detail: `Swap input ${quote.amountInTinybar} tinybar (maximum ${policy.maxAmountInTinybar} tinybar)`,
    },
  ];
  const failures = checks.filter((check) => !check.ok).map((check) => check.name);
  return { ok: failures.length === 0, checks, failures };
}

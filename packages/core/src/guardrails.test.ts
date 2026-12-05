import { describe, expect, it } from "vitest";
import { guardrails } from "./guardrails";
import type { GuardrailContext, GuardrailName } from "./types";

describe("guardrails", () => {
  const ctx: GuardrailContext = {
    quote: {
      dex: "saucerswap",
      route: ["HBAR", "USDC"],
      amountInTinybar: 1_000n,
      amountOutUsdc: 200n,
      minAmountOutUsdc: 198n,
      expectedSlippageBps: 100,
      fetchedAt: 1_000,
    },
    now: 31_000,
    policy: {
      maxSlippageBps: 100,
      maxQuoteAgeMs: 30_000,
      minSavingsUsdc: 50n,
      reserveFloorTinybar: 500n,
      maxAmountInTinybar: 1_000n,
    },
    netSavingsUsdc: 50n,
    treasuryBalanceTinybar: 1_500n,
  };
  const order: GuardrailName[] = ["slippage", "quoteAge", "minSavings", "reserve", "amountLimit"];
  const individualFailures: [GuardrailName, Partial<GuardrailContext>, string][] = [
    ["slippage", { quote: { ...ctx.quote, expectedSlippageBps: 101 } }, "101 bps"],
    ["quoteAge", { now: ctx.now + 1 }, "30001 ms"],
    ["minSavings", { netSavingsUsdc: 49n }, "49 micro-USDC"],
    ["reserve", { treasuryBalanceTinybar: 1_499n }, "499 tinybar"],
    ["amountLimit", { policy: { ...ctx.policy, maxAmountInTinybar: 999n } }, "999 tinybar"],
  ];

  it("passes all five checks in order at their exact thresholds", () => {
    const result = guardrails(ctx);

    expect(result.ok).toBe(true);
    expect(result.failures).toEqual([]);
    expect(result.checks.map((check) => check.name)).toEqual(order);
    expect(result.checks.every((check) => check.ok && check.detail.length > 0)).toBe(true);
  });

  it.each(individualFailures)("reports only %s when that check fails", (name, changes, detail) => {
    const result = guardrails({ ...ctx, ...changes });

    expect(result.ok).toBe(false);
    expect(result.failures).toEqual([name]);
    expect(result.checks.map((check) => check.name)).toEqual(order);
    expect(result.checks.filter((check) => !check.ok)).toEqual([
      { name, ok: false, detail: expect.stringContaining(detail) },
    ]);
  });

  it.each([
    { ageMs: 29_999, ok: true },
    { ageMs: 30_000, ok: true },
    { ageMs: 30_001, ok: false },
  ])("returns quoteAge ok=$ok at $ageMs ms", ({ ageMs, ok }) => {
    const result = guardrails({ ...ctx, now: ctx.quote.fetchedAt + ageMs });
    expect(result.checks.find((check) => check.name === "quoteAge")?.ok).toBe(ok);
  });

  it("returns all failures in check order when several checks fail", () => {
    const changes = Object.assign({}, ...individualFailures.map(([, change]) => change));
    const result = guardrails({ ...ctx, ...changes });

    expect(result.ok).toBe(false);
    expect(result.failures).toEqual(order);
    expect(result.checks.map((check) => check.name)).toEqual(order);
    expect(result.checks.every((check) => !check.ok)).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { swapAmounts } from "./treasury.js";

const fallback = { amountInTinybar: 999n, amountOutUsdc: 24_000_000n };

describe("swapAmounts", () => {
  it("reads WHBAR in / USDC out when WHBAR is token0", () => {
    expect(swapAmounts({ amount0: 1_234_000_000n, amount1: -24_000_000n }, fallback)).toEqual({ amountInTinybar: 1_234_000_000n, amountOutUsdc: 24_000_000n });
  });

  it("reads the same when WHBAR is token1", () => {
    expect(swapAmounts({ amount0: -24_000_000n, amount1: 1_234_000_000n }, fallback)).toEqual({ amountInTinybar: 1_234_000_000n, amountOutUsdc: 24_000_000n });
  });

  it("falls back to the cap when the pool emitted no Swap event", () => {
    expect(swapAmounts(undefined, fallback)).toBe(fallback);
  });
});

import { describe, expect, it } from "vitest";
import { CoalitionState } from "@pact/core";
import { InsufficientFundsError, UserRejectedRequestError } from "viem";
import { assertPinnedEscrow, classifyTxError, formatCountdown, isHederaTestnet, parseAdvance, parseAmount, parseJoinInfo, parseJoinResponse, parseJoinSession, secondsLeft, stageProgress, tinybarToWei, weiToTinybar } from "./wallet";

describe("tinybarToWei", () => {
  it("scales 8-dp tinybars to 18-dp weibars exactly", () => {
    expect(tinybarToWei(1n)).toBe(10_000_000_000n);
    expect(tinybarToWei(100_000_000n)).toBe(10n ** 18n); // 1 HBAR
    expect(tinybarToWei(0n)).toBe(0n);
    expect(tinybarToWei(123_456_789_012_345_678n)).toBe(1_234_567_890_123_456_780_000_000_000n);
  });
  it("rejects negatives", () => expect(() => tinybarToWei(-1n)).toThrow());
  it("round-trips and floors sub-tinybar dust", () => {
    expect(weiToTinybar(tinybarToWei(42n))).toBe(42n);
    expect(weiToTinybar(tinybarToWei(42n) + 9_999_999_999n)).toBe(42n);
  });
});

describe("parseAmount", () => {
  it("accepts integer strings only", () => {
    expect(parseAmount("500000000")).toBe(500_000_000n);
    for (const bad of ["1.5", "-1", "", "1e8", 5, null]) expect(() => parseAmount(bad)).toThrow();
  });
});

describe("isHederaTestnet", () => {
  it("matches 296 in hex or decimal", () => {
    expect(isHederaTestnet("0x128")).toBe(true);
    expect(isHederaTestnet(296)).toBe(true);
    expect(isHederaTestnet("0x1")).toBe(false);
    expect(isHederaTestnet(null)).toBe(false);
    expect(isHederaTestnet("nope")).toBe(false);
  });
});

describe("classifyTxError", () => {
  it("separates rejection from insufficient balance", () => {
    expect(classifyTxError({ code: 4001, message: "User denied" }).kind).toBe("rejected");
    expect(classifyTxError(new UserRejectedRequestError(new Error("denied"))).kind).toBe("rejected");
    expect(classifyTxError(new InsufficientFundsError()).kind).toBe("insufficient");
    expect(classifyTxError(new Error("insufficient funds for gas * price + value")).kind).toBe("insufficient");
    expect(classifyTxError(new Error("boom")).kind).toBe("other");
  });
});

describe("stageProgress", () => {
  const done = (s: ReturnType<typeof stageProgress>) => s.filter((x) => x.done).map((x) => x.key);
  it("uses state when no snapshot", () => {
    expect(done(stageProgress(CoalitionState.Proposed))).toEqual(["joined"]);
    expect(done(stageProgress(CoalitionState.Executing))).toEqual(["joined", "funded", "underwritten"]);
    expect(done(stageProgress(CoalitionState.Settled))).toHaveLength(6);
  });
  it("refines Proposed/Executing with the escrow snapshot", () => {
    const snap = { state: CoalitionState.Proposed, collateralTinybar: 5n, depositCount: 2, receiptCount: 0, supplierPaid: false, deliveryCommitted: false };
    expect(done(stageProgress(CoalitionState.Proposed, snap))).toEqual(["joined", "underwritten"]);
    expect(done(stageProgress(CoalitionState.Executing, { ...snap, depositCount: 3, supplierPaid: true }))).toEqual(["joined", "funded", "underwritten", "paid"]);
  });
  it("never marks settlement on failure states", () => {
    expect(done(stageProgress(CoalitionState.Expired))).toEqual(["joined"]);
    expect(done(stageProgress(CoalitionState.Breached))).toEqual(["joined"]);
  });
});

describe("countdown", () => {
  it("floors at zero and formats", () => {
    expect(secondsLeft(1_000, 5_000)).toBe(0);
    expect(secondsLeft(61_500, 0)).toBe(61);
    expect(formatCountdown(61)).toBe("1:01");
    expect(formatCountdown(3_725)).toBe("1:02:05");
  });
});

describe("payload parsers", () => {
  const id = `0x${"ab".repeat(32)}`;
  const escrow = `0x${"12".repeat(20)}` as const;
  it("validates the join response and session", () => {
    const s = parseJoinResponse({ coalitionId: id, escrow, shareTinybar: "100", fundingDeadline: 5 }, escrow);
    expect(s.coalitionId).toBe(id);
    expect(() => parseJoinResponse({ coalitionId: "0x12", escrow, shareTinybar: "100", fundingDeadline: 5 }, escrow)).toThrow();
    expect(() => parseJoinResponse({ coalitionId: id, escrow, shareTinybar: "1.5", fundingDeadline: 5 }, escrow)).toThrow();
    expect(parseJoinSession(JSON.stringify({ ...s, depositTx: id }))?.depositTx).toBe(id);
    expect(parseJoinSession("{bad")).toBeNull();
    expect(parseJoinSession(JSON.stringify({ ...s, address: "nope" }))).toBeNull();
  });
  it("validates advance", () => {
    expect(parseAdvance({ state: 4, next: "user-receipt", detail: "x", deliveryHash: id }).deliveryHash).toBe(id);
    expect(() => parseAdvance({ state: 9, next: "done" })).toThrow();
    expect(() => parseAdvance({ state: 1, next: "later" })).toThrow();
  });
  it("parses join info amounts as bigint", () => {
    const info = parseJoinInfo({
      open: false,
      reason: "Server not configured",
      product: { skuId: "s", unitsPerLot: 1000, baselinePerLotUsdc: "10000000", groupPricePerLotUsdc: "8000000" },
      shareTinybar: "5",
      buyersNeeded: 3,
      fundingWindowSec: 600,
    });
    expect(info.product.groupPricePerLotUsdc).toBe(8_000_000n);
    expect(info.open).toBe(false);
  });
});

describe("assertPinnedEscrow", () => {
  const pinned = "0x3a2450c1f37f688e3160ef1399c551f4af44e3a8";
  it("allows the configured escrow in any case", () => {
    expect(() => assertPinnedEscrow("0x3A2450C1F37F688E3160EF1399C551F4AF44E3A8", pinned)).not.toThrow();
  });
  it("refuses any other address, and refuses when nothing is configured", () => {
    expect(() => assertPinnedEscrow("0x000000000000000000000000000000000000dead", pinned)).toThrow(/does not match/);
    expect(() => assertPinnedEscrow(pinned, undefined)).toThrow(/no escrow/);
  });
});

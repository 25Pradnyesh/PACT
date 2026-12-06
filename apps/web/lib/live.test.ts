import { describe, expect, it } from "vitest";
import { CoalitionState, type HcsMessage, type Hex32, type Origin } from "@pact/core";
import type { HcsEnvelope } from "./hcs";
import { pickCoalition, selectLive, toAgents, toCoalition, toEvents, toFeed, toQuotes, toSwapDecision, type PublicAgents } from "./live";

const t0 = 1_765_000_000_000;
const tx = `0x${"c".repeat(64)}`;
const buyers = ["buyer-a.pactdemo.eth", "buyer-b.pactdemo.eth", "buyer-c.pactdemo.eth"];
const PUB: PublicAgents = {
  "buyer-a": { id: "0.0.101", evm: `0x${"a".repeat(40)}` },
  treasury: { id: "0.0.106", evm: `0x${"f".repeat(40)}` },
};

type Ev<M = HcsMessage> = M extends HcsMessage ? Pick<M, "type" | "actor" | "data"> & { origin?: Origin } : never;

function run(order: number, opts: { swap: "approved" | "rejected" | "none" }): HcsEnvelope[] {
  const coalitionId: Hex32 = `0x${order.toString(16).padStart(64, "0")}`;
  const out: HcsEnvelope[] = [];
  const add = (e: Ev) => {
    const seq = order * 100 + out.length + 1;
    const message = { ...e, v: 1, coalitionId, correlationId: `run-${order}`, ts: t0 + order * 1000 + out.length, origin: e.origin ?? "real" } as HcsMessage;
    out.push({ sequenceNumber: seq, consensusTimestamp: `1765000000.${seq}`, message });
  };
  for (const b of buyers) {
    add({ type: "INTENT", actor: b, data: { skuId: "MKT-DATA-1K", lots: 1, maxBudgetUsdc: 10_000_000n } });
    add({ type: "BASELINE_QUOTE", actor: "supplier.pactdemo.eth", origin: "simulated", data: { quoteId: `b-${b}`, forBuyer: b, priceUsdc: 10_000_000n, expiresAt: t0 + 9e6 } });
  }
  add({ type: "COALITION_QUOTE", actor: "supplier.pactdemo.eth", origin: "simulated", data: { quoteId: "v", lots: 3, priceUsdc: 24_000_000n, expiresAt: t0 + 9e6 } });
  add({ type: "ECON_CHECK", actor: "orchestrator.pactdemo.eth", data: { baselineTotalUsdc: 30_000_000n, coalitionCostUsdc: 25_200_000n, netSavingsUsdc: 4_800_000n, minSavingsUsdc: 2_000_000n, pass: true } });
  add({ type: "COALITION_CREATED", actor: "orchestrator.pactdemo.eth", data: { escrow: `0x${"1".repeat(40)}`, txId: tx, fundingDeadline: t0 + 1e6, deliveryDeadline: t0 + 2e6 } });
  for (const b of buyers) add({ type: "DEPOSIT", actor: b, data: { amountTinybar: 420_000_000n, txId: tx } });
  add({ type: "UNDERWRITE", actor: "underwriter.pactdemo.eth", data: { collateralTinybar: 1_300_000_000n, feeTinybar: 50_000_000n, txId: tx } });
  if (opts.swap !== "none") {
    const approved = opts.swap === "approved";
    add({ type: "SWAP_DECISION", actor: "treasury.pactdemo.eth", data: { approved, amountInTinybar: 1_236_000_000n, expectedOutUsdc: 24_000_000n, slippageBps: approved ? 38 : 140, quoteAgeMs: 4200, failures: approved ? [] : ["slippage"] } });
  }
  return out;
}

describe("live adapters", () => {
  it("picks the newest coalition, or the one named by id", () => {
    const events = toEvents([...run(1, { swap: "approved" }), ...run(2, { swap: "none" })]);
    const newest = pickCoalition(events);
    expect(newest.all).toHaveLength(2);
    expect(newest.chosen?.coalitionId).toBe(`0x${"2".padStart(64, "0")}`);
    const first = pickCoalition(events, { id: `0x${"1".padStart(64, "0")}` });
    expect(first.chosen?.coalitionId).toBe(`0x${"1".padStart(64, "0")}`);
    expect(pickCoalition([]).chosen).toBeNull();
  });

  it("never falls back to another run when the requested id is unknown", () => {
    const events = toEvents([...run(1, { swap: "approved" }), ...run(2, { swap: "none" })]);
    const missing = pickCoalition(events, { id: `0x${"9".padStart(64, "0")}` });
    expect(missing.chosen).toBeNull();
    expect(missing.notFound).toBe(true);
    expect(missing.all).toHaveLength(2);
    const upper = pickCoalition(events, { id: `0x${"1".padStart(64, "0")}`.toUpperCase().replace("0X", "0x") });
    expect(upper.chosen?.coalitionId).toBe(`0x${"1".padStart(64, "0")}`);
  });

  it("builds the coalition and agents from HCS actors and public IDs", () => {
    const { chosen } = pickCoalition(toEvents(run(1, { swap: "approved" })));
    const c = toCoalition(chosen!, PUB);
    expect(c.skuId).toBe("MKT-DATA-1K");
    expect(c.state).toBe(CoalitionState.Ready);
    expect(c.members.map((m) => m.ensName)).toEqual(buyers);
    expect(c.members.every((m) => m.deposited && m.shareTinybar === 420_000_000n)).toBe(true);
    expect(c.members[0]!.evmAddress).toBe(PUB["buyer-a"]!.evm);
    expect(c.underwriter.ensName).toBe("underwriter.pactdemo.eth");
    expect(c.collateralTinybar).toBe(1_300_000_000n);
    expect(c.economics?.netSavingsUsdc).toBe(4_800_000n);

    const agents = toAgents(chosen!, PUB);
    expect(agents.map((a) => a.role)).toEqual(["buyer", "buyer", "buyer", "supplier", "underwriter", "treasury"]);
    expect(agents.find((a) => a.role === "treasury")?.hederaAccountId).toBe("0.0.106");
    expect(agents.every((a) => a.resolvedFromEns === false)).toBe(true); // honest until F4
  });

  it("keeps quotes, origin and the feed in order", () => {
    const { chosen } = pickCoalition(toEvents(run(1, { swap: "approved" })));
    const quotes = toQuotes(chosen!);
    expect(quotes.filter((q) => q.kind === "baseline")).toHaveLength(3);
    expect(quotes.every((q) => q.origin === "simulated")).toBe(true);
    const feed = toFeed(chosen!);
    expect(feed.map((f) => f.sequenceNumber)).toEqual([...feed.map((f) => f.sequenceNumber)].sort((a, b) => a - b));
  });

  it("turns the swap decision into the five-row guardrail table", () => {
    const ok = toSwapDecision(pickCoalition(toEvents(run(1, { swap: "approved" }))).chosen!)!;
    expect(ok.guardrails.ok).toBe(true);
    expect(ok.guardrails.checks.map((c) => c.name)).toEqual(["slippage", "quoteAge", "minSavings", "reserve", "amountLimit"]);
    expect(ok.guardrails.checks[0]!.detail).toBe("38 bps <= 100 bps max");
    expect(ok.quote.amountInTinybar).toBe(1_236_000_000n);

    const bad = toSwapDecision(pickCoalition(toEvents(run(1, { swap: "rejected" }))).chosen!)!;
    expect(bad.guardrails.ok).toBe(false);
    expect(bad.guardrails.failures).toEqual(["slippage"]);
    expect(bad.guardrails.checks.find((c) => c.name === "slippage")?.ok).toBe(false);

    expect(toSwapDecision(pickCoalition(toEvents(run(1, { swap: "none" }))).chosen!)).toBeNull();
  });

  it("maps the topic read to honest source states", () => {
    const base = { topicId: "0.0.1", error: null, updatedAt: 1 };
    expect(selectLive({ ...base, envelopes: null }, null).status.kind).toBe("loading");
    expect(selectLive({ ...base, envelopes: null, error: "HTTP 503" }, null).status).toEqual({ kind: "unavailable", reason: "error", detail: "HTTP 503" });
    expect(selectLive({ ...base, topicId: "", envelopes: null }, null).status).toEqual({ kind: "unavailable", reason: "no-topic" });
    expect(selectLive({ ...base, envelopes: [] }, null).status.kind).toBe("empty");
    const missing = selectLive({ ...base, envelopes: run(1, { swap: "approved" }) }, `0x${"9".padStart(64, "0")}`);
    expect(missing.status.kind).toBe("not-found");
    expect(missing.coalition).toBeNull();
    const stale = selectLive({ ...base, envelopes: run(1, { swap: "approved" }), error: "timeout" }, null);
    expect(stale.status).toMatchObject({ kind: "live", refreshError: "timeout" });
    expect(stale.coalition).not.toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { listCoalitions, type HcsMessage, type Hex32, type Origin, type ProjectedEvent } from "@pact/core";
import { decisionView, receiptJson, receiptOf, replayStages } from "./replay";

const t0 = 1_765_000_000_000;
const tx = (n: number) => `0x${n.toString(16).padStart(64, "0")}`;
const buyers = ["buyer-a.pactdemo.eth", "buyer-b.pactdemo.eth", "buyer-c.pactdemo.eth"];
type Ev<M = HcsMessage> = M extends HcsMessage ? Pick<M, "type" | "actor" | "data"> & { origin?: Origin } : never;

function run(end: "settled" | "breach" | "expired" | "blocked"): ProjectedEvent[] {
  const coalitionId: Hex32 = `0x${"ab".repeat(32)}`;
  const out: ProjectedEvent[] = [];
  const add = (e: Ev) => {
    const seq = out.length + 1;
    out.push({ seq, consensusTimestamp: `1765000000.${seq}`, message: { ...e, v: 1, coalitionId, correlationId: "r", ts: t0 + seq, origin: e.origin ?? "real" } as HcsMessage });
  };
  for (const b of buyers) {
    add({ type: "INTENT", actor: b, data: { skuId: "MKT-DATA-1K", lots: 1, maxBudgetUsdc: 10_000_000n } });
    add({ type: "BASELINE_QUOTE", actor: "supplier.pactdemo.eth", origin: "simulated", data: { quoteId: `b-${b}`, forBuyer: b, priceUsdc: 10_000_000n, expiresAt: t0 + 9e6 } });
  }
  add({ type: "COALITION_QUOTE", actor: "supplier.pactdemo.eth", origin: "simulated", data: { quoteId: "g", lots: 3, priceUsdc: 24_000_000n, expiresAt: t0 + 9e6 } });
  add({ type: "ECON_CHECK", actor: "orchestrator.pactdemo.eth", data: { baselineTotalUsdc: 30_000_000n, coalitionCostUsdc: 24_686_001n, netSavingsUsdc: 5_313_999n, minSavingsUsdc: 2_000_000n, pass: true } });
  add({ type: "COALITION_CREATED", actor: "orchestrator.pactdemo.eth", data: { escrow: `0x${"1".repeat(40)}`, txId: tx(1), fundingDeadline: t0 + 1e6, deliveryDeadline: t0 + 2e6 } });
  const payers = end === "expired" ? buyers.slice(0, 2) : buyers;
  payers.forEach((b, i) => add({ type: "DEPOSIT", actor: b, data: { amountTinybar: 420_000_000n, txId: tx(10 + i) } }));
  if (end === "expired") {
    add({ type: "EXPIRED", actor: "orchestrator.pactdemo.eth", data: { refundedTinybar: 840_000_000n, txId: tx(90) } });
    return out;
  }
  add({ type: "UNDERWRITE", actor: "underwriter.pactdemo.eth", data: { collateralTinybar: 1_300_000_000n, feeTinybar: 50_000_000n, txId: tx(20) } });
  add({ type: "AI_PROPOSAL", actor: "treasury.pactdemo.eth", data: { decision: "treasury_swap", proposal: "swap", rationale: "Savings clear the floor.", model: "gemini-2.5-flash", rulesPass: end !== "blocked", executed: end !== "blocked" } });
  add({ type: "SWAP_DECISION", actor: "treasury.pactdemo.eth", data: { approved: end !== "blocked", amountInTinybar: 1_236_000_000n, expectedOutUsdc: 24_000_000n, slippageBps: end === "blocked" ? 140 : 38, quoteAgeMs: 4200, failures: end === "blocked" ? ["slippage"] : [] } });
  if (end === "blocked") return out;
  add({ type: "SWAP_RESULT", actor: "treasury.pactdemo.eth", data: { amountInTinybar: 1_230_000_000n, amountOutUsdc: 24_000_000n, txId: tx(30) } });
  add({ type: "SUPPLIER_PAID", actor: "treasury.pactdemo.eth", data: { amountUsdc: 24_000_000n, txId: tx(31) } });
  if (end === "breach") {
    add({ type: "BREACH", actor: "buyer-a.pactdemo.eth", data: { slashedTinybar: 1_300_000_000n, txId: tx(91) } });
    return out;
  }
  add({ type: "DELIVERY_COMMIT", actor: "supplier.pactdemo.eth", origin: "simulated", data: { hash: `0x${"d".repeat(64)}`, txId: tx(32) } });
  buyers.forEach((b, i) => add({ type: "RECEIPT", actor: b, data: { hashMatches: true, txId: tx(40 + i) } }));
  add({ type: "SETTLED", actor: "orchestrator.pactdemo.eth", data: { txId: tx(50) } });
  return out;
}

const project = (events: ProjectedEvent[]) => listCoalitions(events, { topicId: "0.0.1" })[0]!;

describe("replay stages", () => {
  it("maps a settled run to five complete stages with real evidence links", () => {
    const stages = replayStages(project(run("settled")));
    expect(stages.map((s) => s.key)).toEqual(["match", "quote", "fund", "deliver", "settle"]);
    expect(stages.every((s) => s.done)).toBe(true);
    expect(stages[4]!.tone).toBe("ok");
    expect(stages[3]!.evidence.map((e) => e.label)).toContain("View supplier payment on HashScan");
    expect(stages[3]!.evidence.find((e) => e.label === "View supplier payment on HashScan")!.href).toBe(`https://hashscan.io/testnet/transaction/${tx(31)}`);
    expect(stages[1]!.facts.find((f) => f.label.startsWith("Supplier group price"))!.origin).toBe("simulated");
  });

  it("keeps the same result when events arrive out of order or twice", () => {
    const events = run("settled");
    const shuffled = [...events].reverse().concat(events.slice(0, 3));
    expect(replayStages(project(shuffled))).toEqual(replayStages(project(events)));
  });

  it("branches breach and expiry instead of showing a settlement", () => {
    const breach = replayStages(project(run("breach")));
    expect(breach[4]).toMatchObject({ title: "Breached", tone: "breach" });
    expect(breach[3]!.done).toBe(false);
    const expired = replayStages(project(run("expired")));
    expect(expired[4]).toMatchObject({ title: "Expired", tone: "expired" });
    expect(expired[2]!.done).toBe(false);
  });

  it("leaves an incomplete run incomplete", () => {
    const stages = replayStages(project(run("settled").slice(0, 8)));
    expect(stages.map((s) => s.done)).toEqual([true, true, false, false, false]);
    expect(stages[4]!.tone).toBe("pending");
  });
});

describe("decision view", () => {
  it("shows the model proposal separately from the rule result", () => {
    const d = decisionView(project(run("settled")))!;
    expect(d.action).toBe("Proceed");
    expect(d.model).toMatchObject({ name: "gemini-2.5-flash", proposal: "swap" });
    expect(d.rules.find((r) => r.name === "reserve")!.observed).toBe("balance not recorded");
    expect(d.execution.every((s) => s.status === "done")).toBe(true);
  });

  it("explains a blocked swap with observed value and limit, and never reaches execution", () => {
    const d = decisionView(project(run("blocked")))!;
    expect(d.action).toBe("Reject");
    const slip = d.rules.find((r) => r.name === "slippage")!;
    expect(slip).toMatchObject({ observed: "140 bps", status: "fail" });
    expect(d.execution.slice(2).every((s) => s.status === "not-reached")).toBe(true);
    expect(d.swapTx).toBeNull();
  });
});

describe("receipt", () => {
  it("keeps every amount on its own recorded field and splits the all-in cost exactly", () => {
    const r = receiptOf(project(run("settled")));
    expect(r.baselineUsdc).toBe(30_000_000n);
    expect(r.allInUsdc).toBe(24_686_001n);
    expect(r.feesUsdc).toBe(686_001n);
    expect(r.netSavingsUsdc).toBe(5_313_999n);
    expect(r.savingsRealized).toBe(true);
    expect(r.buyers.reduce((s, b) => s + (b.shareUsdc ?? 0n), 0n)).toBe(24_686_001n);
    expect(r.buyers.every((b) => b.receipt === "confirmed")).toBe(true);
  });

  it("never counts savings as realized for breach or expiry", () => {
    expect(receiptOf(project(run("breach")))).toMatchObject({ savingsRealized: false, compensationTinybar: 1_300_000_000n });
    expect(receiptOf(project(run("expired")))).toMatchObject({ savingsRealized: false, refundTinybar: 840_000_000n });
  });

  it("exports base units with decimals and the full coalition id", () => {
    const json = JSON.parse(receiptJson(receiptOf(project(run("settled"))), { topicId: "0.0.1", escrow: null }));
    expect(json.coalitionId).toBe(`0x${"ab".repeat(32)}`);
    expect(json.amounts.netSavings).toEqual({ baseUnits: "5313999", decimals: 6, token: "USDC" });
    expect(json.network).toBe("hedera-testnet");
  });
});

describe("actor names", () => {
  it("names agents by ENS label and web buyers by a short wallet address", async () => {
    const { nice } = await import("./replay");
    expect(nice("buyer-b.pactdemo.eth")).toBe("Buyer B");
    expect(nice("treasury.pactdemo.eth")).toBe("Treasury");
    expect(nice("0x1234567890abcdef1234567890abcdef12345678")).toBe("Wallet 0x1234…5678");
  });
});

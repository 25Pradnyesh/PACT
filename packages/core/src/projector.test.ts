import { describe, expect, it } from "vitest";
import {
  CoalitionState,
  groupByCoalition,
  listCoalitions,
  projectCoalition,
  type CoalitionProjection,
  type HcsMessage,
  type Hex32,
  type Origin,
  type ProjectedEvent,
} from "./index";

const escrow = `0x${"1".repeat(40)}`;
const topicId = "0.0.42";
const hashScan = "https://hashscan.io/testnet";
const deliveryHash = `0x${"ab".repeat(32)}`;
const t0 = 1_765_000_000_000;
const buyers = ["buyer-a.eth", "buyer-b.eth", "buyer-c.eth"] as const;
const shares = [400n, 410n, 420n] as const;
const treasury = "treasury.eth";
const supplier = "supplier.eth";
const underwriter = "underwriter.eth";
const orchestrator = "orchestrator.eth";
const collateral = 1_100n;
const fee = 30n;
const decision = {
  amountInTinybar: 1_200n,
  expectedOutUsdc: 24_040_000n,
  slippageBps: 42,
  quoteAgeMs: 250,
};

type FixtureEvent<M = HcsMessage> = M extends HcsMessage
  ? Pick<M, "type" | "actor" | "data"> & { origin?: Origin }
  : never;

function scenario(kind: "success" | "breach" | "expiry" | "rejected", order: number) {
  const coalitionId: Hex32 = `0x${order.toString(16).padStart(64, "0")}`;
  const startedAt = t0 + order * 10;
  const events: ProjectedEvent[] = [];
  const add = (event: FixtureEvent) => {
    const seq = order * 100 + events.length + 1;
    const ts = startedAt + events.length;
    const message: HcsMessage = { ...event, v: 1, coalitionId, correlationId: kind, ts, origin: event.origin ?? "real" };
    events.push({ seq, consensusTimestamp: `1765000000.${String(seq).padStart(9, "0")}`, message });
  };

  for (const buyer of buyers) {
    add({ type: "INTENT", actor: buyer, data: { skuId: "MKT-DATA-1K", lots: 1, maxBudgetUsdc: 10_000_000n } });
    add({ type: "BASELINE_QUOTE", actor: supplier, origin: "simulated", data: {
      quoteId: `baseline-${buyer}`, forBuyer: buyer, priceUsdc: 10_000_000n, expiresAt: t0 + 1000,
    } });
  }
  add({ type: "COALITION_QUOTE", actor: supplier, origin: "simulated", data: {
    quoteId: "volume", lots: 3, priceUsdc: 24_000_000n, expiresAt: t0 + 1000,
  } });
  add({ type: "ECON_CHECK", actor: orchestrator, data: {
    baselineTotalUsdc: 30_000_000n, coalitionCostUsdc: 25_000_000n,
    netSavingsUsdc: 5_000_000n, minSavingsUsdc: 1_000_000n, pass: true,
  } });
  add({ type: "COALITION_CREATED", actor: orchestrator, data: {
    escrow, txId: "create-tx", fundingDeadline: t0 + 1000, deliveryDeadline: t0 + 2000,
  } });
  add({ type: "UNDERWRITE", actor: underwriter, data: { collateralTinybar: collateral, feeTinybar: fee, txId: "underwrite-tx" } });
  const depositOrder = kind === "expiry" ? [1, 0] as const : [1, 0, 2] as const;
  for (const index of depositOrder) {
    const buyer = buyers[index];
    add({ type: "DEPOSIT", actor: buyer, data: { amountTinybar: shares[index], txId: `deposit-${buyer}` } });
  }

  if (kind !== "expiry") {
    const approved = kind !== "rejected";
    add({ type: "SWAP_DECISION", actor: treasury, data: {
      ...decision, approved, failures: approved ? [] : ["slippage", "reserve"],
    } });
  }
  if (kind === "success" || kind === "breach") {
    add({ type: "SWAP_RESULT", actor: treasury, data: { amountInTinybar: 1_200n, amountOutUsdc: 24_040_000n, txId: "swap-tx" } });
    add({ type: "SUPPLIER_PAID", actor: treasury, data: { amountUsdc: 24_000_000n, txId: "0.0.42@1765000000.1" } });
  }

  switch (kind) {
    case "success":
      add({ type: "DELIVERY_COMMIT", actor: supplier, origin: "simulated", data: { hash: deliveryHash, txId: "commit-tx" } });
      for (const buyer of buyers) {
        add({ type: "RECEIPT", actor: buyer, data: { hashMatches: true, txId: `receipt-${buyer}` } });
      }
      add({ type: "SETTLED", actor: orchestrator, data: { txId: null } });
      break;
    case "breach":
      add({ type: "BREACH", actor: orchestrator, data: { slashedTinybar: 1_130n, txId: "breach-tx" } });
      break;
    case "expiry":
    case "rejected":
      add({ type: "EXPIRED", actor: orchestrator, data: {
        refundedTinybar: kind === "expiry" ? 1_910n : 2_330n, txId: "expiry-tx",
      } });
      break;
  }
  add({ type: "DISSOLVED", actor: orchestrator, data: {} });
  return { coalitionId, events, startedAt };
}

function sumLedger(
  projection: CoalitionProjection,
  unit: "tinybar" | "usdc",
  direction: "in" | "out",
): bigint {
  return projection.ledger
    .filter((entry) => entry.unit === unit && entry.direction === direction)
    .reduce((sum, entry) => sum + entry.amount, 0n);
}

describe("coalition projector", () => {
  it("replays a complete run in sequence order and ignores duplicate sequences", () => {
    const { coalitionId, events, startedAt } = scenario("success", 1);
    const reversed = [...events].reverse();
    const input = [events.find(({ message }) => message.type === "DEPOSIT")!, ...reversed];
    const result = projectCoalition(input, { topicId });

    expect(result).toMatchObject({
      coalitionId, state: CoalitionState.Settled, outcome: "settled", dissolved: true,
      correlationId: "success", startedAt, updatedAt: startedAt + events.length - 1,
      baselinesUsdc: buyers.map((buyer) => ({ buyer, priceUsdc: 10_000_000n })),
      coalitionQuoteUsdc: 24_000_000n,
      deliveryHash,
      underwriting: { collateralTinybar: collateral, feeTinybar: fee, txId: "underwrite-tx" },
      swapDecisions: [{ ...decision, approved: true, failures: [] }],
      swap: { amountInTinybar: 1_200n, amountOutUsdc: 24_040_000n, txId: "swap-tx" },
      supplierPaid: { amountUsdc: 24_000_000n, txId: "0.0.42@1765000000.1" },
      receipts: buyers.map((buyer) => ({ buyer, hashMatches: true, txId: `receipt-${buyer}` })),
    });
    expect(result.economics).toEqual({
      baselineTotalUsdc: 30_000_000n, coalitionCostUsdc: 25_000_000n, netSavingsUsdc: 5_000_000n, pass: true,
    });
    expect(result.deposits).toHaveLength(3);
    expect(result.events).toEqual(events);
    expect(input.slice(1)).toEqual(reversed);
    expect(sumLedger(result, "tinybar", "out")).toBe(3_530n);
    expect(sumLedger(result, "tinybar", "in")).toBe(1_130n);
    expect(sumLedger(result, "usdc", "out")).toBe(24_000_000n);
    expect(sumLedger(result, "usdc", "in")).toBe(24_040_000n);
    expect(result.ledger).toHaveLength(8);
    expect(result.ledger).toContainEqual(expect.objectContaining({
      account: underwriter, direction: "in", amount: collateral + fee, origin: "real", txId: null,
    }));
    expect(result.evidence).toHaveLength(14);
    expect(result.evidence).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: "contract", value: escrow, href: `${hashScan}/contract/${escrow}` }),
      expect.objectContaining({ kind: "hcs", value: topicId, href: `${hashScan}/topic/${topicId}` }),
      expect.objectContaining({ kind: "swap", value: "swap-tx", href: `${hashScan}/transaction/swap-tx`, origin: "real" }),
      expect.objectContaining({ value: deliveryHash, href: `${hashScan}/transaction/commit-tx`, origin: "simulated" }),
    ]));
  });

  it("tracks intermediate states and requires three distinct buyers plus underwriting for Ready", () => {
    const { events } = scenario("success", 1);
    const through = (type: HcsMessage["type"]) => events.slice(0, events.findIndex(({ message }) => message.type === type) + 1);
    expect(projectCoalition(through("ECON_CHECK"), { escrowAddress: escrow }).state).toBe(CoalitionState.None);
    expect(projectCoalition(through("COALITION_CREATED")).state).toBe(CoalitionState.Proposed);
    expect(projectCoalition(through("DEPOSIT")).state).toBe(CoalitionState.Proposed);
    const funded = through("SWAP_DECISION");
    expect(projectCoalition(funded).state).toBe(CoalitionState.Ready);
    expect(projectCoalition(funded.filter(({ message }) => message.type !== "UNDERWRITE")).state).toBe(CoalitionState.Proposed);
    const repeatedBuyer = funded.map((event) => event.message.type === "DEPOSIT"
      ? { ...event, message: { ...event.message, actor: buyers[0] } }
      : event);
    expect(projectCoalition(repeatedBuyer).state).toBe(CoalitionState.Proposed);
    expect(projectCoalition(through("SWAP_RESULT")).state).toBe(CoalitionState.Executing);
    expect(projectCoalition(through("DELIVERY_COMMIT")).state).toBe(CoalitionState.Delivered);
  });

  it("allocates a breach payout pro rata and assigns rounding in intent order", () => {
    const result = projectCoalition(scenario("breach", 2).events, { topicId });
    expect(result).toMatchObject({ state: CoalitionState.Breached, outcome: "breached", dissolved: true, deliveryHash: null });
    expect(sumLedger(result, "tinybar", "out")).toBe(3_530n);
    expect(sumLedger(result, "tinybar", "in")).toBe(1_130n);
    expect(result.ledger.filter((row) => row.txId === "breach-tx").map(({ account, amount }) => [account, amount])).toEqual([
      [buyers[0], 368n], [buyers[1], 377n], [buyers[2], 385n],
    ]);
    expect(result.evidence).toHaveLength(10);
  });

  it("refunds the funded buyers and collateral on expiry", () => {
    const result = projectCoalition(scenario("expiry", 3).events, { topicId });
    expect(result).toMatchObject({ state: CoalitionState.Expired, outcome: "expired", dissolved: true, swap: null });
    expect(sumLedger(result, "tinybar", "out")).toBe(1_910n);
    expect(sumLedger(result, "tinybar", "in")).toBe(1_910n);
    expect(result.ledger.filter((row) => row.txId === "expiry-tx").map(({ account, amount }) => [account, amount])).toEqual([
      [buyers[1], shares[1]], [buyers[0], shares[0]], [underwriter, collateral],
    ]);
    expect(result.evidence).toHaveLength(7);
  });

  it("keeps a rejected swap decision and records only funding and refunds", () => {
    const result = projectCoalition(scenario("rejected", 4).events, { topicId });
    expect(result).toMatchObject({
      state: CoalitionState.Expired, outcome: "expired", swap: null, supplierPaid: null,
      swapDecisions: [{ ...decision, approved: false, failures: ["slippage", "reserve"] }],
    });
    expect(sumLedger(result, "tinybar", "out")).toBe(2_330n);
    expect(sumLedger(result, "tinybar", "in")).toBe(2_330n);
    expect(result.ledger).toHaveLength(8);
    expect(result.evidence).toHaveLength(8);
  });

  it("uses the reported totals when the HCS slice cannot attribute each payout", () => {
    const expiry = scenario("rejected", 4).events.filter(({ message }) => message.type !== "UNDERWRITE");
    const breach = scenario("breach", 2).events.filter(({ message }) => message.type !== "DEPOSIT");
    expect(projectCoalition(expiry).ledger.filter((row) => row.txId === "expiry-tx")).toEqual([
      expect.objectContaining({ amount: 2_330n, direction: "in", txId: "expiry-tx" }),
    ]);
    expect(projectCoalition(breach).ledger.filter((row) => row.txId === "breach-tx")).toEqual([
      expect.objectContaining({ amount: 1_130n, direction: "in", txId: "breach-tx" }),
    ]);
  });

  it("groups shuffled events and lists coalitions by newest start time", () => {
    const runs = [scenario("success", 1), scenario("breach", 2), scenario("expiry", 3), scenario("rejected", 4)];
    const events = runs.flatMap((run) => run.events);
    const shuffled = [...events].reverse();
    const grouped = groupByCoalition([...shuffled, events[0]!]);
    for (const run of runs) expect(grouped.get(run.coalitionId)).toEqual(run.events);
    expect(listCoalitions(shuffled, { topicId }).map(({ coalitionId }) => coalitionId)).toEqual(
      [...runs].reverse().map(({ coalitionId }) => coalitionId),
    );
    expect(listCoalitions([])).toEqual([]);
    expect(() => projectCoalition([])).toThrow(/exactly one coalition/);
    expect(() => projectCoalition(shuffled)).toThrow(/exactly one coalition/);
  });
});

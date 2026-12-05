import { allocate } from "./allocation";
import type { HcsMessage } from "./hcsSchema";
import {
  CoalitionState,
  type EconomicsResult,
  type EvidenceItem,
  type GuardrailName,
  type Hex32,
  type LedgerEntry,
  type LedgerUnit,
  type TimestampMs,
} from "./types";

export interface ProjectedEvent {
  seq: number;
  consensusTimestamp: string;
  message: HcsMessage;
}

export interface CoalitionProjection {
  coalitionId: Hex32;
  state: CoalitionState;
  correlationId: string;
  startedAt: TimestampMs;
  updatedAt: TimestampMs;
  baselinesUsdc: { buyer: string; priceUsdc: bigint }[];
  coalitionQuoteUsdc: bigint | null;
  economics: EconomicsResult | null;
  deposits: { buyer: string; amountTinybar: bigint; txId: string | null }[];
  underwriting: { collateralTinybar: bigint; feeTinybar: bigint; txId: string | null } | null;
  swapDecisions: {
    approved: boolean;
    amountInTinybar: bigint;
    expectedOutUsdc: bigint;
    slippageBps: number;
    quoteAgeMs: number;
    failures: GuardrailName[];
  }[];
  swap: { amountInTinybar: bigint; amountOutUsdc: bigint; txId: string | null } | null;
  supplierPaid: { amountUsdc: bigint; txId: string | null } | null;
  deliveryHash: Hex32 | null;
  receipts: { buyer: string; hashMatches: boolean; txId: string | null }[];
  outcome: "settled" | "breached" | "expired" | null;
  dissolved: boolean;
  ledger: LedgerEntry[];
  evidence: EvidenceItem[];
  events: ProjectedEvent[];
}

interface ProjectorOptions {
  escrowAddress?: string;
  topicId?: string;
}

const hashScan = "https://hashscan.io/testnet";
const buyerCount = 3;

function orderedEvents(events: ProjectedEvent[]): ProjectedEvent[] {
  const bySequence = new Map<number, ProjectedEvent>();
  for (const event of events) {
    if (!bySequence.has(event.seq)) bySequence.set(event.seq, event);
  }
  return [...bySequence.values()].sort((a, b) => a.seq - b.seq);
}

export function groupByCoalition(events: ProjectedEvent[]): Map<Hex32, ProjectedEvent[]> {
  const groups = new Map<Hex32, ProjectedEvent[]>();
  for (const event of orderedEvents(events)) {
    // The HCS schema validates hex strings but infers the plain string type.
    const coalitionId = event.message.coalitionId as Hex32;
    const group = groups.get(coalitionId);
    if (group) group.push(event);
    else groups.set(coalitionId, [event]);
  }
  return groups;
}

/** Project a single coalition from a nonempty slice of the HCS topic. */
export function projectCoalition(
  events: ProjectedEvent[],
  opts: ProjectorOptions = {},
): CoalitionProjection {
  const groups = groupByCoalition(events);
  const group = groups.values().next().value;
  if (groups.size !== 1 || !group) {
    throw new Error("projectCoalition requires events for exactly one coalition");
  }
  return projectOrderedCoalition(group, opts);
}

function projectOrderedCoalition(
  events: ProjectedEvent[],
  opts: ProjectorOptions,
): CoalitionProjection {
  const first = events[0]!;
  const last = events[events.length - 1]!;
  const coalitionId = first.message.coalitionId as Hex32;
  const creation = events.map(({ message }) => message).find((message) => message.type === "COALITION_CREATED");
  const escrowAddress = creation?.data.escrow ?? opts.escrowAddress;
  const escrow = escrowAddress ?? "PactEscrow";
  const projection: CoalitionProjection = {
    coalitionId,
    state: CoalitionState.None,
    correlationId: first.message.correlationId,
    startedAt: first.message.ts,
    updatedAt: last.message.ts,
    baselinesUsdc: [],
    coalitionQuoteUsdc: null,
    economics: null,
    deposits: [],
    underwriting: null,
    swapDecisions: [],
    swap: null,
    supplierPaid: null,
    deliveryHash: null,
    receipts: [],
    outcome: null,
    dissolved: false,
    ledger: [],
    evidence: [],
    events,
  };

  if (escrowAddress) {
    projection.evidence.push({
      kind: "contract",
      label: "PactEscrow contract",
      value: escrowAddress,
      href: `${hashScan}/contract/${escrowAddress}`,
      origin: creation?.origin ?? "real",
    });
  }
  if (opts.topicId) {
    projection.evidence.push({
      kind: "hcs",
      label: `HCS evidence topic (sequences ${first.seq}–${last.seq})`,
      value: opts.topicId,
      href: `${hashScan}/topic/${opts.topicId}`,
      origin: "real",
    });
  }

  const baselines = new Map<string, bigint>();
  const deposits = new Map<string, CoalitionProjection["deposits"][number]>();
  const intentBuyers = new Set<string>();
  let underwriter: string | null = null;
  let supplier = "Supplier";

  for (const { seq, message } of events) {
    const { actor, data, origin, ts, type } = message;
    const txId = "txId" in data ? data.txId : null;
    const txHref = txId ? `${hashScan}/transaction/${txId}` : null;
    if (txId) {
      projection.evidence.push({
        kind: type === "SWAP_RESULT" ? "swap" : "tx",
        label: `${type.toLowerCase().replaceAll("_", " ")} transaction (sequence ${seq})`,
        value: txId,
        href: txHref,
        origin,
      });
    }

    let ledgerIndex = 0;
    function addLedger(
      account: string,
      direction: LedgerEntry["direction"],
      amount: bigint,
      counterparty: string,
      memo: string,
      unit: LedgerUnit = "tinybar",
    ) {
      if (amount === 0n) return;
      projection.ledger.push({
        id: `${coalitionId}:${seq}:${ledgerIndex++}`,
        coalitionId, ts, account, direction, amount, unit, counterparty, memo, origin, txId,
      });
    }

    switch (type) {
      case "INTENT":
        intentBuyers.add(actor);
        break;
      case "BASELINE_QUOTE":
        baselines.set(data.forBuyer, data.priceUsdc);
        supplier = actor;
        break;
      case "COALITION_QUOTE":
        projection.coalitionQuoteUsdc = data.priceUsdc;
        supplier = actor;
        break;
      case "ECON_CHECK": {
        const { baselineTotalUsdc, coalitionCostUsdc, netSavingsUsdc, pass } = data;
        projection.economics = { baselineTotalUsdc, coalitionCostUsdc, netSavingsUsdc, pass };
        break;
      }
      case "COALITION_CREATED":
        projection.state = CoalitionState.Proposed;
        break;
      case "DEPOSIT":
        if (!deposits.has(actor)) {
          deposits.set(actor, { buyer: actor, ...data });
          addLedger(actor, "out", data.amountTinybar, escrow, "Buyer deposit");
        }
        break;
      case "UNDERWRITE":
        projection.underwriting = { ...data };
        underwriter = actor;
        addLedger(actor, "out", data.collateralTinybar, escrow, "Underwriter collateral");
        break;
      case "SWAP_DECISION":
        projection.swapDecisions.push({ ...data, failures: [...data.failures] });
        break;
      case "SWAP_RESULT":
        projection.state = CoalitionState.Executing;
        projection.swap = { ...data };
        addLedger(actor, "out", data.amountInTinybar, "SaucerSwap", "Swap input");
        addLedger(actor, "in", data.amountOutUsdc, "SaucerSwap", "Swap output", "usdc");
        break;
      case "SUPPLIER_PAID":
        projection.supplierPaid = { ...data };
        addLedger(actor, "out", data.amountUsdc, supplier, "Supplier payment", "usdc");
        break;
      case "DELIVERY_COMMIT":
        projection.state = CoalitionState.Delivered;
        projection.deliveryHash = data.hash as Hex32;
        projection.evidence.push({
          kind: "contract",
          label: "Committed delivery hash",
          value: data.hash,
          href: txHref,
          origin,
        });
        break;
      case "RECEIPT":
        projection.receipts.push({ buyer: actor, ...data });
        break;
      case "SETTLED":
        projection.state = CoalitionState.Settled;
        projection.outcome = "settled";
        if (underwriter && projection.underwriting) {
          const { collateralTinybar, feeTinybar } = projection.underwriting;
          addLedger(underwriter, "in", collateralTinybar + feeTinybar, escrow, "Collateral and fee paid on settlement");
        }
        break;
      case "BREACH": {
        projection.state = CoalitionState.Breached;
        projection.outcome = "breached";
        // The runner submits the contract buyer array in intent order.
        const buyers = [...new Set([...intentBuyers, ...baselines.keys(), ...deposits.keys()])]
          .filter((buyer) => deposits.has(buyer));
        const shares = buyers.map((buyer) => deposits.get(buyer)!.amountTinybar);
        if (shares.length === buyerCount && shares.every((share) => share > 0n) && data.slashedTinybar >= 0n) {
          const payouts = allocate(data.slashedTinybar, shares);
          buyers.forEach((buyer, i) => addLedger(buyer, "in", payouts[i]!, escrow, "Breach payout"));
        } else {
          addLedger("Buyers", "in", data.slashedTinybar, escrow, "Breach payout");
        }
        break;
      }
      case "EXPIRED": {
        projection.state = CoalitionState.Expired;
        projection.outcome = "expired";
        const collateral = projection.underwriting?.collateralTinybar ?? 0n;
        const funded = [...deposits.values()].reduce((sum, deposit) => sum + deposit.amountTinybar, collateral);
        // A partial log or a post-execution abort may report only an aggregate.
        if (funded === data.refundedTinybar) {
          for (const { buyer, amountTinybar } of deposits.values()) {
            addLedger(buyer, "in", amountTinybar, escrow, "Buyer deposit refunded on expiry");
          }
          if (underwriter) addLedger(underwriter, "in", collateral, escrow, "Collateral returned on expiry");
        } else {
          addLedger("Coalition", "in", data.refundedTinybar, "Refund source", "Reported expiry refund");
        }
        break;
      }
      case "DISSOLVED":
        projection.dissolved = true;
        break;
    }

    if (projection.state === CoalitionState.Proposed && deposits.size === buyerCount && projection.underwriting) {
      projection.state = CoalitionState.Ready;
    }
  }

  if (!creation) projection.state = CoalitionState.None;
  projection.baselinesUsdc = [...baselines].map(([buyer, priceUsdc]) => ({ buyer, priceUsdc }));
  projection.deposits = [...deposits.values()];
  return projection;
}

/** Order by the first HCS message's application timestamp, then by its sequence. */
export function listCoalitions(events: ProjectedEvent[], opts: ProjectorOptions = {}): CoalitionProjection[] {
  return [...groupByCoalition(events).values()]
    .map((group) => projectOrderedCoalition(group, opts))
    .sort((a, b) => b.startedAt - a.startedAt || b.events[0]!.seq - a.events[0]!.seq);
}

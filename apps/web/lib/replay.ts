import { allocate, TREASURY_POLICY, type CoalitionProjection, type HcsMessage, type Origin, type SwapFailure } from "@pact/core";
import { formatHbar, formatUsdc } from "./format";

/**
 * Turns one recorded coalition (its ordered HCS events) into what the public replay, decision view
 * and receipt show. Pure and evidence-led: a stage is complete only when its events are on record,
 * and a value that is not on record stays null rather than being invented.
 */

const HASHSCAN = "https://hashscan.io/testnet";
const txUrl = (txId: string) => `${HASHSCAN}/transaction/${txId}`;

export type StageKey = "match" | "quote" | "fund" | "deliver" | "settle";

export interface Fact {
  label: string;
  value: string;
  /** Exact value (full precision) for a tooltip or export. */
  exact?: string;
  origin: Origin;
}

export interface EvidenceLink {
  label: string;
  href: string;
}

export interface Stage {
  key: StageKey;
  title: string;
  /** Who acted, in plain words. */
  actor: string;
  /** What happened, one sentence. */
  summary: string;
  facts: Fact[];
  evidence: EvidenceLink[];
  done: boolean;
  /** Terminal branch for the settle stage. */
  tone?: "ok" | "breach" | "expired" | "pending";
}

type Msg<T extends HcsMessage["type"]> = Extract<HcsMessage, { type: T }>;

function all<T extends HcsMessage["type"]>(p: CoalitionProjection, type: T): Msg<T>[] {
  return p.events.map((e) => e.message).filter((m): m is Msg<T> => m.type === type);
}
const one = <T extends HcsMessage["type"]>(p: CoalitionProjection, type: T): Msg<T> | null => all(p, type)[0] ?? null;
const last = <T extends HcsMessage["type"]>(p: CoalitionProjection, type: T): Msg<T> | null => all(p, type).at(-1) ?? null;

const label = (ens: string) => ens.split(".")[0] ?? ens;
/** A person who joined from the web: their wallet address is the HCS actor. */
export const isWalletActor = (actor: string) => /^0x[0-9a-fA-F]{40}$/.test(actor);
/** Never print a person's wallet address on a public page; agents keep their ENS names. */
export const displayActor = (actor: string) => (isWalletActor(actor) ? "Guest wallet" : actor);
/** Display name for an HCS actor: an agent's short name, or "Guest wallet" for a person on web runs. */
export const nice = (ens: string) => {
  if (isWalletActor(ens)) return "Guest wallet";
  const l = label(ens);
  return l.startsWith("buyer-") ? `Buyer ${l.slice(6).toUpperCase()}` : l.charAt(0).toUpperCase() + l.slice(1);
};

const usdc = (v: bigint, origin: Origin, name: string): Fact => ({ label: name, value: formatUsdc(v), exact: formatUsdc(v, 6), origin });
const hbar = (v: bigint, origin: Origin, name: string): Fact => ({ label: name, value: formatHbar(v), exact: formatHbar(v, 8), origin });

function link(name: string, m: { data: unknown } | null): EvidenceLink[] {
  const tx = m && typeof m.data === "object" && m.data && "txId" in m.data ? (m.data as { txId: string | null }).txId : null;
  return tx ? [{ label: name, href: txUrl(tx) }] : [];
}

export function replayStages(p: CoalitionProjection): Stage[] {
  const intents = all(p, "INTENT");
  const lots = intents.reduce((s, m) => s + m.data.lots, 0);
  const sku = intents[0]?.data.skuId ?? "unknown";

  const baselines = all(p, "BASELINE_QUOTE");
  const groupQuote = one(p, "COALITION_QUOTE");
  const econ = last(p, "ECON_CHECK");

  const created = one(p, "COALITION_CREATED");
  const deposits = all(p, "DEPOSIT");
  const uw = one(p, "UNDERWRITE");

  const decision = last(p, "SWAP_DECISION");
  const swap = one(p, "SWAP_RESULT");
  const paid = one(p, "SUPPLIER_PAID");
  const commit = one(p, "DELIVERY_COMMIT");
  const receipts = all(p, "RECEIPT");

  const settled = one(p, "SETTLED");
  const breach = one(p, "BREACH");
  const expired = one(p, "EXPIRED");

  const match: Stage = {
    key: "match",
    title: "Match",
    actor: intents.length ? intents.map((m) => nice(m.actor)).join(", ") : "Buyer agents",
    summary: intents.length
      ? `${intents.length} buyers each asked for ${sku}; together that is ${lots} ${lots === 1 ? "lot" : "lots"} in one order.`
      : "No buyer requests are on record yet.",
    facts: intents.map((m) => ({ label: `${nice(m.actor)} request`, value: `${m.data.lots} × ${m.data.skuId}, budget ${formatUsdc(m.data.maxBudgetUsdc)}`, origin: m.origin })),
    evidence: [],
    done: intents.length > 0,
  };

  const quoteFacts: Fact[] = [];
  if (econ) quoteFacts.push(usdc(econ.data.baselineTotalUsdc, econ.origin, `Buying alone, ${baselines.length || intents.length} separate quotes`));
  if (groupQuote) quoteFacts.push(usdc(groupQuote.data.priceUsdc, groupQuote.origin, `Supplier group price, ${groupQuote.data.lots} lots (simulated supplier)`));
  if (econ) {
    quoteFacts.push(usdc(econ.data.coalitionCostUsdc, econ.origin, "All-in cost: price plus underwriter fee, swap and gas"));
    quoteFacts.push(usdc(econ.data.netSavingsUsdc, econ.origin, `Net savings vs. buying alone (minimum ${formatUsdc(econ.data.minSavingsUsdc)})`));
  }
  const quote: Stage = {
    key: "quote",
    title: "Quote",
    actor: "Supplier quotes; the orchestrator checks the maths",
    summary: econ
      ? econ.data.pass
        ? `The group price beats buying alone by ${formatUsdc(econ.data.netSavingsUsdc)} after every fee, so the coalition goes ahead.`
        : `Savings of ${formatUsdc(econ.data.netSavingsUsdc)} miss the ${formatUsdc(econ.data.minSavingsUsdc)} minimum, so the coalition stops here.`
      : "No economics check is on record yet.",
    facts: quoteFacts,
    evidence: [],
    done: Boolean(econ),
  };

  const fundFacts: Fact[] = deposits.map((m) => hbar(m.data.amountTinybar, m.origin, `${nice(m.actor)} deposit into escrow`));
  if (uw) {
    fundFacts.push(hbar(uw.data.collateralTinybar, uw.origin, "Underwriter collateral, held against non-delivery"));
    fundFacts.push(hbar(uw.data.feeTinybar, uw.origin, "Underwriter fee"));
  }
  const fund: Stage = {
    key: "fund",
    title: "Fund",
    actor: "Each buyer signs its own deposit; the underwriter posts collateral",
    summary: uw
      ? `${deposits.length} buyers paid HBAR into the escrow contract and the underwriter locked ${formatHbar(uw.data.collateralTinybar)} as collateral.`
      : `${deposits.length} of ${intents.length || 3} buyers have paid in; no collateral is on record yet.`,
    facts: fundFacts,
    evidence: [
      ...link("View escrow creation on HashScan", created),
      ...deposits.flatMap((m) => link(`View ${nice(m.actor)} deposit on HashScan`, m)),
      ...link("View collateral deposit on HashScan", uw),
    ],
    done: deposits.length > 0 && deposits.length >= intents.length && Boolean(uw),
  };

  const deliverFacts: Fact[] = [];
  if (decision) deliverFacts.push({ label: "Treasury decision", value: decision.data.approved ? "Swap approved, all checks passed" : `Swap blocked: ${decision.data.failures.join(", ")}`, origin: decision.origin });
  if (swap) deliverFacts.push({ label: "SaucerSwap result", value: `${formatHbar(swap.data.amountInTinybar, 4)} → ${formatUsdc(swap.data.amountOutUsdc)}`, exact: `${formatHbar(swap.data.amountInTinybar, 8)} → ${formatUsdc(swap.data.amountOutUsdc, 6)}`, origin: swap.origin });
  if (paid) deliverFacts.push(usdc(paid.data.amountUsdc, paid.origin, "Paid to the supplier"));
  if (commit) deliverFacts.push({ label: "Delivery hash committed (simulated delivery artifact)", value: `${commit.data.hash.slice(0, 10)}…`, exact: commit.data.hash, origin: "simulated" });
  if (receipts.length) deliverFacts.push({ label: "Buyer receipts", value: `${receipts.filter((r) => r.data.hashMatches).length} of ${intents.length || receipts.length} hashes match`, origin: receipts[0]!.origin });
  const deliver: Stage = {
    key: "deliver",
    title: "Deliver",
    actor: "Treasury swaps and pays; supplier delivers; buyers check the hash",
    summary: !decision
      ? "The treasury has not decided on a swap yet."
      : !decision.data.approved
        ? "A guardrail blocked the swap, so no money moved to the supplier."
        : receipts.length
          ? "The treasury swapped HBAR for exact USDC, paid the supplier, and the buyers confirmed the delivery hash on-chain."
          : "The swap was approved; delivery is not confirmed yet.",
    facts: deliverFacts,
    evidence: [
      ...link("View SaucerSwap swap on HashScan", swap),
      ...link("View supplier payment on HashScan", paid),
      ...link("View delivery commitment on HashScan", commit),
      ...receipts.flatMap((m) => link(`View ${nice(m.actor)} receipt on HashScan`, m)),
    ],
    done: receipts.length > 0 && receipts.length >= intents.length,
  };

  let settle: Stage;
  if (settled) {
    settle = {
      key: "settle",
      title: "Settle",
      actor: "Escrow contract",
      summary: econ ? `Settled. The buyers saved ${formatUsdc(econ.data.netSavingsUsdc)} against buying alone, and the underwriter's collateral was released.` : "Settled.",
      facts: econ ? [usdc(econ.data.netSavingsUsdc, econ.origin, "Net savings (from the pre-trade economics check)")] : [],
      evidence: link("View settlement on HashScan", settled),
      done: true,
      tone: "ok",
    };
  } else if (breach) {
    settle = {
      key: "settle",
      title: "Breached",
      actor: "Anyone, after the delivery deadline",
      summary: `The supplier missed the delivery deadline. ${formatHbar(breach.data.slashedTinybar)} of collateral was recorded as paid to the buyers. Projected savings were not realized.`,
      facts: [hbar(breach.data.slashedTinybar, breach.origin, "Collateral paid to buyers (recorded)")],
      evidence: link("View breach claim on HashScan", breach),
      done: true,
      tone: "breach",
    };
  } else if (expired) {
    settle = {
      key: "settle",
      title: "Expired",
      actor: "Anyone, after the funding deadline",
      summary: `Not every buyer paid in before the deadline. ${formatHbar(expired.data.refundedTinybar)} was recorded as refunded. Projected savings were not realized.`,
      facts: [hbar(expired.data.refundedTinybar, expired.origin, "Deposits refunded (recorded)")],
      evidence: link("View refund on HashScan", expired),
      done: true,
      tone: "expired",
    };
  } else {
    settle = { key: "settle", title: "Settle", actor: "Escrow contract", summary: "No outcome is recorded yet.", facts: [], evidence: [], done: false, tone: "pending" };
  }

  return [match, quote, fund, deliver, settle];
}

// ───────────────────────── decision ─────────────────────────

const RULE_LABEL: Record<SwapFailure, string> = {
  slippage: "Price impact of the swap",
  quoteAge: "Age of the price quote",
  minSavings: "Savings left after every fee",
  reserve: "HBAR kept back for gas",
  amountLimit: "Size of the swap",
  fundedCap: "Swap fits the pooled buyer funds",
};

export interface Rule {
  name: SwapFailure;
  label: string;
  observed: string;
  limit: string;
  status: "pass" | "fail" | "unknown";
}

export interface DecisionView {
  /** What the AI advisor proposed, when one ran; null when the rules decided alone. */
  model: { name: string; proposal: string; rationale: string; rulesPass: boolean; executed: boolean; at: number } | null;
  action: "Proceed" | "Reject";
  at: number;
  rules: Rule[];
  /** proposed → allowed/blocked → submitted → confirmed */
  execution: { step: string; status: "done" | "blocked" | "not-reached" }[];
  swapTx: EvidenceLink | null;
}

export function decisionView(p: CoalitionProjection): DecisionView | null {
  const d = last(p, "SWAP_DECISION");
  if (!d) return null;
  const ai = [...all(p, "AI_PROPOSAL")].reverse().find((m) => m.data.decision === "treasury_swap") ?? null;
  const econ = last(p, "ECON_CHECK");
  const swap = one(p, "SWAP_RESULT");
  const P = TREASURY_POLICY;
  const st = (n: SwapFailure): Rule["status"] => (d.data.failures.includes(n) ? "fail" : "pass");
  const rules: Rule[] = [
    { name: "slippage", label: RULE_LABEL.slippage, observed: `${d.data.slippageBps} bps`, limit: `at most ${P.maxSlippageBps} bps`, status: st("slippage") },
    { name: "quoteAge", label: RULE_LABEL.quoteAge, observed: `${(d.data.quoteAgeMs / 1000).toFixed(1)} s`, limit: `at most ${P.maxQuoteAgeMs / 1000} s`, status: st("quoteAge") },
    {
      name: "minSavings",
      label: RULE_LABEL.minSavings,
      observed: econ ? formatUsdc(econ.data.netSavingsUsdc) : "not recorded",
      limit: `at least ${formatUsdc(econ?.data.minSavingsUsdc ?? P.minSavingsUsdc)}`,
      status: econ ? st("minSavings") : d.data.failures.includes("minSavings") ? "fail" : "unknown",
    },
    // The balance the treasury saw is not on the HCS record, only whether the rule passed.
    { name: "reserve", label: RULE_LABEL.reserve, observed: "balance not recorded", limit: `at least ${formatHbar(P.reserveFloorTinybar)} left`, status: st("reserve") },
    { name: "amountLimit", label: RULE_LABEL.amountLimit, observed: formatHbar(d.data.amountInTinybar, 4), limit: `at most ${formatHbar(P.maxAmountInTinybar)}`, status: st("amountLimit") },
  ];
  if (d.data.failures.includes("fundedCap")) rules.push({ name: "fundedCap", label: RULE_LABEL.fundedCap, observed: formatHbar(d.data.amountInTinybar, 4), limit: "pooled buyer funds", status: "fail" });

  const proposed = ai ? ai.data.proposal === "swap" : true;
  return {
    model: ai ? { name: ai.data.model, proposal: ai.data.proposal, rationale: ai.data.rationale, rulesPass: ai.data.rulesPass, executed: ai.data.executed, at: ai.ts } : null,
    action: d.data.approved ? "Proceed" : "Reject",
    at: d.ts,
    rules,
    execution: [
      { step: ai ? `AI advisor proposed "${ai.data.proposal}"` : "Rules evaluated (no AI advisor on record)", status: "done" },
      { step: d.data.approved ? "Guardrails allowed the swap" : "Guardrails blocked the swap", status: d.data.approved ? "done" : "blocked" },
      { step: "Swap submitted to SaucerSwap", status: d.data.approved && proposed && swap ? "done" : "not-reached" },
      { step: "Swap confirmed on Hedera", status: swap?.data.txId ? "done" : "not-reached" },
    ],
    swapTx: swap?.data.txId ? { label: "View SaucerSwap swap on HashScan", href: txUrl(swap.data.txId) } : null,
  };
}

// ───────────────────────── receipt ─────────────────────────

export interface ReceiptBuyer {
  name: string;
  depositTinybar: bigint | null;
  /** Equal share of the all-in cost, as allocated by the economics check. */
  shareUsdc: bigint | null;
  receipt: "confirmed" | "mismatch" | "none";
}

export interface Receipt {
  coalitionId: string;
  outcome: "settled" | "breached" | "expired" | null;
  baselineUsdc: bigint | null;
  supplierUsdc: bigint | null;
  feesUsdc: bigint | null;
  allInUsdc: bigint | null;
  netSavingsUsdc: bigint | null;
  savingsRealized: boolean;
  collateralTinybar: bigint | null;
  compensationTinybar: bigint | null;
  refundTinybar: bigint | null;
  buyers: ReceiptBuyer[];
  transfers: { label: string; txId: string; href: string; origin: Origin }[];
  seqRange: [number, number];
}

export function receiptOf(p: CoalitionProjection): Receipt {
  const econ = last(p, "ECON_CHECK");
  const group = one(p, "COALITION_QUOTE");
  const intents = all(p, "INTENT");
  const allIn = econ?.data.coalitionCostUsdc ?? null;
  const shares = allIn !== null && intents.length ? allocate(allIn, intents.map(() => 1n)) : null;
  const buyers: ReceiptBuyer[] = intents.map((m, i) => {
    const r = p.receipts.find((x) => x.buyer === m.actor);
    return {
      name: nice(m.actor),
      depositTinybar: p.deposits.find((d) => d.buyer === m.actor)?.amountTinybar ?? null,
      shareUsdc: shares?.[i] ?? null,
      receipt: r ? (r.hashMatches ? "confirmed" : "mismatch") : "none",
    };
  });
  const transfers = p.events.flatMap(({ seq, message }) => {
    const tx = "txId" in message.data ? message.data.txId : null;
    return tx ? [{ label: `${nice(message.actor)}: ${message.type.toLowerCase().replaceAll("_", " ")} (HCS #${seq})`, txId: tx, href: txUrl(tx), origin: message.origin }] : [];
  });
  return {
    coalitionId: p.coalitionId,
    outcome: p.outcome,
    baselineUsdc: econ?.data.baselineTotalUsdc ?? null,
    supplierUsdc: group?.data.priceUsdc ?? null,
    feesUsdc: allIn !== null && group ? allIn - group.data.priceUsdc : null,
    allInUsdc: allIn,
    netSavingsUsdc: econ?.data.netSavingsUsdc ?? null,
    savingsRealized: p.outcome === "settled",
    collateralTinybar: p.underwriting?.collateralTinybar ?? null,
    compensationTinybar: one(p, "BREACH")?.data.slashedTinybar ?? null,
    refundTinybar: one(p, "EXPIRED")?.data.refundedTinybar ?? null,
    buyers,
    transfers,
    seqRange: [p.events[0]?.seq ?? 0, p.events.at(-1)?.seq ?? 0],
  };
}

/** Auditable JSON: network, ids, base-unit amounts with their decimals, HCS sequences and tx ids. */
export function receiptJson(r: Receipt, ctx: { topicId: string; escrow: string | null }): string {
  const amt = (v: bigint | null, decimals: number, token: string) => (v === null ? null : { baseUnits: v.toString(), decimals, token });
  return JSON.stringify(
    {
      network: "hedera-testnet",
      coalitionId: r.coalitionId,
      hcsTopic: ctx.topicId,
      hcsSequences: r.seqRange,
      escrow: ctx.escrow,
      outcome: r.outcome,
      provenance: "Supplier quotes and the delivery artifact are simulated; transactions listed are Hedera testnet records.",
      amounts: {
        baselineAlone: amt(r.baselineUsdc, 6, "USDC"),
        supplierGroupPrice: amt(r.supplierUsdc, 6, "USDC"),
        feesSwapGas: amt(r.feesUsdc, 6, "USDC"),
        allInCost: amt(r.allInUsdc, 6, "USDC"),
        netSavings: amt(r.netSavingsUsdc, 6, "USDC"),
        netSavingsRealized: r.savingsRealized,
        underwriterCollateral: amt(r.collateralTinybar, 8, "HBAR"),
        breachCompensation: amt(r.compensationTinybar, 8, "HBAR"),
        expiryRefund: amt(r.refundTinybar, 8, "HBAR"),
      },
      buyers: r.buyers.map((b) => ({ name: b.name, deposit: amt(b.depositTinybar, 8, "HBAR"), allocatedShare: amt(b.shareUsdc, 6, "USDC"), receipt: b.receipt })),
      transactions: r.transfers.map((t) => ({ label: t.label, txId: t.txId, origin: t.origin })),
    },
    null,
    2,
  );
}


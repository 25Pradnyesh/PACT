import {
  CoalitionState,
  listCoalitions,
  type AgentIdentity,
  type Coalition,
  type CoalitionProjection,
  type EvmAddress,
  type GuardrailCheck,
  type GuardrailName,
  type GuardrailResult,
  type HederaAccountId,
  type ProjectedEvent,
  type Role,
  type SupplierQuote,
  type SwapQuote,
  TREASURY_POLICY,
} from "@pact/core";
import { formatHbar, formatUsdc } from "./format";
import type { HcsEnvelope } from "./hcs";

export type HcsFeedEntry = Pick<HcsEnvelope, "sequenceNumber" | "message">;

/** Public account data per agent label ("buyer-a", "treasury", ...), from NEXT_PUBLIC_* env. */
export type PublicAgents = Record<string, { id?: string; evm?: string }>;

const ZERO: EvmAddress = "0x0000000000000000000000000000000000000000";
const POLICY = TREASURY_POLICY;
const GUARDRAIL_ORDER: GuardrailName[] = ["slippage", "quoteAge", "minSavings", "reserve", "amountLimit"];

export interface TopicRead {
  envelopes: HcsEnvelope[] | null;
  error: string | null;
  updatedAt: number;
  topicId: string;
}

export interface LiveTopic {
  status: LiveStatus;
  coalition: CoalitionProjection | null;
  all: CoalitionProjection[];
}

/** Topic read + wanted id → page status and record. A missing id is "not-found", never another run. */
export function selectLive(read: TopicRead, wantedId: string | null, escrowAddress?: string): LiveTopic {
  const { envelopes, error, updatedAt, topicId } = read;
  if (!topicId) return { status: { kind: "unavailable", reason: "no-topic" }, coalition: null, all: [] };
  if (envelopes === null) {
    return { status: error ? { kind: "unavailable", reason: "error", detail: error } : { kind: "loading" }, coalition: null, all: [] };
  }
  const { all, chosen, notFound } = pickCoalition(toEvents(envelopes), { id: wantedId, escrowAddress, topicId });
  if (notFound && wantedId) return { status: { kind: "not-found", id: wantedId, topicId }, coalition: null, all };
  if (!chosen) return { status: { kind: "empty", topicId }, coalition: null, all };
  return { status: { kind: "live", topicId, coalitions: all.length, updatedAt, ...(error ? { refreshError: error } : {}) }, coalition: chosen, all };
}

export function toEvents(envelopes: HcsEnvelope[]): ProjectedEvent[] {
  return envelopes.map((e) => ({ seq: e.sequenceNumber, consensusTimestamp: e.consensusTimestamp, message: e.message }));
}

/**
 * The coalition asked for by id, or the newest one when no id is given. An id that is not on the
 * topic gives `chosen: null, notFound: true`: never a silent fallback to another run.
 */
export function pickCoalition(events: ProjectedEvent[], opts: { id?: string | null; escrowAddress?: string; topicId?: string } = {}) {
  const all = listCoalitions(events, { escrowAddress: opts.escrowAddress, topicId: opts.topicId });
  if (opts.id) {
    const wanted = opts.id.toLowerCase();
    const chosen = all.find((c) => c.coalitionId.toLowerCase() === wanted) ?? null;
    return { all, chosen, notFound: !chosen };
  }
  return { all, chosen: all[0] ?? null, notFound: false };
}

/** The newest settled run: the default record for the public replay. */
export const newestSettled = (all: CoalitionProjection[]) => all.find((c) => c.state === CoalitionState.Settled) ?? null;

const labelOf = (ens: string) => ens.split(".")[0] ?? ens;

function roleOf(label: string): Role | null {
  if (label.startsWith("buyer")) return "buyer";
  if (label === "supplier" || label === "underwriter" || label === "treasury") return label;
  return null; // the orchestrator is not an agent card
}

function firstActor(p: CoalitionProjection, type: string): string | null {
  return p.events.find((e) => e.message.type === type)?.message.actor ?? null;
}

export function toAgents(p: CoalitionProjection, publicAgents: PublicAgents): AgentIdentity[] {
  const seen = new Set<string>();
  const agents: AgentIdentity[] = [];
  for (const { message } of p.events) {
    const ens = message.actor;
    const role = roleOf(labelOf(ens));
    if (!role || seen.has(ens)) continue;
    seen.add(ens);
    const pub = publicAgents[labelOf(ens)] ?? {};
    agents.push({
      ensName: ens,
      role,
      hederaAccountId: (pub.id ?? "unknown") as HederaAccountId,
      evmAddress: (pub.evm as EvmAddress | undefined) ?? null,
      endpoint: null,
      description: null,
      resolvedFromEns: false, // F4 resolves names in the browser; until then these come from local config
    });
  }
  const rank: Record<Role, number> = { buyer: 0, supplier: 1, underwriter: 2, treasury: 3, orchestrator: 4 };
  return agents.sort((x, y) => rank[x.role] - rank[y.role] || x.ensName.localeCompare(y.ensName));
}

export function toCoalition(p: CoalitionProjection, publicAgents: PublicAgents): Coalition {
  const evmOf = (ens: string | null) => (ens && /^0x[0-9a-fA-F]{40}$/.test(ens) ? (ens as EvmAddress) : ((ens && publicAgents[labelOf(ens)]?.evm) as EvmAddress | undefined) ?? ZERO); // web runs: buyer A is a wallet
  const buyers = p.events.filter((e) => e.message.type === "INTENT").map((e) => e.message.actor);
  const created = p.events.find((e) => e.message.type === "COALITION_CREATED")?.message;
  const intent = p.events.find((e) => e.message.type === "INTENT")?.message;
  const supplier = firstActor(p, "COALITION_QUOTE") ?? firstActor(p, "BASELINE_QUOTE");
  const underwriter = firstActor(p, "UNDERWRITE");
  const treasury = firstActor(p, "SWAP_DECISION");

  return {
    id: p.coalitionId,
    skuId: intent?.type === "INTENT" ? intent.data.skuId : "unknown",
    state: p.state,
    members: buyers.map((ens) => {
      const deposit = p.deposits.find((d) => d.buyer === ens);
      return {
        ensName: ens,
        evmAddress: evmOf(ens),
        shareTinybar: deposit?.amountTinybar ?? 0n,
        deposited: Boolean(deposit),
        receiptConfirmed: p.receipts.some((r) => r.buyer === ens && r.hashMatches),
      };
    }),
    supplier: { ensName: supplier ?? "supplier", evmAddress: evmOf(supplier) },
    underwriter: { ensName: underwriter ?? "No underwriter yet", evmAddress: evmOf(underwriter) },
    treasury: evmOf(treasury),
    fundingDeadline: created?.type === "COALITION_CREATED" ? created.data.fundingDeadline : 0,
    deliveryDeadline: created?.type === "COALITION_CREATED" ? created.data.deliveryDeadline : 0,
    minCollateralTinybar: p.underwriting?.collateralTinybar ?? 0n,
    collateralTinybar: p.underwriting?.collateralTinybar ?? 0n,
    underwriterFeeTinybar: p.underwriting?.feeTinybar ?? 0n,
    deliveryHash: p.deliveryHash,
    economics: p.economics,
  };
}

export function toQuotes(p: CoalitionProjection): SupplierQuote[] {
  const quotes: SupplierQuote[] = [];
  for (const { message } of p.events) {
    if (message.type === "BASELINE_QUOTE") {
      quotes.push({ id: message.data.quoteId, kind: "baseline", supplier: message.actor, skuId: "MKT-DATA-1K", lots: 1, priceUsdc: message.data.priceUsdc, forBuyer: message.data.forBuyer, issuedAt: message.ts, expiresAt: message.data.expiresAt, origin: message.origin });
    } else if (message.type === "COALITION_QUOTE") {
      quotes.push({ id: message.data.quoteId, kind: "coalition", supplier: message.actor, skuId: "MKT-DATA-1K", lots: message.data.lots, priceUsdc: message.data.priceUsdc, forBuyer: null, issuedAt: message.ts, expiresAt: message.data.expiresAt, origin: message.origin });
    }
  }
  return quotes;
}

export function toFeed(p: CoalitionProjection): HcsFeedEntry[] {
  return p.events.map((e) => ({ sequenceNumber: e.seq, message: e.message }));
}

export function minSavingsOf(p: CoalitionProjection): bigint {
  const check = p.events.find((e) => e.message.type === "ECON_CHECK")?.message;
  return check?.type === "ECON_CHECK" ? check.data.minSavingsUsdc : POLICY.minSavingsUsdc;
}

/** The treasury's last swap decision as the quote and guardrail table the Treasury page shows. */
export function toSwapDecision(p: CoalitionProjection): { quote: SwapQuote; guardrails: GuardrailResult } | null {
  const event = [...p.events].reverse().find((e) => e.message.type === "SWAP_DECISION");
  if (!event || event.message.type !== "SWAP_DECISION") return null;
  const d = event.message.data;
  const net = p.economics?.netSavingsUsdc ?? 0n;
  const detail: Record<GuardrailName, string> = {
    slippage: `${d.slippageBps} bps <= ${POLICY.maxSlippageBps} bps max`,
    quoteAge: `${(d.quoteAgeMs / 1000).toFixed(1)} s <= ${(POLICY.maxQuoteAgeMs / 1000).toFixed(1)} s max`,
    minSavings: `${formatUsdc(net)} >= ${formatUsdc(POLICY.minSavingsUsdc)} min`,
    reserve: `balance kept >= ${formatHbar(POLICY.reserveFloorTinybar)} floor`,
    amountLimit: `${formatHbar(d.amountInTinybar)} <= ${formatHbar(POLICY.maxAmountInTinybar)} limit`,
  };
  const checks: GuardrailCheck[] = GUARDRAIL_ORDER.map((name) => ({ name, ok: !d.failures.includes(name), detail: detail[name] }));
  if (d.failures.includes("fundedCap")) checks.push({ name: "fundedCap", ok: false, detail: `${formatHbar(d.amountInTinybar)} needed > pooled buyer funds` });
  return {
    quote: {
      dex: "saucerswap",
      route: ["WHBAR 0.0.15058", "USDC 0.0.5449"],
      amountInTinybar: d.amountInTinybar,
      amountOutUsdc: d.expectedOutUsdc,
      minAmountOutUsdc: d.expectedOutUsdc, // exact-output swap: the floor is the amount bought
      expectedSlippageBps: d.slippageBps,
      fetchedAt: event.message.ts - d.quoteAgeMs,
    },
    guardrails: { ok: d.approved, checks, failures: d.failures },
  };
}

export const RESERVE_FLOOR_TINYBAR = POLICY.reserveFloorTinybar;
export const USDC_TOKEN_ID = "0.0.5449";

/**
 * Where the page's data stands. Only "live" carries a record; every other state shows no money and
 * no evidence, so a loading or failed read can never pass off another run (or a fixture) as real.
 * "live" with refreshError is the stale case: the last good snapshot stays, with its age.
 */
export type LiveStatus =
  | { kind: "loading" }
  | { kind: "live"; topicId: string; coalitions: number; updatedAt: number; refreshError?: string }
  | { kind: "unavailable"; reason: "no-topic" | "error"; detail?: string }
  | { kind: "empty"; topicId: string }
  | { kind: "not-found"; id: string; topicId: string };

export const isTerminal = (s: CoalitionState) => s === CoalitionState.Settled || s === CoalitionState.Breached || s === CoalitionState.Expired;

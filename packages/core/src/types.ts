/**
 * PACT shared types — the contract between Claude, Codex and Gemini.
 * OWNER: Claude Code. Other agents: read-only. See AGENTS.md.
 *
 * Money rules:
 *  - Always bigint, smallest unit. Never JS number for money.
 *  - Field names carry the unit suffix: `...Tinybar` (HBAR, 8 dec) or `...Usdc` (USDC micro, 6 dec).
 *  - On the wire (HCS JSON) bigints are decimal strings — see hcsSchema.ts.
 */

// ───────────────────────── primitives ─────────────────────────

export type Origin = "real" | "simulated";
export type Role = "buyer" | "supplier" | "underwriter" | "treasury" | "orchestrator";

/** Hedera account id, e.g. "0.0.123456" */
export type HederaAccountId = string;
/** 0x-prefixed 20-byte EVM address */
export type EvmAddress = `0x${string}`;
/** 0x-prefixed 32-byte hex (sha256 / keccak) */
export type Hex32 = `0x${string}`;
/** Unix epoch milliseconds */
export type TimestampMs = number;

export const HBAR_DECIMALS = 8;
export const USDC_DECIMALS = 6;
export const TINYBAR_PER_HBAR = 100_000_000n;
export const USDC_MICRO_PER_USDC = 1_000_000n;

// ───────────────────────── identity (ENS) ─────────────────────────

/** ENS text record keys PACT reads. */
export const ENS_KEYS = {
  role: "pact.role",
  hedera: "pact.hedera",
  endpoint: "url",
  description: "description",
} as const;

export interface AgentIdentity {
  ensName: string; // e.g. "buyer-a.pactdemo.eth"
  role: Role;
  hederaAccountId: HederaAccountId;
  evmAddress: EvmAddress | null; // ENS addr record, if set
  endpoint: string | null;
  description: string | null;
  /** true when resolved live from ENS; false when from local fallback config */
  resolvedFromEns: boolean;
}

// ───────────────────────── demand & quotes ─────────────────────────

export interface Sku {
  id: string; // "MKT-DATA-1K"
  name: string; // "Market-data API credits (1,000)"
  unitsPerLot: number;
}

export interface Intent {
  id: string;
  buyer: string; // ENS name
  skuId: string;
  lots: number; // whole lots of the SKU
  maxBudgetUsdc: bigint;
  deadline: TimestampMs;
  origin: Origin;
}

export type QuoteKind = "baseline" | "coalition";

export interface SupplierQuote {
  id: string;
  kind: QuoteKind;
  supplier: string; // ENS name
  skuId: string;
  lots: number;
  priceUsdc: bigint;
  /** set for baseline quotes: which buyer it was issued to */
  forBuyer: string | null;
  issuedAt: TimestampMs;
  expiresAt: TimestampMs;
  origin: Origin; // supplier fixture ⇒ "simulated"
}

// ───────────────────────── economics ─────────────────────────

export interface EconomicsInput {
  baselinesUsdc: bigint[]; // one per buyer, individual executable quotes
  supplierPriceUsdc: bigint; // coalition quote
  underwriterFeeUsdc: bigint;
  swapCostUsdc: bigint; // slippage + DEX fees, valued in USDC
  chainFeesUsdc: bigint;
  minSavingsUsdc: bigint;
}

export interface EconomicsResult {
  baselineTotalUsdc: bigint;
  coalitionCostUsdc: bigint; // supplier + uwFee + swap + chain
  netSavingsUsdc: bigint; // may be negative
  pass: boolean; // netSavings >= minSavings
}

/** Result of allocate(): parts sum exactly to total. */
export type Allocation = bigint[];

// ───────────────────────── underwriting ─────────────────────────

export interface UnderwriterPolicy {
  riskBps: number; // fee as bps of exposure, e.g. 200 = 2%
  collateralBps: number; // collateral as bps of exposure, e.g. 10000 = 100%
  reserveTinybar: bigint; // free capital available
  maxExposureTinybar: bigint;
}

export interface UnderwriterOffer {
  accepted: boolean;
  collateralTinybar: bigint;
  feeTinybar: bigint;
  reason: string | null; // why rejected
}

// ───────────────────────── treasury / DeFi guardrails ─────────────────────────

export interface SwapQuote {
  dex: "saucerswap";
  route: string[]; // token ids / addresses, in order
  amountInTinybar: bigint;
  amountOutUsdc: bigint;
  minAmountOutUsdc: bigint;
  expectedSlippageBps: number;
  fetchedAt: TimestampMs;
}

export interface TreasuryPolicy {
  maxSlippageBps: number;
  maxQuoteAgeMs: number;
  minSavingsUsdc: bigint;
  reserveFloorTinybar: bigint;
  maxAmountInTinybar: bigint;
}

export type GuardrailName = "slippage" | "quoteAge" | "minSavings" | "reserve" | "amountLimit";
/** A guardrail, or the scenario's extra check that the swap fits the pooled (funded) HBAR. */
export type SwapFailure = GuardrailName | "fundedCap";

export interface GuardrailContext {
  quote: SwapQuote;
  now: TimestampMs;
  policy: TreasuryPolicy;
  netSavingsUsdc: bigint; // recomputed with this quote's swap cost
  treasuryBalanceTinybar: bigint;
}

export interface GuardrailCheck {
  name: SwapFailure;
  ok: boolean;
  detail: string; // human-readable, e.g. "slippage 42bps ≤ 100bps"
}

export interface GuardrailResult {
  ok: boolean;
  checks: GuardrailCheck[]; // always all 5, fixed order
  failures: SwapFailure[];
}

// ───────────────────────── coalition (mirrors PactEscrow.sol) ─────────────────────────

/** Numeric values MUST match the Solidity enum order in PactEscrow.sol. */
export enum CoalitionState {
  None = 0,
  Proposed = 1,
  Ready = 2,
  Executing = 3,
  Delivered = 4,
  Settled = 5,
  Breached = 6,
  Expired = 7,
}

export const TERMINAL_STATES: readonly CoalitionState[] = [
  CoalitionState.Settled,
  CoalitionState.Breached,
  CoalitionState.Expired,
];

export interface CoalitionMember {
  ensName: string;
  evmAddress: EvmAddress;
  shareTinybar: bigint;
  deposited: boolean;
  receiptConfirmed: boolean;
}

export interface Coalition {
  id: Hex32; // bytes32 on-chain
  skuId: string;
  state: CoalitionState;
  members: CoalitionMember[]; // exactly 3 in the MVP
  supplier: { ensName: string; evmAddress: EvmAddress };
  underwriter: { ensName: string; evmAddress: EvmAddress };
  treasury: EvmAddress;
  fundingDeadline: TimestampMs;
  deliveryDeadline: TimestampMs;
  minCollateralTinybar: bigint;
  collateralTinybar: bigint;
  underwriterFeeTinybar: bigint;
  deliveryHash: Hex32 | null;
  economics: EconomicsResult | null;
}

// ───────────────────────── ledger / P&L ─────────────────────────

export type LedgerUnit = "tinybar" | "usdc";

export interface LedgerEntry {
  id: string;
  ts: TimestampMs;
  coalitionId: Hex32;
  account: string; // ENS name or account id
  direction: "in" | "out";
  amount: bigint;
  unit: LedgerUnit;
  counterparty: string;
  memo: string;
  origin: Origin;
  txId: string | null; // Hedera tx id or EVM hash
}

// ───────────────────────── evidence (Sponsor Evidence screen) ─────────────────────────

export type EvidenceKind = "contract" | "tx" | "hcs" | "ens" | "swap";

export interface EvidenceItem {
  kind: EvidenceKind;
  label: string;
  value: string; // copyable id
  href: string | null; // HashScan / ENS app link
  origin: Origin;
}

// ───────────────────────── UI status helpers ─────────────────────────

export type LoadState =
  | { status: "loading" }
  | { status: "waiting-chain"; txId: string | null }
  | { status: "ready" }
  | { status: "error"; message: string };

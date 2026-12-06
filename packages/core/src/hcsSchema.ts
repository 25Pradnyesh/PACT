/**
 * HCS evidence message schema (one topic, JSON messages).
 * OWNER: Claude Code. Others: read-only.
 *
 * Wire rules: bigints are decimal strings; timestamps are epoch ms numbers.
 * HCS max message size is 1024 bytes per chunk — keep `data` small.
 */
import { z } from "zod";
import { deliverySpecSchema } from "./delivery";

export const HCS_SCHEMA_VERSION = 1 as const;

/** decimal-string ⇄ bigint */
export const zBigint = z
  .string()
  .regex(/^-?\d+$/, "expected decimal integer string")
  .transform((s) => BigInt(s));

const zHex32 = z.string().regex(/^0x[0-9a-fA-F]{64}$/);
const zAddr = z.string().regex(/^0x[0-9a-fA-F]{40}$/);
const zOrigin = z.enum(["real", "simulated"]);

export const HCS_MESSAGE_TYPES = [
  "INTENT",
  "BASELINE_QUOTE",
  "COALITION_QUOTE",
  "ECON_CHECK",
  "COALITION_CREATED",
  "DEPOSIT",
  "UNDERWRITE",
  "AI_PROPOSAL",
  "SWAP_DECISION",
  "SWAP_RESULT",
  "SUPPLIER_PAID",
  "DELIVERY_COMMIT",
  "RECEIPT",
  "SETTLED",
  "BREACH",
  "EXPIRED",
  "DISSOLVED",
] as const;
export type HcsMessageType = (typeof HCS_MESSAGE_TYPES)[number];

const envelope = {
  v: z.literal(HCS_SCHEMA_VERSION),
  coalitionId: zHex32,
  correlationId: z.string().min(1).max(64),
  actor: z.string().min(1), // ENS name
  origin: zOrigin,
  ts: z.number().int().nonnegative(),
};

const msg = <T extends HcsMessageType, D extends z.ZodType>(type: T, data: D) =>
  z.object({ ...envelope, type: z.literal(type), data });

const zTx = z.string().nullable(); // tx id / hash, null if none

export const hcsMessageSchema = z.discriminatedUnion("type", [
  msg("INTENT", z.object({ skuId: z.string(), lots: z.number().int().positive(), maxBudgetUsdc: zBigint })),
  msg("BASELINE_QUOTE", z.object({ quoteId: z.string(), forBuyer: z.string(), priceUsdc: zBigint, expiresAt: z.number() })),
  msg("COALITION_QUOTE", z.object({ quoteId: z.string(), lots: z.number().int().positive(), priceUsdc: zBigint, expiresAt: z.number() })),
  msg(
    "ECON_CHECK",
    z.object({
      baselineTotalUsdc: zBigint,
      coalitionCostUsdc: zBigint,
      netSavingsUsdc: zBigint,
      minSavingsUsdc: zBigint,
      pass: z.boolean(),
    }),
  ),
  msg("COALITION_CREATED", z.object({ escrow: zAddr, txId: zTx, fundingDeadline: z.number(), deliveryDeadline: z.number() })),
  msg("DEPOSIT", z.object({ amountTinybar: zBigint, txId: zTx })),
  msg("UNDERWRITE", z.object({ collateralTinybar: zBigint, feeTinybar: zBigint, txId: zTx })),
  msg(
    "AI_PROPOSAL",
    z.object({
      decision: z.enum(["buyer_join", "treasury_swap"]),
      proposal: z.enum(["join", "decline", "swap", "wait"]),
      rationale: z.string().max(280),
      model: z.string(),
      rulesPass: z.boolean(), // deterministic guardrails, which keep a hard veto
      executed: z.boolean(), // true only when the AI proposed acting AND the rules passed
    }),
  ),
  msg(
    "SWAP_DECISION",
    z.object({
      approved: z.boolean(),
      amountInTinybar: zBigint,
      expectedOutUsdc: zBigint,
      slippageBps: z.number(),
      quoteAgeMs: z.number(),
      failures: z.array(z.enum(["slippage", "quoteAge", "minSavings", "reserve", "amountLimit", "fundedCap"])),
    }),
  ),
  msg("SWAP_RESULT", z.object({ amountInTinybar: zBigint, amountOutUsdc: zBigint, txId: zTx })),
  msg("SUPPLIER_PAID", z.object({ amountUsdc: zBigint, txId: zTx })),
  msg("DELIVERY_COMMIT", z.object({ hash: zHex32, txId: zTx, spec: deliverySpecSchema.optional() })),
  msg("RECEIPT", z.object({ hashMatches: z.boolean(), txId: zTx })),
  msg("SETTLED", z.object({ txId: zTx })),
  msg("BREACH", z.object({ slashedTinybar: zBigint, txId: zTx })),
  msg("EXPIRED", z.object({ refundedTinybar: zBigint, txId: zTx })),
  msg("DISSOLVED", z.object({})),
]);

/** Parsed message (bigints are real bigint). */
export type HcsMessage = z.output<typeof hcsMessageSchema>;
/** Wire form before parsing (bigints are strings). */
export type HcsMessageWire = z.input<typeof hcsMessageSchema>;

/** Serialize for HCS submit: bigint → decimal string. */
export function encodeHcsMessage(m: HcsMessage | HcsMessageWire): string {
  return JSON.stringify(m, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
}

/** Parse + validate one HCS message body (already base64-decoded). Returns null when invalid. */
export function decodeHcsMessage(json: string): HcsMessage | null {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  const r = hcsMessageSchema.safeParse(raw);
  return r.success ? r.data : null;
}

import { createHash } from "node:crypto";
import type { Hex32, SupplierQuote } from "@pact/core";

/**
 * SIMULATED supplier fixture (PRD §1): market-data API credits.
 * Prices and the artifact are a controlled test fixture — every quote is origin "simulated".
 */
export const SKU = { id: "MKT-DATA-1K", name: "Market-data API credits (1,000)", unitsPerLot: 1000 } as const;
export const SUPPLIER_ENS = "supplier.pactdemo.eth";

const BASELINE_PER_LOT_USDC = 10_000_000n; // 10 USDC
const VOLUME_PRICE_USDC = (lots: number) => (lots >= 3 ? 8_000_000n : BASELINE_PER_LOT_USDC) * BigInt(lots); // 3+ lots → 8 USDC/lot

export function baselineQuote(buyer: string, now = Date.now()): SupplierQuote {
  return {
    id: `bq-${buyer}-${now}`,
    kind: "baseline",
    supplier: SUPPLIER_ENS,
    skuId: SKU.id,
    lots: 1,
    priceUsdc: BASELINE_PER_LOT_USDC,
    forBuyer: buyer,
    issuedAt: now,
    expiresAt: now + 10 * 60_000,
    origin: "simulated",
  };
}

export function coalitionQuote(lots: number, now = Date.now()): SupplierQuote {
  return {
    id: `cq-${lots}-${now}`,
    kind: "coalition",
    supplier: SUPPLIER_ENS,
    skuId: SKU.id,
    lots,
    priceUsdc: VOLUME_PRICE_USDC(lots),
    forBuyer: null,
    issuedAt: now,
    expiresAt: now + 10 * 60_000,
    origin: "simulated",
  };
}

/** Deterministic deliverable: exact bytes buyers will hash. */
export function artifactBytes(coalitionId: string, lots: number): Buffer {
  const body = { sku: SKU.id, coalitionId, credits: lots * SKU.unitsPerLot, keys: Array.from({ length: 3 }, (_, i) => `mkt_${coalitionId.slice(2, 10)}_${i}`) };
  return Buffer.from(JSON.stringify(body));
}

export function sha256Hex32(bytes: Buffer): Hex32 {
  return `0x${createHash("sha256").update(bytes).digest("hex")}`;
}

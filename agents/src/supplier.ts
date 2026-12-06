import { deliveryHash, fetchDeliverySnapshot, type DeliverySpec, type SupplierQuote } from "@pact/core";
import { parseAbi, zeroAddress } from "viem";
import { publicClient } from "./lib/chain.js";
import { SS } from "./lib/saucerswap.js";

/** PACT Data's list prices for its Hedera testnet market-data packs. */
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
    origin: "real",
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
    origin: "real",
  };
}

export const DELIVERY_MIRROR_URL = "https://testnet.mirrornode.hedera.com/api/v1";
const poolLookupAbi = parseAbi([
  "function factory() view returns (address)",
  "function getPool(address tokenA, address tokenB, uint24 fee) view returns (address)",
]);

/** Resolve the exact pool traded by the treasury, then freeze both ends of its log query. */
export async function buildDelivery(now = Date.now()) {
  const factory = await publicClient.readContract({
    address: SS.swapRouter, abi: poolLookupAbi, functionName: "factory",
  });
  const pool = await publicClient.readContract({
    address: factory, abi: poolLookupAbi, functionName: "getPool", args: [SS.whbar.evm, SS.usdc.evm, SS.fee],
  });
  if (pool === zeroAddress) throw new Error("SaucerSwap has no WHBAR/USDC pool at the configured fee");

  const end = Math.floor(now / 1000) - 60;
  const to = `${end}.000000000`;
  const maxMinutes = 24 * 60;
  for (const minutes of [10, 60, maxMinutes]) {
    const spec: DeliverySpec = { source: "hedera-mirror", pool, from: `${end - minutes * 60}.000000000`, to };
    const canonical = await fetchDeliverySnapshot(spec, DELIVERY_MIRROR_URL);
    if (canonical === "[]") {
      if (minutes < maxMinutes) continue;
      console.log("PACT Data: no pool logs in the 24-hour window. Delivering an empty snapshot.");
    }
    return { spec, canonical, hash: deliveryHash(canonical) };
  }
  throw new Error("No delivery window selected");
}

import { keccak256, toBytes } from "viem";
import { z } from "zod";

export const deliverySpecSchema = z.object({
  source: z.literal("hedera-mirror"),
  pool: z.string().regex(/^0x[0-9a-fA-F]{40}$/),
  from: z.string(),
  to: z.string(),
});
export type DeliverySpec = z.infer<typeof deliverySpecSchema>;

const mirrorLog = z.object({
  timestamp: z.string().regex(/^\d{1,10}\.\d{9}$/),
  transaction_hash: z.string(),
  topics: z.array(z.string()),
  data: z.string(),
  index: z.number().int().nonnegative().optional(),
});
const mirrorPage = z.object({
  logs: z.array(mirrorLog),
  links: z.object({ next: z.string().nullable() }),
});
const MAX_LOGS = 100;

/** Compact JSON with object keys sorted lexicographically at every depth. Array order is significant. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean" || Number.isFinite(value)) {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${Array.from(value, canonicalJson).join(",")}]`;
  if (typeof value === "object" && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)) {
    const object = value as Record<string, unknown>;
    const fields = Object.keys(object).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(object[key])}`);
    return `{${fields.join(",")}}`;
  }
  throw new TypeError("Expected a JSON value");
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Earliest 100 logs by consensus time and log index. Preserve duplicate events and indexed topic order. */
export function snapshotFromLogs(rawMirrorLogs: readonly z.input<typeof mirrorLog>[]): string {
  const rows = rawMirrorLogs.map(({ timestamp, transaction_hash, topics, data, index }) => ({
    time: timestamp.padStart(20, "0"), // 10 seconds digits, a dot, and 9 nanoseconds digits
    index: index ?? 0,
    json: canonicalJson({ timestamp, transaction_hash, topics, data }),
  }));
  rows.sort((a, b) => compare(a.time, b.time) || a.index - b.index || compare(a.json, b.json));
  return `[${rows.slice(0, MAX_LOGS).map(row => row.json).join(",")}]`;
}

export function deliveryHash(canonical: string) {
  return keccak256(toBytes(canonical));
}

/** Rebuild the committed UTF-8 JSON from a Mirror Node REST base URL ending in /api/v1. */
export async function fetchDeliverySnapshot(spec: DeliverySpec, mirrorUrl: string, fetchImpl = fetch): Promise<string> {
  const first = new URL(`${mirrorUrl.replace(/\/+$/, "")}/contracts/${encodeURIComponent(spec.pool)}/results/logs`);
  first.searchParams.append("timestamp", `gte:${spec.from}`);
  first.searchParams.append("timestamp", `lte:${spec.to}`);
  first.searchParams.set("order", "asc");
  first.searchParams.set("limit", String(MAX_LOGS));

  const logs: z.output<typeof mirrorLog>[] = [];
  const visited = new Set<string>();
  let url: URL = first;
  for (;;) {
    if (url.origin !== first.origin || url.pathname !== first.pathname || visited.has(url.href)) {
      throw new Error("Invalid Mirror Node pagination link");
    }
    visited.add(url.href);
    const response = await fetchImpl(url.href);
    if (!response.ok) throw new Error(`Mirror Node returned HTTP ${response.status}`);
    const page = mirrorPage.parse(await response.json());
    logs.push(...page.logs);
    if (logs.length >= MAX_LOGS || !page.links.next) break;
    if (!page.logs.length) throw new Error("Empty Mirror Node page with a continuation");
    url = new URL(page.links.next, url);
  }
  return snapshotFromLogs(logs);
}

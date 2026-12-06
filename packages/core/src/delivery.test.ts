import { describe, expect, it } from "vitest";
import { canonicalJson, deliveryHash, fetchDeliverySnapshot, snapshotFromLogs } from "./delivery";

const log = (t: string, i: number) => ({ timestamp: t, transaction_hash: `0x${i}`, topics: ["0xa", "0xb"], data: "0x1", index: i });

describe("delivery snapshot", () => {
  it("sorts keys at every depth and keeps array order", () => {
    expect(canonicalJson({ b: [2, 1], a: { d: 1, c: null } })).toBe('{"a":{"c":null,"d":1},"b":[2,1]}');
  });

  it("orders by consensus time then log index, whatever order the Mirror Node returned", () => {
    const a = snapshotFromLogs([log("200.000000001", 0), log("9.000000000", 1), log("200.000000000", 5)]);
    const b = snapshotFromLogs([log("200.000000000", 5), log("200.000000001", 0), log("9.000000000", 1)]);
    expect(a).toBe(b);
    expect(JSON.parse(a).map((r: { timestamp: string }) => r.timestamp)).toEqual(["9.000000000", "200.000000000", "200.000000001"]);
    expect(deliveryHash(a)).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it("refetches the same bytes from a paginated mirror and refuses links to another host", async () => {
    const pages: Record<string, unknown> = {
      first: { logs: [log("2.000000000", 0)], links: { next: "/api/v1/contracts/0x0000000000000000000000000000000000000001/results/logs?page=2" } },
      second: { logs: [log("1.000000000", 0)], links: { next: null } },
    };
    const fetchImpl = (async (url: string) => new Response(JSON.stringify(url.includes("page=2") ? pages.second : pages.first))) as typeof fetch;
    const spec = { source: "hedera-mirror" as const, pool: "0x0000000000000000000000000000000000000001", from: "0.0", to: "9.0" };
    const got = await fetchDeliverySnapshot(spec, "https://mirror.example/api/v1", fetchImpl);
    expect(got).toBe(snapshotFromLogs([log("1.000000000", 0), log("2.000000000", 0)]));

    const evil = (async () => new Response(JSON.stringify({ logs: [log("1.000000000", 0)], links: { next: "https://evil.example/x" } }))) as typeof fetch;
    await expect(fetchDeliverySnapshot(spec, "https://mirror.example/api/v1", evil)).rejects.toThrow(/pagination/);
  });
});

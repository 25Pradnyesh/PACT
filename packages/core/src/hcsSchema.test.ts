import { describe, expect, it } from "vitest";
import { decodeHcsMessage, encodeHcsMessage } from "./hcsSchema.js";

const base = {
  v: 1 as const,
  coalitionId: `0x${"ab".repeat(32)}`,
  correlationId: "c-1",
  actor: "treasury.pactdemo.eth",
  origin: "real" as const,
  ts: 1_765_000_000_000,
};

describe("hcsSchema", () => {
  it("round-trips bigints through the wire format", () => {
    const wire = encodeHcsMessage({ ...base, type: "DEPOSIT", data: { amountTinybar: 123456789012345678n, txId: "0.0.1@1.2" } });
    expect(wire).toContain('"amountTinybar":"123456789012345678"');
    const m = decodeHcsMessage(wire);
    expect(m?.type).toBe("DEPOSIT");
    if (m?.type === "DEPOSIT") expect(m.data.amountTinybar).toBe(123456789012345678n);
  });

  it("rejects malformed messages", () => {
    expect(decodeHcsMessage("not json")).toBeNull();
    expect(decodeHcsMessage(JSON.stringify({ ...base, type: "DEPOSIT", data: { amountTinybar: 1.5, txId: null } }))).toBeNull();
    expect(decodeHcsMessage(JSON.stringify({ ...base, type: "NOPE", data: {} }))).toBeNull();
  });
});

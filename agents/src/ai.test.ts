import { describe, expect, it } from "vitest";
import { decodeHcsMessage, encodeHcsMessage } from "@pact/core";
import { finalDecision } from "./ai.js";

const ai = (proposal: "join" | "decline" | "swap" | "wait") => ({ proposal, rationale: "r", model: "m" });

describe("finalDecision: guardrails keep a hard veto over the AI", () => {
  it("never acts when the rules fail, whatever the AI says", () => {
    expect(finalDecision(ai("swap"), false)).toBe(false);
    expect(finalDecision(ai("join"), false)).toBe(false);
    expect(finalDecision(null, false)).toBe(false);
  });
  it("acts when the rules pass and the AI agrees", () => {
    expect(finalDecision(ai("swap"), true)).toBe(true);
    expect(finalDecision(ai("join"), true)).toBe(true);
  });
  it("lets the AI be more cautious than the rules", () => {
    expect(finalDecision(ai("wait"), true)).toBe(false);
    expect(finalDecision(ai("decline"), true)).toBe(false);
  });
  it("falls back to the rules when the advisor is off", () => {
    expect(finalDecision(null, true)).toBe(true);
  });
});

describe("AI_PROPOSAL HCS message", () => {
  const msg = {
    v: 1,
    coalitionId: `0x${"ab".repeat(32)}`,
    correlationId: "c1",
    actor: "treasury.pactdemo.eth",
    origin: "real",
    ts: 1,
    type: "AI_PROPOSAL",
    data: { decision: "treasury_swap", proposal: "swap", rationale: "Slippage 11 bps, 5.32 USDC saved.", model: "claude-opus-5-5", rulesPass: true, executed: true },
  } as const;

  it("round-trips through the schema and fits one HCS message", () => {
    const wire = encodeHcsMessage(msg);
    expect(decodeHcsMessage(wire)?.type).toBe("AI_PROPOSAL");
    expect(new TextEncoder().encode(wire.replace(/"rationale":"[^"]*"/, `"rationale":"${"x".repeat(280)}"`)).length).toBeLessThan(1024);
  });
  it("rejects a rationale over 280 characters", () => {
    expect(decodeHcsMessage(encodeHcsMessage({ ...msg, data: { ...msg.data, rationale: "x".repeat(281) } }))).toBeNull();
  });
});

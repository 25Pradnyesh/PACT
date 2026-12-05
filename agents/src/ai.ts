import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { opt } from "./lib/env.js";

/**
 * C7: AI decision layer. Before each money decision an LLM reads the live numbers and
 * proposes an action with a one-line rationale. The deterministic guardrails keep a hard
 * veto: money moves only if the AI proposes acting AND the rules pass, so the AI can make
 * an agent more cautious but can never push it past its limits.
 */
export const AI_MODEL = "claude-opus-5-5";

export type DecisionKind = "buyer_join" | "treasury_swap";
const ACTIONS = { buyer_join: ["join", "decline"], treasury_swap: ["swap", "wait"] } as const;
type Action<K extends DecisionKind> = (typeof ACTIONS)[K][number];

export interface AiProposal<K extends DecisionKind = DecisionKind> {
  proposal: Action<K>;
  rationale: string;
  model: string;
}

const SYSTEM = `You are the decision advisor for one autonomous agent in PACT, a group-buying protocol on Hedera testnet.
You receive the agent's role, its policy limits and the live numbers. Propose the action that best serves this agent.
Hard guardrails are checked separately in code and always win, so judge on value and risk, not on rule-checking alone.
All money amounts are integers in their smallest unit: micro-USDC (1 USDC = 1,000,000) and tinybar (1 HBAR = 100,000,000).
Write the rationale as one plain sentence under 200 characters that cites the deciding numbers in USDC or HBAR.`;

let client: Anthropic | null | undefined;
function getClient(): Anthropic | null {
  if (client === undefined) client = opt("ANTHROPIC_API_KEY") || opt("ANTHROPIC_AUTH_TOKEN") ? new Anthropic() : null;
  return client;
}

/** True when an API credential is configured; otherwise agents run on rules alone. */
export const aiEnabled = (): boolean => getClient() !== null;

/**
 * Ask the model for a proposal. Returns null when the advisor is off or the call fails,
 * so an outage never blocks or moves money: the caller then falls back to the rules.
 */
export async function propose<K extends DecisionKind>(kind: K, role: string, facts: Record<string, unknown>): Promise<AiProposal<K> | null> {
  const c = getClient();
  if (!c) return null;
  const schema = z.object({ action: z.enum(ACTIONS[kind]), rationale: z.string() });
  try {
    const res = await c.beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default", // a safety decline is retried server-side on a fallback model
      output_config: { effort: "low", format: zodOutputFormat(schema) },
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: `Agent role: ${role}\nDecision: ${kind} (choose one of: ${ACTIONS[kind].join(", ")})\nLive data:\n${JSON.stringify(facts, (_k, v) => (typeof v === "bigint" ? v.toString() : v), 2)}`,
        },
      ],
    });
    if (res.stop_reason === "refusal" || !res.parsed_output) return null;
    return { proposal: res.parsed_output.action as Action<K>, rationale: res.parsed_output.rationale.slice(0, 280), model: res.model };
  } catch (e) {
    console.warn(`  ⚠ AI advisor unavailable (${(e as Error).message.slice(0, 120)}), rules decide alone`);
    return null;
  }
}

/** The veto rule: act only when the rules pass and the AI (if on) agrees. */
export function finalDecision(ai: AiProposal | null, rulesPass: boolean): boolean {
  if (!rulesPass) return false;
  return ai === null || ai.proposal === "join" || ai.proposal === "swap";
}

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

// Gemini (free tier via Google AI Studio) wins when its key is set; else Claude; else rules only.
// If Gemini fails, Claude is tried when its key is also set.
const GEMINI_MODEL = opt("GEMINI_MODEL") || "gemini-flash-latest";
const hasClaude = () => Boolean(opt("ANTHROPIC_API_KEY") || opt("ANTHROPIC_AUTH_TOKEN"));
// shortcut: per-process breaker; once Gemini fails both tries it is skipped for the rest of the run.
let geminiDown = false;
const provider = (): "gemini" | "anthropic" | null =>
  opt("GEMINI_API_KEY") ? "gemini" : opt("ANTHROPIC_API_KEY") || opt("ANTHROPIC_AUTH_TOKEN") ? "anthropic" : null;

let client: Anthropic | undefined;

/** True when an API credential is configured; otherwise agents run on rules alone. */
export const aiEnabled = (): boolean => provider() !== null;
/** The model the advisor will call, for logs. */
export const aiModel = (): string => (provider() === "gemini" ? GEMINI_MODEL : AI_MODEL);

const json = (v: unknown) => JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x), 2);

/**
 * Ask the model for a proposal. Returns null when the advisor is off or the call fails,
 * so an outage never blocks or moves money: the caller then falls back to the rules.
 */
export async function propose<K extends DecisionKind>(kind: K, role: string, facts: Record<string, unknown>): Promise<AiProposal<K> | null> {
  const p = provider();
  if (!p) return null;
  const schema = z.object({ action: z.enum(ACTIONS[kind]), rationale: z.string() });
  const prompt = `Agent role: ${role}
Decision: ${kind} (choose one of: ${ACTIONS[kind].join(", ")})
Live data:
${json(facts)}`;
  try {
    let out: z.infer<typeof schema> | null = null;
    let model = GEMINI_MODEL;
    if (p === "gemini" && !geminiDown) {
      // shortcut: one retry, the free tier occasionally times out or returns an off-schema reply
      const ask = () => askGemini(prompt, ACTIONS[kind], schema).catch((e: Error) => (console.warn(`  ⚠ Gemini: ${e.message.slice(0, 120)}`), { out: null, model: GEMINI_MODEL }));
      ({ out, model } = await ask());
      if (!out) ({ out, model } = await ask());
      if (!out) {
        geminiDown = true;
        console.warn(`  ⚠ Gemini unavailable, ${hasClaude() ? "using Claude" : "rules decide alone"} for the rest of this run`);
      }
    }
    if (!out && (p === "anthropic" || hasClaude())) {
      client ??= new Anthropic();
      const res = await client.beta.messages.parse({
        model: AI_MODEL,
        max_tokens: 2000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default", // a safety decline is retried server-side on a fallback model
        output_config: { effort: "low", format: zodOutputFormat(schema) },
        system: SYSTEM,
        messages: [{ role: "user", content: prompt }],
      });
      out = res.stop_reason === "refusal" ? null : res.parsed_output;
      model = res.model;
    }
    if (!out) return null;
    return { proposal: out.action as Action<K>, rationale: out.rationale.slice(0, 280), model };
  } catch (e) {
    console.warn(`  ⚠ AI advisor unavailable (${(e as Error).message.slice(0, 160)}), rules decide alone`);
    return null;
  }
}

/** Gemini REST generateContent with a JSON response schema; the reply is re-validated with zod. */
async function askGemini<S extends z.ZodType>(prompt: string, actions: readonly string[], schema: S): Promise<{ out: z.infer<S> | null; model: string }> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": opt("GEMINI_API_KEY")! },
    signal: AbortSignal.timeout(20_000), // replies take ~5 s; worst case with the retry stays inside the breach deadlines
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        thinkingConfig: { thinkingLevel: "low" }, // a short, numeric decision: keep latency down
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: { action: { type: "STRING", enum: actions }, rationale: { type: "STRING" } },
          required: ["action", "rationale"],
        },
      },
    }),
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 120)}`);
  const body = (await res.json()) as { modelVersion?: string; candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = body.candidates?.[0]?.content?.parts?.map((x) => x.text ?? "").join("") ?? "";
  let raw: unknown = null;
  try {
    raw = JSON.parse(text);
  } catch {
    /* falls through to the schema check below */
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) console.warn(`  ⚠ Gemini reply rejected: ${text.slice(0, 120) || "(empty)"}`);
  return { out: parsed.success ? parsed.data : null, model: body.modelVersion ?? GEMINI_MODEL };
}

/** The veto rule: act only when the rules pass and the AI (if on) agrees. */
export function finalDecision(ai: AiProposal | null, rulesPass: boolean): boolean {
  if (!rulesPass) return false;
  return ai === null || ai.proposal === "join" || ai.proposal === "swap";
}

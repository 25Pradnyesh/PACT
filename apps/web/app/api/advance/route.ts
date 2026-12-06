import { STATES, UserError, advance } from "@pact/agents/live";

// The treasury step quotes, swaps on SaucerSwap and pays the supplier in one call.
export const maxDuration = 300;

/** Move a web group buy forward. Idempotent: reads the escrow on-chain and does only what is still missing. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { coalitionId?: unknown } | null;
  try {
    const r = await advance(typeof body?.coalitionId === "string" ? body.coalitionId : "");
    return Response.json({ ...r, state: STATES.indexOf(r.state) });
  } catch (e) {
    if (e instanceof UserError) return Response.json({ error: e.message }, { status: 400 });
    console.error("advance failed", String((e as Error).message).replace(/https?:\/\/\S+/g, "[url]")); // RPC URLs can carry provider tokens
    return Response.json({ error: "The agents hit a problem on this step. It is safe to retry." }, { status: 502 });
  }
}

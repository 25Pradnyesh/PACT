import { connection } from "next/server";
import { UserError, join, joinOffer } from "@pact/agents/live";

export const maxDuration = 120;

// The offer needs a live swap quote and a balance read (~6 s); reuse it briefly so the page opens fast.
let cached: { at: number; body: Awaited<ReturnType<typeof joinOffer>> } | null = null;
const OFFER_TTL_MS = 20_000;

/** The offer, with the user's share at today's live swap price. */
export async function GET() {
  await connection();
  if (!cached || Date.now() - cached.at > OFFER_TTL_MS) cached = { at: Date.now(), body: await joinOffer() };
  return Response.json(cached.body, { headers: { "Cache-Control": "no-store" } });
}

/** Open a group buy with the caller's wallet as buyer A. Bots fund only after the user deposits. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { address?: unknown } | null;
  try {
    return Response.json(await join(String(body?.address ?? "")));
  } catch (e) {
    if (e instanceof UserError) return Response.json({ error: e.message }, { status: 400 });
    console.error("join failed", (e as Error).message);
    return Response.json({ error: "Could not open a group right now. Try again in a minute." }, { status: 502 });
  }
}

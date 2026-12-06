import { connection } from "next/server";
import { UserError, join, joinOffer } from "@pact/agents/live";

export const maxDuration = 120;

// The offer needs a live swap quote and a balance read (~6 s); reuse it briefly so the page opens fast.
let cached: { at: number; body: Awaited<ReturnType<typeof joinOffer>> } | null = null;
const OFFER_TTL_MS = 20_000;

/** The offer, with the user's share at today's live swap price. */
export async function GET() {
  await connection();
  if (cached && Date.now() - cached.at < OFFER_TTL_MS) return Response.json(cached.body, { headers: { "Cache-Control": "no-store" } });
  const body = await joinOffer();
  cached = body.open ? { at: Date.now(), body } : null; // never keep a failure: the next visitor retries
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}

// shortcut: per server instance, not global; enough to stop one client looping. Use a shared store if abused.
const opened = new Map<string, number[]>();
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 3;
function limited(key: string): boolean {
  const now = Date.now();
  const recent = (opened.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) return true;
  opened.set(key, [...recent, now]);
  return false;
}

/** Open a group buy with the caller's wallet as buyer A. Bots fund only after the user deposits. */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (limited(ip)) return Response.json({ error: "Too many new groups from this connection. Wait 10 minutes, or continue the one you opened." }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { address?: unknown } | null;
  try {
    return Response.json(await join(typeof body?.address === "string" ? body.address : ""));
  } catch (e) {
    if (e instanceof UserError) return Response.json({ error: e.message }, { status: 400 });
    console.error("join failed", String((e as Error).message).replace(/https?:\/\/\S+/g, "[url]")); // RPC URLs can carry provider tokens
    return Response.json({ error: "Could not open a group right now. Try again in a minute." }, { status: 502 });
  }
}

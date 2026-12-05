"use client";

import { useEffect, useState } from "react";
import type { CoalitionProjection } from "@pact/core";
import { fetchTopicMessages, type HcsEnvelope } from "@/lib/hcs";
import { pickCoalition, toEvents, type LiveStatus } from "@/lib/live";
import { PUBLIC_ENV } from "@/lib/public-env";

const POLL_MS = 5000;

/**
 * Reads the HCS topic from the Mirror Node, then keeps polling for new messages so a run in
 * progress updates on screen. `?id=0x…` in the URL picks a coalition; otherwise the newest.
 */
export function useLiveCoalition(): { status: LiveStatus; coalition: CoalitionProjection | null; all: CoalitionProjection[] } {
  const [envelopes, setEnvelopes] = useState<HcsEnvelope[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Read once on the client; nothing renders from it until the topic data arrives, so no hydration mismatch.
  const [wantedId] = useState<string | null>(() => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("id")));
  const topicId = PUBLIC_ENV.topicId;

  useEffect(() => {
    if (!topicId) return;
    const controller = new AbortController();
    let last = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      try {
        const batch = await fetchTopicMessages(topicId, { afterSequence: last || undefined, signal: controller.signal });
        if (controller.signal.aborted) return;
        if (batch.length) last = Math.max(last, ...batch.map((m) => m.sequenceNumber));
        setEnvelopes((prev) => (prev ? (batch.length ? [...prev, ...batch] : prev) : batch));
        setError(null);
      } catch (e) {
        if (!controller.signal.aborted) setError((e as Error).message);
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(load, POLL_MS);
      }
    };
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [topicId]);

  if (!topicId) return { status: { kind: "demo", reason: "no-topic" }, coalition: null, all: [] };
  if (envelopes === null) {
    return error ? { status: { kind: "demo", reason: "error", detail: error }, coalition: null, all: [] } : { status: { kind: "loading" }, coalition: null, all: [] };
  }
  const { all, chosen } = pickCoalition(toEvents(envelopes), { id: wantedId, escrowAddress: PUBLIC_ENV.escrowAddress, topicId });
  if (!chosen) return { status: { kind: "demo", reason: "no-runs" }, coalition: null, all };
  return { status: { kind: "live", topicId, coalitions: all.length }, coalition: chosen, all };
}

/** Treasury HBAR and USDC balances from the Mirror Node account endpoint. */
export function useTreasuryBalances(): { hbarTinybar: bigint; usdcMicro: bigint } | null {
  const [balances, setBalances] = useState<{ hbarTinybar: bigint; usdcMicro: bigint } | null>(null);
  const id = PUBLIC_ENV.treasuryId;
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    fetch(`${PUBLIC_ENV.mirrorUrl}/accounts/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((acct: { balance: { balance: number; tokens: { token_id: string; balance: number }[] } }) => {
        const usdc = acct.balance.tokens.find((t) => t.token_id === "0.0.5449")?.balance ?? 0;
        setBalances({ hbarTinybar: BigInt(acct.balance.balance), usdcMicro: BigInt(usdc) });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [id]);
  return balances;
}

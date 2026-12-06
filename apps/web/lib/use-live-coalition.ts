"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { fetchTopicMessages } from "@/lib/hcs";
import { selectLive, type LiveTopic, type TopicRead } from "@/lib/live";
import { PUBLIC_ENV } from "@/lib/public-env";

const POLL_MS = 5000;

/**
 * Reads the HCS topic from the Mirror Node and keeps polling so a run in progress updates on screen.
 * The coalition follows `?id=0x…` reactively (client-side navigation and back/forward included);
 * with no id it is the newest run. Callers must sit inside a <Suspense> boundary (useSearchParams).
 */
export function useLiveCoalition(): LiveTopic {
  const wantedId = useSearchParams().get("id");
  return selectLive(useTopicEnvelopes(), wantedId, PUBLIC_ENV.escrowAddress);
}

/** The whole topic without reading the URL, so the page around it can prerender (landing replay). */
export function useRecordedTopic(): LiveTopic {
  return selectLive(useTopicEnvelopes(), null, PUBLIC_ENV.escrowAddress);
}

function useTopicEnvelopes(): TopicRead {
  const [read, setRead] = useState<Omit<TopicRead, "topicId">>({ envelopes: null, error: null, updatedAt: 0 });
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
        // Dedupe by sequence number: a retried poll must never double-count a deposit.
        const fresh = batch.filter((m) => m.sequenceNumber > last);
        if (fresh.length) last = Math.max(last, ...fresh.map((m) => m.sequenceNumber));
        setRead((prev) => ({ envelopes: prev.envelopes ? (fresh.length ? [...prev.envelopes, ...fresh] : prev.envelopes) : fresh, error: null, updatedAt: Date.now() }));
      } catch (e) {
        if (!controller.signal.aborted) setRead((prev) => ({ ...prev, error: (e as Error).message }));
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

  return { ...read, topicId: topicId ?? "" };
}

export type TreasuryBalances = { state: "loading" } | { state: "unknown"; detail: string } | { state: "ok"; hbarTinybar: bigint; usdcMicro: bigint; readAt: number };

/** Current treasury HBAR and USDC balances from the Mirror Node. Unknown is never shown as zero. */
export function useTreasuryBalances(): TreasuryBalances {
  const id = PUBLIC_ENV.treasuryId;
  const [balances, setBalances] = useState<TreasuryBalances>(id ? { state: "loading" } : { state: "unknown", detail: "no treasury account configured" });
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    fetch(`${PUBLIC_ENV.mirrorUrl}/accounts/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((acct: { balance: { balance: number; tokens: { token_id: string; balance: number }[] } }) => {
        const usdc = acct.balance.tokens.find((t) => t.token_id === "0.0.5449")?.balance ?? 0; // listed tokens only; absent = not associated = 0
        setBalances({ state: "ok", hbarTinybar: BigInt(acct.balance.balance), usdcMicro: BigInt(usdc), readAt: Date.now() });
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setBalances({ state: "unknown", detail: e.message });
      });
    return () => controller.abort();
  }, [id]);
  return balances;
}

"use client";

import { CoalitionLiveView } from "@/components/coalition/coalition-live-view";
import { DataSourceBanner } from "@/components/data-source-banner";
import { EvidenceView } from "@/components/evidence/evidence-view";
import { TreasuryView } from "@/components/treasury/treasury-view";
import { minSavingsOf, RESERVE_FLOOR_TINYBAR, toAgents, toCoalition, toFeed, toQuotes, toSwapDecision } from "@/lib/live";
import { PUBLIC_AGENTS } from "@/lib/public-env";
import { useLiveCoalition, useTreasuryBalances } from "@/lib/use-live-coalition";
import * as M from "@/mock";

const READY = { status: "ready" } as const;

export function LiveCoalitionPage() {
  const { status, coalition } = useLiveCoalition();
  if (!coalition) {
    return (
      <CoalitionLiveView
        agents={M.MOCK_AGENTS}
        coalition={M.MOCK_COALITION_SETTLED}
        breachedCoalition={M.MOCK_COALITION_BREACHED}
        expiredCoalition={M.MOCK_COALITION_EXPIRED}
        quotes={M.MOCK_QUOTES}
        minSavingsUsdc={M.MOCK_MIN_SAVINGS_USDC}
        feed={M.MOCK_HCS_FEED}
        loadState={status.kind === "loading" ? { status: "loading" } : READY}
        banner={<DataSourceBanner status={status} />}
      />
    );
  }
  return (
    <CoalitionLiveView
      agents={toAgents(coalition, PUBLIC_AGENTS)}
      coalition={toCoalition(coalition, PUBLIC_AGENTS)}
      quotes={toQuotes(coalition)}
      minSavingsUsdc={minSavingsOf(coalition)}
      feed={toFeed(coalition)}
      loadState={READY}
      showDemoControls={false}
      banner={<DataSourceBanner status={status} />}
    />
  );
}

export function LiveTreasuryPage() {
  const { status, coalition } = useLiveCoalition();
  const balances = useTreasuryBalances();
  const decision = coalition ? toSwapDecision(coalition) : null;

  if (!coalition || !decision) {
    const shown = coalition && !decision ? ({ kind: "demo", reason: "no-swap" } as const) : status;
    return (
      <TreasuryView
        hbarTinybar={M.MOCK_TREASURY_BALANCES.hbarTinybar}
        usdcMicro={M.MOCK_TREASURY_BALANCES.usdcMicro}
        reserveFloorTinybar={M.MOCK_TREASURY_BALANCES.reserveFloorTinybar}
        quote={M.MOCK_SWAP_QUOTE}
        guardrailsPass={M.MOCK_GUARDRAILS_PASS}
        guardrailsReject={M.MOCK_GUARDRAILS_REJECT}
        ledger={M.MOCK_LEDGER}
        loadState={status.kind === "loading" ? { status: "loading" } : READY}
        banner={<DataSourceBanner status={shown} />}
      />
    );
  }
  return (
    <TreasuryView
      hbarTinybar={balances?.hbarTinybar ?? 0n}
      usdcMicro={balances?.usdcMicro ?? 0n}
      reserveFloorTinybar={RESERVE_FLOOR_TINYBAR}
      quote={decision.quote}
      guardrailsPass={decision.guardrails}
      ledger={coalition.ledger}
      state={decision.guardrails.ok ? "pass" : "rejected"}
      loadState={READY}
      showDemoControls={false}
      banner={<DataSourceBanner status={status} />}
    />
  );
}

export function LiveEvidencePage() {
  const { status, coalition } = useLiveCoalition();
  if (!coalition) {
    return (
      <EvidenceView
        items={M.MOCK_EVIDENCE}
        loadState={status.kind === "loading" ? { status: "loading" } : READY}
        banner={<DataSourceBanner status={status} />}
      />
    );
  }
  return <EvidenceView items={coalition.evidence} loadState={READY} showDemoControls={false} banner={<DataSourceBanner status={status} />} />;
}

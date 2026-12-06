"use client";

import { ArrowRight } from "lucide-react";
import { DataSourceBanner, PactGate } from "@/components/data-source-banner";
import { PageHeader } from "@/components/pact/page-header";
import { AgentAvatar, Panel, Pill, TextLink } from "@/components/pact/ui";
import { formatUsdc } from "@/lib/format";
import { realizedSavings, shortId, STATE_LABEL } from "@/lib/pact-data";
import type { PactRecord } from "@/lib/use-pact-data";

const MARKET_HEADER = <PageHeader title="The market" description="A live view of agent demand, coalitions and underwriting on Hedera." art="market" />;

export function MarketView() {
  return <PactGate header={MARKET_HEADER}>{(data) => <MarketBody data={data} />}</PactGate>;
}

function MarketBody({ data }: { data: PactRecord }) {
  const { coalition, quotes, agents, coalitions } = data;
  const baselines = quotes.filter((q) => q.kind === "baseline");
  const demand = baselines.reduce((sum, q) => sum + q.priceUsdc, 0n);
  const saved = realizedSavings(coalitions);
  const buyers = agents.filter((a) => a.role === "buyer");
  const underwriters = agents.filter((a) => a.role === "underwriter").length;

  const stats = [
    { value: formatUsdc(demand), label: "Total demand", green: false },
    { value: formatUsdc(saved.totalUsdc), label: `Saved by buyers across ${saved.settled} settled ${saved.settled === 1 ? "coalition" : "coalitions"}`, green: saved.totalUsdc > 0n },
    { value: String(coalitions.length), label: coalitions.length === 1 ? "Coalition on record" : "Coalitions on record", green: false },
    { value: String(underwriters), label: underwriters === 1 ? "Underwriter" : "Underwriters", green: false },
  ];

  return (
    <>
      {MARKET_HEADER}
      <div className="mb-5">
        <DataSourceBanner status={data.status} />
      </div>

      <Panel className="mb-7 grid grid-cols-2 gap-y-4 p-0 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="border-engrave px-6 py-4 md:border-l md:first:border-l-0">
            <p className={`font-heading text-[26px] leading-none tabular-nums ${s.green ? "text-note" : "text-ink"}`}>{s.value}</p>
            <p className="mt-2 text-[13px] text-ink-muted">{s.label}</p>
          </div>
        ))}
      </Panel>

      <div className="grid gap-7 lg:grid-cols-[1.35fr_1fr]">
        <section className="min-w-0" aria-labelledby="demand-title">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="demand-title" className="font-heading text-[22px] text-ink">Buyer demand</h2>
            <TextLink href="/agents?role=buyer">View all</TextLink>
          </div>
          <ul className="grid gap-4 sm:grid-cols-3">
            {buyers.map((b, bi) => {
              const budget = baselines.filter((q) => q.forBuyer === b.ensName).reduce((s, q) => s + q.priceUsdc, 0n);
              const lots = baselines.filter((q) => q.forBuyer === b.ensName).reduce((s, q) => s + q.lots, 0);
              const joined = coalition.members.some((m) => m.ensName === b.ensName);
              return (
                <li key={b.ensName} className="min-w-0 rounded-xl border border-engrave bg-surface p-4">
                  <AgentAvatar role="buyer" index={bi} />
                  <p className="mt-3 font-heading text-[15px] leading-snug break-all text-ink">
                    {b.ensName}
                  </p>
                  <p className="text-[12px] text-ink-muted">
                    {coalition.skuId}, {lots} {lots === 1 ? "lot" : "lots"}
                  </p>
                  <p className="mt-3 text-[12px] text-ink-muted">Budget</p>
                  <p className="text-[17px] font-semibold tabular-nums text-ink">{formatUsdc(budget)}</p>
                  <Pill tone="green" className="mt-2">
                    {joined ? "In coalition" : "Buying"}
                  </Pill>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="min-w-0" aria-labelledby="coalitions-title">
          <h2 id="coalitions-title" className="mb-3 font-heading text-[22px] text-ink">
            Coalitions
          </h2>
          <Panel className="p-2">
            <ul>
              {coalitions.map((c) => {
                const s = STATE_LABEL[c.state];
                return (
                  <li key={c.id} className="border-b border-engrave/70 last:border-b-0">
                    {/* Full load so the coalition page reads ?id on mount */}
                    <a
                      href={`/coalition?id=${c.id}`}
                      className="flex items-center gap-3 rounded-lg px-3 py-3 outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ink"
                    >
                      <span className="w-16 shrink-0 font-semibold text-ink">{shortId(c.id)}</span>
                      <span className="min-w-0 flex-1 truncate text-[13px] text-ink-muted">
                        {c.skuId}, {c.buyers} buyers
                      </span>
                      <Pill tone={s.tone}>{s.label}</Pill>
                      <ArrowRight className="size-4 shrink-0 text-ink" aria-hidden="true" />
                    </a>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </section>
      </div>
    </>
  );
}

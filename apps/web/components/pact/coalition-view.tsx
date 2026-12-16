"use client";

import { Check, UsersRound } from "lucide-react";
import { DataSourceBanner, PactGate } from "@/components/data-source-banner";
import { EscrowCheck } from "@/components/pact/escrow-check";
import { PageHeader } from "@/components/pact/page-header";
import { ActionLink, AgentAvatar, Panel, Pill, Row } from "@/components/pact/ui";
import { formatHbar, formatUsdc } from "@/lib/format";
import { CoalitionState } from "@pact/core";
import { currentStep, savingsLabel, shortId, STATE_LABEL, STEPS } from "@/lib/pact-data";
import type { PactRecord } from "@/lib/use-pact-data";
import { cn } from "@/lib/utils";
import { displayActor } from "@/lib/replay";

const ROW = 64;
const GAP = 16;

export function CoalitionView() {
  return <PactGate header={<PageHeader back={{ href: "/market", label: "Coalitions" }} title="Coalition" />}>{(data) => <CoalitionBody data={data} />}</PactGate>;
}

function CoalitionBody({ data }: { data: PactRecord }) {
  const { coalition, quotes } = data;
  const baselines = quotes.filter((q) => q.kind === "baseline");
  const group = quotes.find((q) => q.kind === "coalition");
  const lots = group?.lots ?? baselines.reduce((s, q) => s + q.lots, 0);
  const simulated = quotes.some((q) => q.origin === "simulated");
  const step = currentStep(coalition.state);
  const state = STATE_LABEL[coalition.state];
  const eco = coalition.economics;
  const savings = savingsLabel(coalition.state);
  // Each coalition names the escrow it was created in, so older runs keep reading the older contract.
  const created = data.feed.find((f) => f.message.type === "COALITION_CREATED")?.message;
  const escrow = created?.type === "COALITION_CREATED" ? created.data.escrow : undefined;

  const n = coalition.members.length;
  const height = n * ROW + (n - 1) * GAP;
  const mid = height / 2;

  const q = `?id=${coalition.id}`;
  const next = step < 3 ? { href: `/underwriting${q}`, label: "Review bond & execution" } : { href: `/activity${q}`, label: "See settlement & audit" };

  return (
    <>
      <PageHeader
        back={{ href: "/market", label: "Coalitions" }}
        title={`Coalition ${shortId(coalition.id)}`}
        description={
          <>
            <span>
              Group purchase of {coalition.skuId} for {lots} {lots === 1 ? "lot" : "lots"}
            </span>
            <Pill tone={state.tone}>{state.label}</Pill>
            {simulated ? <Pill tone="orange">Supplier quotes simulated</Pill> : null}
          </>
        }
      />
      <div className="mb-5">
        <DataSourceBanner status={data.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <Panel className="flex items-center overflow-x-auto bg-transparent">
          <div className="grid flex-1 grid-cols-1 items-center gap-4 sm:min-w-[440px] sm:grid-cols-[minmax(0,auto)_minmax(60px,1fr)_auto] sm:gap-0">
            <ul className="flex flex-col" style={{ gap: GAP }}>
              {coalition.members.map((m, mi) => {
                const budget = baselines.filter((q) => q.forBuyer === m.ensName).reduce((s, q) => s + q.priceUsdc, 0n);
                return (
                  <li key={m.ensName} className="flex items-center gap-3" style={{ height: ROW }}>
                    <AgentAvatar role="buyer" index={mi} />
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-ink">{displayActor(m.ensName)}</p>
                      <p className="text-[12px] text-ink-muted tabular-nums">
                        {formatUsdc(budget)} budget, {m.deposited ? "paid in" : coalition.state === CoalitionState.Expired ? "never paid in" : "not paid in yet"}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>

            <svg className="hidden h-full w-full sm:block" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true" style={{ height }}>
              {coalition.members.map((m, i) => {
                const y = ROW / 2 + i * (ROW + GAP);
                return (
                  <path
                    key={m.ensName}
                    d={`M4 ${y} C55 ${y} 45 ${mid} 96 ${mid}`}
                    fill="none"
                    stroke="var(--ink)"
                    strokeOpacity="0.55"
                    strokeWidth="1.25"
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
            </svg>

            <div className="rounded-xl bg-forest px-5 py-4 text-center text-white shadow-[0_2px_0_#123a24]">
              <UsersRound className="mx-auto size-5" aria-hidden="true" />
              <p className="mt-1 text-[14px] font-semibold">Coalition {shortId(coalition.id)}</p>
              <p className="text-[12px] text-white/80">
                {n} buyers, {lots} {lots === 1 ? "lot" : "lots"}
              </p>
            </div>
          </div>
        </Panel>

        <Panel>
          <dl>
            <Row label="Demand (total)" value={`${lots} ${lots === 1 ? "lot" : "lots"}`} />
            <Row label="Individual baselines" value={eco ? formatUsdc(eco.baselineTotalUsdc) : "No quote yet"} />
            <Row label="Group quote" value={group ? <span className="font-semibold text-note">{formatUsdc(group.priceUsdc)}</span> : "No quote yet"} />
            <Row label="Underwriter fee" value={formatHbar(coalition.underwriterFeeTinybar)} />
            <Row label="Total cost after fees" value={eco ? formatUsdc(eco.coalitionCostUsdc) : "Pending"} />
          </dl>
          <div className={cn("mt-3 flex items-baseline justify-between gap-3 rounded-lg px-4 py-3", savings.realized ? "bg-note-soft text-note" : "bg-secondary text-ink-muted")}>
            <span className="font-heading text-[18px]">{savings.label}</span>
            <span className="font-heading text-[22px] tabular-nums">{eco ? formatUsdc(eco.netSavingsUsdc) : "Pending"}</span>
          </div>
          {data.live ? <EscrowCheck escrow={escrow} coalitionId={coalition.id} hcsState={coalition.state} /> : null}
        </Panel>
      </div>

      <div className="mt-8 flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
        <ol className="grid flex-1 grid-cols-5 gap-2" aria-label="Coalition progress">
          {STEPS.map((s, i) => {
            const done = i < step;
            const current = i === step;
            return (
              <li key={s.title} className="relative flex flex-col items-center text-center" aria-current={current ? "step" : undefined}>
                {i > 0 ? (
                  <span className={cn("absolute top-4 left-[-50%] h-px w-full", done || current ? "bg-note" : "bg-engrave")} aria-hidden="true" />
                ) : null}
                <span
                  className={cn(
                    "relative z-10 flex size-8 items-center justify-center rounded-full border text-[13px] font-semibold",
                    done && "border-note bg-note text-white",
                    current && "border-brand bg-brand text-white ring-4 ring-brand/20",
                    !done && !current && "border-ink/60 bg-surface text-ink",
                  )}
                >
                  {done ? <Check className="size-4" aria-hidden="true" /> : i + 1}
                </span>
                <span className={cn("mt-2 text-[13px] font-medium", done ? "text-note" : "text-ink")}>{s.title}</span>
                <span className="text-[12px] text-ink-muted">{i === 0 && done ? `${n} agents` : s.note}</span>
              </li>
            );
          })}
        </ol>
        <ActionLink href={next.href} external={data.live} className="self-start xl:self-auto">
          {next.label}
        </ActionLink>
      </div>
    </>
  );
}

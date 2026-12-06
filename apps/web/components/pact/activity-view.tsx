"use client";

import { CircleAlert, CircleCheck, CircleSlash, ExternalLink, FileText } from "lucide-react";
import { CoalitionState, type HcsMessageType } from "@pact/core";
import { DataSourceBanner, PactGate } from "@/components/data-source-banner";
import { PageHeader } from "@/components/pact/page-header";
import { OutcomeCompare } from "@/components/pact/outcome-compare";
import { ReceiptPanel } from "@/components/pact/receipt-panel";
import { Panel, PanelTitle, Pill, Row } from "@/components/pact/ui";
import { VerifyDelivery } from "@/components/pact/verify-delivery";
import { formatHbar, formatUsdc } from "@/lib/format";
import { savingsLabel, shortId } from "@/lib/pact-data";
import type { PactRecord } from "@/lib/use-pact-data";
import { cn } from "@/lib/utils";

const STEP_LABEL: Record<HcsMessageType, string> = {
  INTENT: "Buyer posted demand",
  BASELINE_QUOTE: "Solo quote received",
  COALITION_QUOTE: "Group quote received",
  ECON_CHECK: "Savings check",
  COALITION_CREATED: "Escrow opened",
  DEPOSIT: "Buyer deposit",
  UNDERWRITE: "Bond staked",
  AI_PROPOSAL: "AI proposal",
  SWAP_DECISION: "Swap decision",
  SWAP_RESULT: "Swap executed",
  SUPPLIER_PAID: "Supplier paid",
  DELIVERY_COMMIT: "Delivery committed",
  RECEIPT: "Buyer confirmed receipt",
  SETTLED: "Settlement & payout",
  BREACH: "Breach, buyers compensated",
  EXPIRED: "Expired, buyers refunded",
  DISSOLVED: "Coalition dissolved",
};

const time = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });

const OUTCOMES = [
  { key: "success", label: "Success", states: [CoalitionState.Settled] },
  { key: "breach", label: "Breach", states: [CoalitionState.Breached] },
  { key: "expiry", label: "Expiry", states: [CoalitionState.Expired] },
] as const;

const ACTIVITY_HEADER = <PageHeader title="Settlement & audit" description="Final outcome, payments and the on-chain decision trail." art="execution" />;

export function ActivityView() {
  return <PactGate header={ACTIVITY_HEADER}>{(data) => <ActivityBody data={data} />}</PactGate>;
}

function ActivityBody({ data }: { data: PactRecord }) {
  const { coalition, quotes, feed, evidence, coalitions } = data;
  const eco = coalition.economics;
  const savings = savingsLabel(coalition.state);
  const group = quotes.find((q) => q.kind === "coalition");
  const lots = group?.lots ?? coalition.members.length;
  const expiredMsg = data.projection.events.find((e) => e.message.type === "EXPIRED")?.message;
  const refunded = expiredMsg?.type === "EXPIRED" ? expiredMsg.data.refundedTinybar : null;
  const outcome = OUTCOMES.find((o) => (o.states as readonly CoalitionState[]).includes(coalition.state));

  const banner =
    coalition.state === CoalitionState.Breached
      ? { Icon: CircleAlert, tone: "bg-seal/10 text-seal", line: "Breached, collateral paid to buyers", label: "Paid to buyers", value: formatHbar(coalition.collateralTinybar) }
      : coalition.state === CoalitionState.Expired
        ? { Icon: CircleSlash, tone: "bg-secondary text-ink", line: "Expired, deposits refunded", label: "Refunded (recorded)", value: refunded !== null ? formatHbar(refunded) : "Pending" }
        : coalition.state === CoalitionState.Settled
          ? { Icon: CircleCheck, tone: "bg-note-soft text-note", line: "Settled, coalition dissolved", label: "Net savings", value: eco ? formatUsdc(eco.netSavingsUsdc) : "None" }
          : { Icon: CircleCheck, tone: "bg-secondary text-ink", line: "In progress", label: "Projected savings", value: eco ? formatUsdc(eco.netSavingsUsdc) : "Pending" };

  return (
    <>
      {ACTIVITY_HEADER}
      <div className="mb-5">
        <DataSourceBanner status={data.status} />
      </div>

      <nav aria-label="Outcomes on record" className="mb-5 flex flex-wrap gap-6 border-b border-engrave">
        {OUTCOMES.map((o) => {
          const matches = coalitions.filter((c) => (o.states as readonly CoalitionState[]).includes(c.state));
          const active = o.key === outcome?.key;
          const cls = cn("-mb-px border-b-2 px-1 pb-2 text-[14px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ink", active ? "border-brand text-brand-ink" : "border-transparent text-ink");
          const label = `${o.label} (${matches.length})`;
          return matches[0] && !active ? (
            <a key={o.key} href={`/activity?id=${matches[0].id}`} className={cn(cls, "hover:border-engrave")}>
              {label}
            </a>
          ) : (
            <span key={o.key} aria-current={active ? "page" : undefined} className={cn(cls, !matches[0] && "text-ink-muted")}>
              {label}
            </span>
          );
        })}
      </nav>

      <OutcomeCompare coalitions={coalitions} />

      <Panel className="mb-5">
        <ReceiptPanel projection={data.projection} topicId={data.status.topicId} escrow={data.evidence.find((e) => e.kind === "contract")?.value ?? null} />
      </Panel>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <Panel className={cn("flex items-center gap-4 border-transparent", banner.tone)}>
            <banner.Icon className="size-9 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-heading text-[19px] text-ink">Coalition {shortId(coalition.id)}</p>
              <p className="text-[13px]">{banner.line}</p>
            </div>
            <div className="text-right">
              <p className="text-[12px] text-ink-muted">{banner.label}</p>
              <p className="font-heading text-[24px] tabular-nums">{banner.value}</p>
            </div>
          </Panel>

          <Panel>
            <PanelTitle>Payment breakdown</PanelTitle>
            <dl>
              <Row label="Total demand" value={`${lots} ${lots === 1 ? "lot" : "lots"}`} />
              <Row label="Individual baselines" value={eco ? formatUsdc(eco.baselineTotalUsdc) : "Pending"} />
              <Row label="Group quote" value={group ? formatUsdc(group.priceUsdc) : "Pending"} />
              <Row label="Underwriter fee" value={formatHbar(coalition.underwriterFeeTinybar)} />
              <Row label="Total cost after fees" value={eco ? formatUsdc(eco.coalitionCostUsdc) : "Pending"} />
            </dl>
            <div className={cn("mt-3 flex items-baseline justify-between gap-3 rounded-lg px-4 py-3", savings.realized ? "bg-note-soft text-note" : "bg-secondary text-ink-muted")}>
              <span className="font-semibold">{savings.realized ? "Net savings to buyers" : savings.label}</span>
              <span className="font-heading text-[20px] tabular-nums">{eco ? formatUsdc(eco.netSavingsUsdc) : "Pending"}</span>
            </div>
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Panel>
            <PanelTitle>HCS decision trail</PanelTitle>
            <ol className="max-h-[340px] overflow-y-auto pr-1">
              {feed.map(({ sequenceNumber, message }) => (
                <li key={sequenceNumber} className="relative flex gap-3 pb-3 pl-4 text-[13px] before:absolute before:top-2 before:bottom-0 before:left-[3px] before:w-px before:bg-note/40 last:before:hidden">
                  <span className="absolute top-1.5 left-0 size-[7px] rounded-full bg-note" aria-hidden="true" />
                  <span className="min-w-0 flex-1 text-ink">
                    {STEP_LABEL[message.type]}
                    {message.origin === "simulated" ? <span className="text-ink-muted"> (simulated)</span> : null}
                    {message.type === "AI_PROPOSAL" ? (
                      <span className="mt-0.5 block text-[12px] text-ink-muted">
                        {message.actor.split(".")[0]} proposed {message.data.proposal}
                        {message.data.executed ? "" : message.data.rulesPass ? ", held back" : ", vetoed by guardrails"}: {message.data.rationale}
                      </span>
                    ) : null}
                    {message.type === "DELIVERY_COMMIT" && message.data.spec ? (
                      <span className="mt-1 block">
                        <VerifyDelivery spec={message.data.spec} committedHash={message.data.hash} />
                      </span>
                    ) : null}
                  </span>
                  <time className="shrink-0 text-[12px] text-ink-muted tabular-nums" dateTime={new Date(message.ts).toISOString()}>
                    {time.format(message.ts)}
                  </time>
                </li>
              ))}
            </ol>
          </Panel>

          <Panel>
            <PanelTitle>Transaction evidence</PanelTitle>
            {evidence.length === 0 ? (
              <p className="text-[14px] text-ink-muted">No transactions recorded yet.</p>
            ) : (
              <ul>
                {evidence.map((e) => (
                  <li key={`${e.kind}-${e.value}`} className="border-b border-engrave/70 last:border-b-0">
                    <a
                      href={e.href ?? undefined}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-3 rounded py-2 text-[13px] text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ink"
                    >
                      <FileText className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{e.label}</span>
                      {e.origin === "simulated" ? <Pill tone="amber">Simulated</Pill> : null}
                      <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

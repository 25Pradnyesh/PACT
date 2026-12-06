"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CoalitionState } from "@pact/core";
import { DataSourceBanner, PactGate } from "@/components/data-source-banner";
import { PageHeader } from "@/components/pact/page-header";
import { Panel, Pill, type PillTone } from "@/components/pact/ui";
import { formatUsdc } from "@/lib/format";
import { filterRuns, latestInState, OUTCOME_FILTERS, parseOutcome, shortId, type CoalitionSummary, type OutcomeFilter } from "@/lib/pact-data";
import type { PactRecord } from "@/lib/use-pact-data";
import { cn } from "@/lib/utils";

const MARKET_HEADER = <PageHeader title="The market" description="Recorded test runs of agent coalitions on Hedera. These are past runs, not offers you can join." art="market" />;

const when = new Intl.DateTimeFormat(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" });

/** Text outcome (never colour alone). Anything not yet closed reads as in progress. */
function outcomeOf(state: CoalitionState): { label: string; tone: PillTone } {
  if (state === CoalitionState.Settled) return { label: "Settled", tone: "green" };
  if (state === CoalitionState.Breached) return { label: "Breached", tone: "red" };
  if (state === CoalitionState.Expired) return { label: "Expired", tone: "grey" };
  return { label: "In progress", tone: "amber" };
}

const cost = (c: CoalitionSummary) => (c.allInUsdc === null ? "Not recorded" : formatUsdc(c.allInUsdc));
const savings = (c: CoalitionSummary) => (c.netSavingsUsdc === null ? "Not recorded" : formatUsdc(c.netSavingsUsdc));
const runHref = (c: CoalitionSummary) => `/coalition?id=${c.id}`; // full id, so the page reads ?id on mount
const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-ink";
const BTN = cn("inline-flex min-h-11 items-center rounded-lg border border-engrave px-4 text-[14px] font-medium text-ink hover:bg-secondary", FOCUS);

export function MarketView() {
  return <PactGate header={MARKET_HEADER}>{(data) => <MarketBody data={data} />}</PactGate>;
}

function MarketBody({ data }: { data: PactRecord }) {
  const { coalitions } = data;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const outcome = parseOutcome(params.get("outcome"));
  const rows = filterRuns(coalitions, outcome);
  const latest = latestInState(coalitions, CoalitionState.Settled);

  const setOutcome = (next: OutcomeFilter) => {
    const q = new URLSearchParams(params.toString());
    if (next === "all") q.delete("outcome");
    else q.set("outcome", next);
    const qs = q.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return (
    <>
      {MARKET_HEADER}
      <div className="mb-5">
        <DataSourceBanner status={data.status} />
      </div>

      <section className="mb-7" aria-labelledby="latest-title">
        <h2 id="latest-title" className="mb-3 font-heading text-[22px] text-ink">Latest settled run</h2>
        {latest ? (
          <Panel className="flex flex-wrap items-center justify-between gap-5">
            <div className="min-w-0">
              <p className="font-heading text-[19px] text-ink" title={latest.id}>{shortId(latest.id)}</p>
              <p className="text-[13px] text-ink-muted">
                {latest.skuId}, {latest.buyers} buyers, {when.format(latest.startedAt)}
              </p>
            </div>
            <dl className="flex flex-wrap gap-x-8 gap-y-3">
              <div>
                <dt className="text-[12px] text-ink-muted">All-in cost</dt>
                <dd className="font-heading text-[22px] leading-tight tabular-nums text-ink">{cost(latest)}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-muted">Net savings</dt>
                <dd className="font-heading text-[22px] leading-tight tabular-nums text-note">{savings(latest)}</dd>
              </div>
            </dl>
            <Link href={runHref(latest)} className={BTN}>
              View run<span className="sr-only"> {shortId(latest.id)}</span>
            </Link>
          </Panel>
        ) : (
          <Panel className="text-[14px] text-ink-muted">No settled run is recorded yet.</Panel>
        )}
      </section>

      <section aria-labelledby="runs-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="runs-title" className="font-heading text-[22px] text-ink">All recorded runs</h2>
          <div role="group" aria-label="Filter by outcome" className="flex flex-wrap gap-2">
            {OUTCOME_FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={outcome === f}
                onClick={() => setOutcome(f)}
                className={cn("min-h-11 rounded-lg border px-4 text-[14px] font-medium capitalize", FOCUS, outcome === f ? "border-ink bg-ink text-surface" : "border-engrave text-ink hover:bg-secondary")}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <Panel className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] text-ink-muted">No runs match</p>
            <button type="button" onClick={() => setOutcome("all")} className={BTN}>
              Clear filters
            </button>
          </Panel>
        ) : (
          <Panel className="p-2 sm:overflow-x-auto">
            <ul role="list" aria-label="Recorded runs, most recent first" className="divide-y divide-engrave/70 sm:hidden">
              {rows.map((c) => {
                const o = outcomeOf(c.state);
                return (
                  <li key={c.id} className="px-3 py-4 text-sm">
                    <Pill tone={o.tone}>{o.label}</Pill>
                    <p className="mt-2 text-ink-muted">{when.format(c.startedAt)}</p>
                    <dl className="my-3 flex flex-wrap gap-x-6 gap-y-2">
                      <div>
                        <dt className="text-xs text-ink-muted">All-in cost</dt>
                        <dd className="tabular-nums text-ink">{cost(c)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-muted">Net savings</dt>
                        <dd className="tabular-nums text-note">{savings(c)}</dd>
                      </div>
                    </dl>
                    <Link href={runHref(c)} className={BTN}>
                      View run<span className="sr-only"> {shortId(c.id)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <table className="hidden w-full min-w-[720px] text-left text-[13px] sm:table">
              <caption className="sr-only">Recorded runs, most recent first</caption>
              <thead className="text-ink-muted">
                <tr className="border-b border-engrave">
                  {["Run", "Service", "Buyers", "Units", "All-in cost", "Outcome", "Recorded", ""].map((h, i) => (
                    <th key={i} scope="col" className="px-3 py-2 font-medium">
                      {h || <span className="sr-only">Action</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const o = outcomeOf(c.state);
                  return (
                    <tr key={c.id} className="border-b border-engrave/70 last:border-b-0">
                      <th scope="row" className="px-3 py-1 text-left font-semibold text-ink" title={c.id}>{shortId(c.id)}</th>
                      <td className="px-3 py-1 text-ink">{c.skuId}</td>
                      <td className="px-3 py-1 tabular-nums text-ink">{c.buyers}</td>
                      <td className="px-3 py-1 tabular-nums text-ink">{(c.lots * 1000).toLocaleString("en-US")} credits</td>
                      <td className="px-3 py-1 tabular-nums text-ink">{cost(c)}</td>
                      <td className="px-3 py-1"><Pill tone={o.tone}>{o.label}</Pill></td>
                      <td className="px-3 py-1 whitespace-nowrap text-ink-muted">{when.format(c.startedAt)}</td>
                      <td className="px-3 py-1 text-right">
                        <Link href={runHref(c)} className={cn("inline-flex min-h-11 items-center px-2 font-medium text-ink underline", FOCUS)}>
                          View run<span className="sr-only"> {shortId(c.id)}</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Panel>
        )}
      </section>
    </>
  );
}

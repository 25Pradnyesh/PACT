"use client";

import Link from "next/link";
import { CoalitionState } from "@pact/core";
import { Panel, PanelTitle, Pill, type PillTone } from "@/components/pact/ui";
import { formatHbar, formatUsdc } from "@/lib/format";
import { latestInState, shortId, type CoalitionSummary } from "@/lib/pact-data";

const COLUMNS: { state: CoalitionState; title: string; tone: PillTone; what: string; amountLabel: string; amount: (c: CoalitionSummary) => string | null }[] = [
  {
    state: CoalitionState.Settled,
    title: "Settled",
    tone: "green",
    what: "Delivery was confirmed and the buyers' group purchase closed.",
    amountLabel: "Net savings (realized)",
    amount: (c) => (c.netSavingsUsdc === null ? null : formatUsdc(c.netSavingsUsdc)),
  },
  {
    state: CoalitionState.Breached,
    title: "Breached",
    tone: "red",
    what: "Delivery failed, so the underwriter's collateral was slashed to compensate buyers.",
    amountLabel: "Collateral slashed",
    amount: (c) => (c.slashedTinybar === null ? null : formatHbar(c.slashedTinybar)),
  },
  {
    state: CoalitionState.Expired,
    title: "Expired",
    tone: "grey",
    what: "The coalition timed out before delivery and buyer deposits were returned.",
    amountLabel: "Refunded",
    amount: (c) => (c.refundedTinybar === null ? null : formatHbar(c.refundedTinybar)),
  },
];

/** Latest Settled, Breached and Expired run side by side. Amounts come only from recorded events. */
export function OutcomeCompare({ coalitions }: { coalitions: CoalitionSummary[] }) {
  return (
    <section aria-labelledby="compare-title" className="mb-5">
      <h2 id="compare-title" className="mb-3 font-heading text-[20px] text-ink">Latest outcomes compared</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {COLUMNS.map((col) => {
          const run = latestInState(coalitions, col.state);
          const amount = run ? col.amount(run) : null;
          return (
            <Panel key={col.title} className="flex flex-col gap-2">
              <PanelTitle action={<Pill tone={col.tone}>{col.title}</Pill>}>{run ? shortId(run.id) : "No run"}</PanelTitle>
              {run ? (
                <>
                  <p className="text-[13px] text-ink">{col.what}</p>
                  <dl>
                    <dt className="text-[12px] text-ink-muted">{col.amountLabel}</dt>
                    <dd className="font-heading text-[20px] tabular-nums text-ink">{amount ?? "Not recorded"}</dd>
                  </dl>
                  <p className="text-[12px] text-ink-muted">Status: {col.title}, closed</p>
                  <Link href={`/activity?id=${run.id}`} title={run.id} className="mt-auto inline-flex min-h-11 items-center font-medium text-ink underline outline-none focus-visible:ring-2 focus-visible:ring-ink">
                    Open<span className="sr-only"> {col.title} run {shortId(run.id)}</span>
                  </Link>
                </>
              ) : (
                <p className="text-[13px] text-ink-muted">No {col.title.toLowerCase()} run recorded.</p>
              )}
            </Panel>
          );
        })}
      </div>
    </section>
  );
}

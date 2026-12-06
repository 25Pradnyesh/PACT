"use client";

import { Check, CircleDashed, X } from "lucide-react";
import type { CoalitionProjection } from "@pact/core";
import { decisionView } from "@/lib/replay";

const timeFmt = new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short" });

const STATUS = {
  pass: { text: "Pass", Icon: Check, cls: "text-note" },
  fail: { text: "Fail", Icon: X, cls: "text-seal" },
  unknown: { text: "Unknown", Icon: CircleDashed, cls: "text-ink-muted" },
} as const;

/** One recorded treasury decision: what the AI advisor proposed, what the rules said, and what executed. */
export function DecisionPanel({ projection }: { projection: CoalitionProjection }) {
  const d = decisionView(projection);
  if (!d) return <p className="text-[15px] text-ink-muted">This run has no treasury decision on record.</p>;
  return (
    <section aria-labelledby="decision-title" className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="decision-title" className="text-[20px] font-medium text-ink">
          Treasury decision: <span className={d.action === "Proceed" ? "text-note" : "text-seal"}>{d.action}</span>
        </h3>
        <time className="text-[13px] text-ink-muted" dateTime={new Date(d.at).toISOString()}>
          Recorded {timeFmt.format(d.at)}
        </time>
      </div>

      <div className="rounded-xl border border-engrave bg-surface p-4">
        <p className="text-[13px] text-ink-muted">AI advisor</p>
        {d.model ? (
          <>
            <p className="mt-1 text-[15px] text-ink">
              <span className="font-mono text-[13px]">{d.model.name}</span> proposed <strong className="font-medium">{d.model.proposal}</strong>.
            </p>
            <blockquote className="mt-2 border-l-2 border-engrave pl-3 text-[15px] text-ink">{d.model.rationale}</blockquote>
            <p className="mt-2 text-[13px] text-ink-muted">The model only proposes. The rules below keep a hard veto, and money moves only if both agree.</p>
          </>
        ) : (
          <p className="mt-1 text-[15px] text-ink">No AI proposal is on record for this swap: the deterministic rules decided alone.</p>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse text-[15px]">
          <caption className="mb-2 text-left text-[13px] text-ink-muted">Guardrails checked by the treasury agent before the swap</caption>
          <thead>
            <tr className="border-b border-ink/60 text-left text-[13px] text-ink-muted">
              <th scope="col" className="py-2 pr-3 font-normal">Rule</th>
              <th scope="col" className="py-2 pr-3 font-normal">Recorded value</th>
              <th scope="col" className="py-2 pr-3 font-normal">Limit</th>
              <th scope="col" className="py-2 font-normal">Result</th>
            </tr>
          </thead>
          <tbody>
            {d.rules.map((r) => {
              const s = STATUS[r.status];
              return (
                <tr key={r.name} className="border-b border-engrave">
                  <td className="py-2.5 pr-3">{r.label}</td>
                  <td className="py-2.5 pr-3 tabular-nums">{r.observed}</td>
                  <td className="py-2.5 pr-3 tabular-nums">{r.limit}</td>
                  <td className={`py-2.5 ${s.cls}`}>
                    <span className="inline-flex items-center gap-1">
                      <s.Icon className="size-4" aria-hidden="true" />
                      {s.text}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div>
        <p className="mb-2 text-[13px] text-ink-muted">From proposal to execution</p>
        <ol className="space-y-1.5">
          {d.execution.map((s) => (
            <li key={s.step} className="flex items-center gap-2 text-[15px]">
              {s.status === "done" ? <Check className="size-4 text-note" aria-hidden="true" /> : s.status === "blocked" ? <X className="size-4 text-seal" aria-hidden="true" /> : <CircleDashed className="size-4 text-ink-muted" aria-hidden="true" />}
              <span className={s.status === "not-reached" ? "text-ink-muted" : "text-ink"}>
                {s.step}
                {s.status === "not-reached" ? " (did not happen)" : ""}
              </span>
            </li>
          ))}
        </ol>
        {d.swapTx ? (
          <a href={d.swapTx.href} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-11 items-center text-[15px] font-medium text-brand-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ink">
            {d.swapTx.label}
          </a>
        ) : null}
      </div>
    </section>
  );
}

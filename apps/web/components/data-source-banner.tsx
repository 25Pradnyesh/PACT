"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, Radio, SearchX } from "lucide-react";
import type { LiveStatus } from "@/lib/live";
import { hashscanTopicUrl } from "@/lib/hcs";
import { shortId } from "@/lib/pact-data";
import { usePactData, type PactPending, type PactRecord } from "@/lib/use-pact-data";

const LINK = "font-mono text-ink underline decoration-engrave underline-offset-4 hover:decoration-ink focus-visible:outline-2 focus-visible:outline-ink";
const timeFmt = new Intl.DateTimeFormat(undefined, { timeStyle: "medium" });

/** One line saying where the page's numbers come from and when they were last read. */
export function DataSourceBanner({ status }: { status: LiveStatus }) {
  if (status.kind !== "live") return null; // the other states render <SourceState> in place of the page body
  return (
    <p role="status" className="flex flex-wrap items-center gap-2 text-[14px] text-ink-muted">
      <Radio className="size-4 text-note" aria-hidden="true" />
      <span>
        Recorded on Hedera testnet, HCS topic{" "}
        <a href={hashscanTopicUrl(status.topicId)} className={LINK}>
          {status.topicId}
        </a>
        , {status.coalitions} {status.coalitions === 1 ? "run" : "runs"}. Read at {timeFmt.format(status.updatedAt)}.
      </span>
      {status.refreshError ? (
        <span className="inline-flex items-center gap-1 text-[13px] text-ink">
          <AlertTriangle className="size-3.5 text-amber-ink" aria-hidden="true" />
          Last refresh failed ({status.refreshError}); showing the snapshot above.
        </span>
      ) : null}
    </p>
  );
}

/** Body shown instead of a page when there is no record: never fixture money or evidence. */
export function SourceState({ status, coalitions = [] }: { status: PactPending["status"]; coalitions?: PactPending["coalitions"] }) {
  if (status.kind === "loading") {
    return (
      <div role="status" aria-busy="true" className="space-y-3">
        <p className="text-[14px] text-ink-muted">Reading the HCS topic from the Hedera Mirror Node…</p>
        <div className="h-28 animate-pulse rounded-xl border border-engrave bg-surface motion-reduce:animate-none" />
        <div className="h-44 animate-pulse rounded-xl border border-engrave bg-surface motion-reduce:animate-none" />
      </div>
    );
  }
  let icon: ReactNode = <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-ink" aria-hidden="true" />;
  let title: string;
  let body: ReactNode;
  if (status.kind === "not-found") {
    icon = <SearchX className="mt-0.5 size-5 shrink-0 text-ink-muted" aria-hidden="true" />;
    title = "No coalition with this ID";
    body = (
      <>
        <span className="font-mono wrap-anywhere">{status.id}</span> is not on HCS topic {status.topicId}. Check the link, or pick a run below.
      </>
    );
  } else if (status.kind === "empty") {
    title = "No runs recorded yet";
    body = <>HCS topic {status.topicId} has no coalition runs. An operator starts one with <code className="font-mono">pnpm scenario success</code>.</>;
  } else if (status.reason === "no-topic") {
    title = "No evidence log configured";
    body = "This deployment has no HCS topic set, so there is nothing to show.";
  } else {
    title = "The Hedera Mirror Node could not be reached";
    body = (
      <>
        Nothing is shown rather than old or sample figures.{status.detail ? <span className="text-ink-muted"> ({status.detail})</span> : null}
      </>
    );
  }
  return (
    <div role="alert" className="rounded-xl border border-engrave bg-surface p-5">
      <div className="flex items-start gap-3">
        {icon}
        <div className="min-w-0 space-y-2">
          <p className="font-medium text-ink">{title}</p>
          <p className="text-[14px] text-ink">{body}</p>
          {status.kind === "unavailable" && status.reason === "error" ? (
            <button type="button" onClick={() => location.reload()} className="mt-1 inline-flex min-h-11 items-center rounded-lg border border-ink/70 px-4 text-[14px] font-medium hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ink">
              Retry
            </button>
          ) : null}
          {status.kind === "not-found" && coalitions.length ? (
            <ul className="flex flex-wrap gap-2 pt-1">
              {coalitions.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <Link href={`?id=${c.id}`} className="inline-flex min-h-11 items-center rounded-lg border border-engrave px-3 font-mono text-[13px] hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ink">
                    {shortId(c.id)}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Renders `children(record)` only when a record is selected; otherwise the page header and its state. */
export function PactGate({ header, children }: { header: ReactNode; children: (data: PactRecord) => ReactNode }) {
  const data = usePactData();
  if (data.ready) return <>{children(data)}</>;
  return (
    <>
      {header}
      <SourceState status={data.status} coalitions={data.coalitions} />
    </>
  );
}

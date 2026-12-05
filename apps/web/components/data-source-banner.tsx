import { Info, Radio } from "lucide-react";
import type { LiveStatus } from "@/lib/live";
import { hashscanTopicUrl } from "@/lib/hcs";

const DEMO_REASON: Record<Extract<LiveStatus, { kind: "demo" }>["reason"], string> = {
  "no-topic": "No HCS topic is configured for this deployment.",
  "no-runs": "The HCS topic has no coalition runs yet. Run pnpm scenario success to create one.",
  error: "The Hedera Mirror Node could not be reached.",
  "no-swap": "The latest run never reached the treasury swap.",
};

/** Says where the numbers on the page come from: the live HCS topic or the demo fixtures. */
export function DataSourceBanner({ status }: { status: LiveStatus }) {
  if (status.kind === "loading") {
    return (
      <p role="status" className="text-[14px] text-ink-muted">
        Reading the HCS topic from the Mirror Node
      </p>
    );
  }

  if (status.kind === "live") {
    return (
      <p role="status" className="flex flex-wrap items-center gap-2 text-[14px] text-ink-muted">
        <Radio className="size-4 text-note" aria-hidden="true" />
        <span>
          Live from HCS topic{" "}
          <a
            href={hashscanTopicUrl(status.topicId)}
            className="font-mono text-ink underline decoration-engrave underline-offset-4 hover:decoration-ink focus-visible:outline-2 focus-visible:outline-ink"
          >
            {status.topicId}
          </a>
          , {status.coalitions} {status.coalitions === 1 ? "coalition" : "coalitions"} on record
        </span>
      </p>
    );
  }

  return (
    <div role="status" className="flex items-start gap-3 rounded-lg border border-engrave bg-surface px-4 py-3 text-[14px] text-ink">
      <Info className="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden="true" />
      <p>
        <span className="font-medium">Demo data.</span> {DEMO_REASON[status.reason]}
        {status.detail ? <span className="text-ink-muted"> ({status.detail})</span> : null}
      </p>
    </div>
  );
}

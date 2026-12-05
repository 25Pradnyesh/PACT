import { Check, Clock, ShieldAlert } from "lucide-react";
import { CoalitionState } from "@pact/core";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { truncateHex } from "@/lib/format";

export interface StateTimelineProps {
  state: CoalitionState;
  coalitionId: string;
  skuId: string;
}

const HAPPY_PATH: readonly {
  step: number;
  state: CoalitionState;
  label: string;
  hint: string;
}[] = [
  { step: 1, state: CoalitionState.Proposed, label: "Proposed", hint: "Quotes and savings check" },
  { step: 2, state: CoalitionState.Ready, label: "Ready", hint: "Deposits and collateral" },
  { step: 3, state: CoalitionState.Executing, label: "Executing", hint: "Swap and pay supplier" },
  { step: 4, state: CoalitionState.Delivered, label: "Delivered", hint: "Hash committed" },
  { step: 5, state: CoalitionState.Settled, label: "Settled", hint: "Receipts verified" },
];

function stateLabel(state: CoalitionState): string {
  switch (state) {
    case CoalitionState.None:
      return "None";
    case CoalitionState.Proposed:
      return "Proposed";
    case CoalitionState.Ready:
      return "Ready";
    case CoalitionState.Executing:
      return "Executing";
    case CoalitionState.Delivered:
      return "Delivered";
    case CoalitionState.Settled:
      return "Settled";
    case CoalitionState.Breached:
      return "Breached";
    case CoalitionState.Expired:
      return "Expired";
  }
}

export function StateTimeline({ state, coalitionId, skuId }: StateTimelineProps) {
  const isBreached = state === CoalitionState.Breached;
  const isExpired = state === CoalitionState.Expired;
  const isSettled = state === CoalitionState.Settled;

  // When branched, progress stops at the branching state (Proposed -> Expired, Executing -> Breached)
  const effectiveRank = isExpired
    ? CoalitionState.Proposed
    : isBreached
      ? CoalitionState.Executing
      : state;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <CardTitle>Coalition lifecycle</CardTitle>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-ink-muted">
            <span>SKU {skuId}</span>
            <span className="font-mono text-ink" title={coalitionId}>
              {truncateHex(coalitionId, 8, 6)}
            </span>
          </div>
        </div>

        <Badge
          variant={
            isBreached
              ? "danger"
              : isExpired
                ? "simulated"
                : isSettled
                  ? "success"
                  : "info"
          }
        >
          <span>State: {stateLabel(state)}</span>
        </Badge>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Horizontal numbered sequence */}
        <ol className="grid grid-cols-1 gap-3 md:grid-cols-5 md:gap-0">
          {HAPPY_PATH.map((item, idx) => {
            const done =
              (!isBreached && !isExpired && effectiveRank > item.state) ||
              (isSettled && item.state === CoalitionState.Settled);
            const current =
              !isBreached && !isExpired && !isSettled && effectiveRank === item.state;
            const reachedBeforeBranch =
              (isBreached || isExpired) && item.state <= effectiveRank;

            return (
              <li
                key={item.state}
                className="relative flex items-start gap-3 md:flex-col md:items-stretch md:gap-2.5 md:pr-4 last:md:pr-0"
              >
                <div className="flex items-center md:w-full">
                  <span
                    className={cn(
                      "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border text-[14px] font-semibold tabular-nums",
                      done && "border-note bg-note/10 text-note",
                      current && "border-ink bg-ink text-paper",
                      reachedBeforeBranch &&
                        !done &&
                        "border-ink bg-paper text-ink",
                      !done &&
                        !current &&
                        !reachedBeforeBranch &&
                        "border-engrave bg-surface text-ink-muted",
                    )}
                    aria-hidden="true"
                  >
                    {done ? (
                      <Check className="size-4" strokeWidth={2.25} />
                    ) : (
                      item.step
                    )}
                  </span>

                  {/* Connecting hairline between steps on desktop */}
                  {idx < HAPPY_PATH.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "hidden h-px flex-1 md:block",
                        done ? "bg-note" : "bg-engrave/60",
                      )}
                    />
                  )}
                </div>

                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-[14px] font-semibold",
                      done || current || reachedBeforeBranch
                        ? "text-ink"
                        : "text-ink-muted",
                    )}
                  >
                    {item.step}. {item.label}
                  </p>
                  <p className="text-[14px] text-ink-muted">{item.hint}</p>
                </div>
              </li>
            );
          })}
        </ol>

        {/* Forked end for expiry and breach terminal branches */}
        <div className="relative border-t border-engrave/50 pt-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-stretch md:gap-4">
            <div className="flex items-center gap-2 text-[14px] font-medium text-ink-muted md:w-44 md:shrink-0">
              <svg
                viewBox="0 0 28 24"
                className="size-6 shrink-0 text-engrave"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M 2 12 H 12 M 12 12 L 24 5 M 12 12 L 24 19"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Exception forks</span>
            </div>

            <div className="grid flex-1 gap-3 sm:grid-cols-2">
              <div
                className={cn(
                  "flex items-start gap-2.5 rounded-[6px] border px-3.5 py-2.5 text-[14px]",
                  isExpired
                    ? "border-ink bg-paper text-ink"
                    : "border-dashed border-engrave/70 bg-surface text-ink-muted",
                )}
              >
                <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-ink">
                    Expired {isExpired ? "(active state)" : "(from Proposed)"}
                  </p>
                  <p>
                    Funding deadline passes before three deposits and collateral arrive; buyers receive a full refund.
                  </p>
                </div>
              </div>

              <div
                className={cn(
                  "flex items-start gap-2.5 rounded-[6px] border px-3.5 py-2.5 text-[14px]",
                  isBreached
                    ? "border-seal bg-seal/10 text-ink"
                    : "border-dashed border-engrave/70 bg-surface text-ink-muted",
                )}
              >
                <ShieldAlert
                  className={cn("mt-0.5 size-4 shrink-0", isBreached && "text-seal")}
                  aria-hidden="true"
                />
                <div>
                  <p className={cn("font-semibold", isBreached ? "text-seal" : "text-ink")}>
                    Breached {isBreached ? "(active state)" : "(from Executing)"}
                  </p>
                  <p>
                    Delivery deadline passes without commitment; underwriter collateral slashes pro rata to buyers.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

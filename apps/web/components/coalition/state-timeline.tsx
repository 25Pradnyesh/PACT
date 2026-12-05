import {
  CheckCircle2,
  Circle,
  CircleDot,
  Clock,
  ShieldAlert,
} from "lucide-react";
import { CoalitionState } from "@pact/core";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface StateTimelineProps {
  state: CoalitionState;
  coalitionId: string;
  skuId: string;
}

const HAPPY_PATH: readonly { state: CoalitionState; label: string; hint: string }[] = [
  { state: CoalitionState.Proposed, label: "Proposed", hint: "Quotes & econ check" },
  { state: CoalitionState.Ready, label: "Ready", hint: "3x deposits + collateral" },
  { state: CoalitionState.Executing, label: "Executing", hint: "Swap & pay supplier" },
  { state: CoalitionState.Delivered, label: "Delivered", hint: "sha256 committed" },
  { state: CoalitionState.Settled, label: "Settled", hint: "Receipts verified" },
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

  // For happy path progress when branched: Expired happens after Proposed; Breached after Executing
  const effectiveRank = isExpired
    ? CoalitionState.Proposed
    : isBreached
      ? CoalitionState.Executing
      : state;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Coalition Lifecycle</CardTitle>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            SKU {skuId} · {coalitionId.slice(0, 14)}…{coalitionId.slice(-6)}
          </p>
        </div>

        <Badge
          variant={
            isBreached
              ? "danger"
              : isExpired
                ? "warning"
                : state === CoalitionState.Settled
                  ? "success"
                  : "info"
          }
        >
          {isBreached ? (
            <ShieldAlert className="size-3.5" aria-hidden="true" />
          ) : isExpired ? (
            <Clock className="size-3.5" aria-hidden="true" />
          ) : state === CoalitionState.Settled ? (
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
          ) : (
            <CircleDot className="size-3.5" aria-hidden="true" />
          )}
          <span>State: {stateLabel(state)}</span>
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        <ol className="grid gap-2 sm:grid-cols-5">
          {HAPPY_PATH.map((step) => {
            const completed = !isBreached && !isExpired && effectiveRank > step.state;
            const current = !isBreached && !isExpired && effectiveRank === step.state;
            const reachedBeforeBranch =
              (isBreached || isExpired) && step.state <= effectiveRank;

            return (
              <li
                key={step.state}
                className={cn(
                  "flex items-start gap-2.5 rounded-lg border p-3 transition-colors",
                  completed || (current && state === CoalitionState.Settled)
                    ? "border-emerald-500/30 bg-emerald-500/10"
                    : current
                      ? "border-sky-500/40 bg-sky-500/10"
                      : reachedBeforeBranch
                        ? "border-border bg-secondary/40"
                        : "border-border/60 bg-background/40 opacity-70",
                )}
              >
                {completed || (current && state === CoalitionState.Settled) ? (
                  <CheckCircle2
                    className="mt-0.5 size-4 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                ) : current ? (
                  <CircleDot
                    className="mt-0.5 size-4 shrink-0 text-sky-400"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">{step.label}</p>
                  <p className="text-[11px] text-muted-foreground">{step.hint}</p>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="grid gap-2 sm:grid-cols-2">
          <div
            className={cn(
              "flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs",
              isExpired
                ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                : "border-border/60 bg-background/40 text-muted-foreground",
            )}
          >
            <Clock className="size-4 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold">Expired branch:</strong> From Proposed if funding deadline passes without 3 deposits + collateral → full refund.
            </span>
          </div>

          <div
            className={cn(
              "flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs",
              isBreached
                ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                : "border-border/60 bg-background/40 text-muted-foreground",
            )}
          >
            <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold">Breached branch:</strong> From Executing if delivery deadline passes → collateral slashed pro rata to buyers.
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

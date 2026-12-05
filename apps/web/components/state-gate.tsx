import type { ReactNode } from "react";
import { AlertTriangle, Clock, Loader2, ShieldAlert, XCircle } from "lucide-react";
import { CoalitionState, type LoadState } from "@pact/core";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export interface StateGateProps {
  loadState: LoadState;
  coalitionState?: CoalitionState;
  children: ReactNode;
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading PACT data">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-6 w-36" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48" />
            </CardHeader>
            <CardContent className="space-y-2">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-44" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-3/4" />
        </CardContent>
      </Card>
    </div>
  );
}

export function StateGate({ loadState, coalitionState, children }: StateGateProps) {
  if (loadState.status === "loading") {
    return <PageSkeleton />;
  }

  if (loadState.status === "error") {
    return (
      <div
        role="alert"
        className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-200"
      >
        <XCircle className="mt-0.5 size-5 shrink-0 text-rose-400" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-sm font-semibold text-rose-300">
            RPC / Mirror Node Error
          </p>
          <p className="text-xs text-rose-200/90">{loadState.message}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {loadState.status === "waiting-chain" && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 py-3 text-sky-200"
        >
          <div className="flex items-center gap-2.5">
            <Loader2 className="size-4 shrink-0 animate-spin text-sky-400" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-sky-200">
                Waiting for Hedera finality…
              </p>
              <p className="text-xs text-sky-300/80">
                Transaction submitted to Hashio / Mirror Node. State updates automatically once consensus settles.
              </p>
            </div>
          </div>
          {loadState.txId && (
            <code className="rounded bg-sky-950/60 px-2 py-1 font-mono text-xs text-sky-300">
              {loadState.txId}
            </code>
          )}
        </div>
      )}

      {coalitionState === CoalitionState.Breached && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-rose-200"
        >
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-rose-400" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-rose-300">
              Coalition Breached — Collateral Slashed
            </p>
            <p className="text-xs text-rose-200/85">
              Supplier missed the delivery deadline. <code className="font-mono">claimBreach()</code> slashed underwriter collateral pro rata back to all three buyers.
            </p>
          </div>
        </div>
      )}

      {coalitionState === CoalitionState.Expired && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-amber-200"
        >
          <Clock className="mt-0.5 size-5 shrink-0 text-amber-400" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-amber-300">
              Coalition Expired — Deposits Refunded
            </p>
            <p className="text-xs text-amber-200/85">
              Funding deadline elapsed before all 3 buyer deposits arrived. <code className="font-mono">expire()</code> refunded deposited HBAR without double-payment.
            </p>
          </div>
        </div>
      )}

      {children}
    </div>
  );
}

export function GuardrailRejectedBanner({ failures }: { failures: string[] }) {
  if (failures.length === 0) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-rose-200"
    >
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-rose-400" aria-hidden="true" />
      <div className="space-y-0.5">
        <p className="text-sm font-semibold text-rose-300">
          Swap Blocked by Treasury Guardrails
        </p>
        <p className="text-xs text-rose-200/85">
          Failed checks: <span className="font-mono">{failures.join(", ")}</span>. No HBAR was swapped and no funds left the treasury.
        </p>
      </div>
    </div>
  );
}

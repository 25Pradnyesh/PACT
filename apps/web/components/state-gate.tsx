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
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-64" />
          <Skeleton className="h-4 w-48" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-10 w-52" />
          <div className="grid gap-4 pt-2 sm:grid-cols-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <Skeleton className="h-5 w-44" />
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-3/4" />
          </CardContent>
        </Card>
        <Card className="lg:col-span-4">
          <CardHeader>
            <Skeleton className="h-5 w-36" />
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        </Card>
      </div>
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
        className="flex items-start gap-3 rounded-[6px] border border-seal border-l-4 bg-surface p-4 text-ink"
      >
        <XCircle className="mt-0.5 size-5 shrink-0 text-seal" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-[16px] font-semibold text-seal">
            RPC or mirror node error
          </p>
          <p className="text-[14px] text-ink">{loadState.message}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {loadState.status === "waiting-chain" && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ink border-l-4 bg-surface px-4 py-3 text-ink"
        >
          <div className="flex items-center gap-2.5">
            <Loader2 className="size-4 shrink-0 animate-spin text-ink" aria-hidden="true" />
            <div>
              <p className="text-[14px] font-semibold text-ink">
                Waiting for Hedera finality
              </p>
              <p className="text-[14px] text-ink-muted">
                Transaction submitted to Hashio. This view updates once consensus settles.
              </p>
            </div>
          </div>
          {loadState.txId && (
            <code className="rounded-[4px] border border-engrave/60 bg-paper px-2.5 py-1 font-mono text-[14px] text-ink">
              {loadState.txId}
            </code>
          )}
        </div>
      )}

      {coalitionState === CoalitionState.Breached && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-[6px] border border-seal border-l-4 bg-surface px-4 py-3 text-ink"
        >
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-seal" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="text-[16px] font-semibold text-seal">
              Coalition breached — collateral slashed
            </p>
            <p className="text-[14px] text-ink-muted">
              The supplier missed the delivery deadline. Breach settlement
              slashed underwriter collateral pro rata back to all three buyers.
            </p>
          </div>
        </div>
      )}

      {coalitionState === CoalitionState.Expired && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-[6px] border border-engrave border-l-4 border-l-ink bg-surface px-4 py-3 text-ink"
        >
          <Clock className="mt-0.5 size-5 shrink-0 text-ink" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="text-[16px] font-semibold text-ink">
              Coalition expired — deposits refunded
            </p>
            <p className="text-[14px] text-ink-muted">
              The funding deadline passed before all three buyer deposits arrived.
              Expiry settlement refunded deposited HBAR without double payment.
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
      className="flex items-start gap-3 rounded-[6px] border border-seal border-l-4 bg-surface px-4 py-3 text-ink"
    >
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-seal" aria-hidden="true" />
      <div className="space-y-0.5">
        <p className="text-[16px] font-semibold text-seal">
          Swap blocked by treasury guardrails
        </p>
        <p className="text-[14px] text-ink-muted">
          Failed checks: <span className="font-medium text-ink">{failures.join(", ")}</span>.
          No HBAR was swapped and no funds left the treasury.
        </p>
      </div>
    </div>
  );
}

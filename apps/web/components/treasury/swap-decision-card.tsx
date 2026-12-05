import { ArrowRight, Check, X } from "lucide-react";
import type { GuardrailName, GuardrailResult, SwapQuote } from "@pact/core";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatHbar, formatUsdc, formatUtcTime } from "@/lib/format";

export interface SwapDecisionCardProps {
  quote: SwapQuote;
  guardrails: GuardrailResult;
}

const GUARDRAIL_LABELS: Record<GuardrailName, string> = {
  slippage: "Max Slippage",
  quoteAge: "Quote Freshness",
  minSavings: "Min Net Savings",
  reserve: "Reserve Floor",
  amountLimit: "Max Swap Amount",
};

export function SwapDecisionCard({ quote, guardrails }: SwapDecisionCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>SaucerSwap Decision &amp; 5 Guardrails</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Deterministic pre-swap checks before converting HBAR → USDC
          </p>
        </div>

        <Badge variant={guardrails.ok ? "success" : "danger"}>
          {guardrails.ok ? (
            <Check className="size-3.5" aria-hidden="true" />
          ) : (
            <X className="size-3.5" aria-hidden="true" />
          )}
          <span>{guardrails.ok ? "Approved (5/5 passed)" : `Rejected (${guardrails.failures.length} failed)`}</span>
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid gap-3 rounded-lg border border-border/60 bg-background/50 p-3.5 text-xs sm:grid-cols-4">
          <div>
            <p className="text-muted-foreground">Route ({quote.dex})</p>
            <p className="mt-1 flex items-center gap-1 font-mono text-foreground">
              <span>{quote.route[0]?.split(" ")[0] ?? "WHBAR"}</span>
              <ArrowRight className="size-3 text-muted-foreground" aria-hidden="true" />
              <span>{quote.route[1]?.split(" ")[0] ?? "USDC"}</span>
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Input Amount</p>
            <p className="mt-1 font-mono font-semibold tabular-nums">
              {formatHbar(quote.amountInTinybar, 2)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Expected / Min Out</p>
            <p className="mt-1 font-mono font-semibold tabular-nums">
              {formatUsdc(quote.amountOutUsdc)} / {formatUsdc(quote.minAmountOutUsdc)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Quote Timestamp</p>
            <p className="mt-1 font-mono tabular-nums">
              {formatUtcTime(quote.fetchedAt)}
            </p>
          </div>
        </div>

        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {guardrails.checks.map((check) => (
            <li
              key={check.name}
              className={cn(
                "flex flex-col justify-between gap-2 rounded-lg border p-3 text-xs",
                check.ok
                  ? "border-emerald-500/30 bg-emerald-500/10"
                  : "border-rose-500/40 bg-rose-500/10",
              )}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-semibold text-foreground">
                  {GUARDRAIL_LABELS[check.name]}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 font-mono text-[11px] font-semibold",
                    check.ok ? "text-emerald-400" : "text-rose-400",
                  )}
                >
                  {check.ok ? (
                    <>
                      <Check className="size-3.5" aria-hidden="true" />
                      <span>PASS</span>
                    </>
                  ) : (
                    <>
                      <X className="size-3.5" aria-hidden="true" />
                      <span>FAIL</span>
                    </>
                  )}
                </span>
              </div>
              <p className="font-mono text-[11px] text-muted-foreground">
                {check.detail}
              </p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

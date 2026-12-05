import { Check, X } from "lucide-react";
import type { GuardrailName, GuardrailResult, SwapQuote } from "@pact/core";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatHbar, formatUsdc, formatUtcTime } from "@/lib/format";

export interface SwapDecisionCardProps {
  quote: SwapQuote;
  guardrails: GuardrailResult;
}

const GUARDRAIL_LABELS: Record<GuardrailName, string> = {
  slippage: "Maximum slippage",
  quoteAge: "Quote freshness",
  minSavings: "Minimum net savings",
  reserve: "Reserve floor",
  amountLimit: "Maximum swap amount",
};

function splitDetail(detail: string): { measured: string; limit: string } {
  const match = detail.match(/^(.*?)\s*(<=|>=|≤|≥|<|>)\s*(.+)$/);
  if (!match) {
    return { measured: detail, limit: "Policy limit" };
  }
  const [, left, op, right] = match;
  return {
    measured: left.trim(),
    limit: `${op} ${right.trim()}`,
  };
}

export function SwapDecisionCard({ quote, guardrails }: SwapDecisionCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>SaucerSwap approval slip</CardTitle>
          <p className="mt-1 text-[14px] text-ink-muted">
            Five checks the treasury runs before it swaps HBAR for USDC
          </p>
        </div>

        <Badge variant={guardrails.ok ? "success" : "danger"}>
          {guardrails.ok ? (
            <Check className="size-3.5" aria-hidden="true" />
          ) : (
            <X className="size-3.5" aria-hidden="true" />
          )}
          <span>
            {guardrails.ok
              ? "Approved (5 of 5 passed)"
              : `Rejected (${guardrails.failures.length} failed)`}
          </span>
        </Badge>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Quote summary strip */}
        <dl className="grid gap-4 rounded-[6px] border border-engrave/60 bg-paper p-4 text-[14px] sm:grid-cols-4">
          <div>
            <dt className="text-ink-muted">Route ({quote.dex})</dt>
            <dd className="mt-1 font-medium text-ink">
              {quote.route[0]?.split(" ")[0] ?? "WHBAR"} to{" "}
              {quote.route[1]?.split(" ")[0] ?? "USDC"}
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Input amount</dt>
            <dd className="mt-1 font-semibold text-ink tabular-nums">
              {formatHbar(quote.amountInTinybar, 2)}
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Expected / min output</dt>
            <dd className="mt-1 font-semibold text-ink tabular-nums">
              {formatUsdc(quote.amountOutUsdc)} / {formatUsdc(quote.minAmountOutUsdc)}
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Quote timestamp</dt>
            <dd className="mt-1 text-ink tabular-nums">
              {formatUtcTime(quote.fetchedAt)}
            </dd>
          </div>
        </dl>

        {/* Five guardrails as a ruled approval slip table */}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Rule</TableHead>
              <TableHead>Measured</TableHead>
              <TableHead>Limit</TableHead>
              <TableHead className="text-right">Decision</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {guardrails.checks.map((check) => {
              const { measured, limit } = splitDetail(check.detail);
              return (
                <TableRow key={check.name}>
                  <TableCell className="font-medium text-ink whitespace-nowrap">
                    {GUARDRAIL_LABELS[check.name]}
                  </TableCell>
                  <TableCell className="text-ink tabular-nums">
                    {measured}
                  </TableCell>
                  <TableCell className="text-ink-muted tabular-nums">
                    {limit}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    {check.ok ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-note">
                        <Check className="size-4" aria-hidden="true" />
                        <span>Passed</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-seal">
                        <X className="size-4" aria-hidden="true" />
                        <span>Failed</span>
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

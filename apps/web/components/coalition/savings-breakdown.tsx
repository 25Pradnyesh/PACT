import { CheckCircle2, XCircle } from "lucide-react";
import type { CoalitionMember, EconomicsResult, SupplierQuote } from "@pact/core";
import { OriginBadge } from "@/components/origin-badge";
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
import { formatUsdc } from "@/lib/format";

export interface SavingsBreakdownProps {
  quotes: SupplierQuote[];
  members: CoalitionMember[];
  economics: EconomicsResult | null;
  minSavingsUsdc: bigint;
}

function pctWidth(part: bigint, total: bigint): number {
  if (total <= 0n || part <= 0n) return 0;
  const pct = Number((part * 100n) / total);
  return Math.max(2, Math.min(100, pct));
}

export function SavingsBreakdown({
  quotes,
  members,
  economics,
  minSavingsUsdc,
}: SavingsBreakdownProps) {
  const baselineQuotes = quotes.filter((q) => q.kind === "baseline");
  const coalitionQuote = quotes.find((q) => q.kind === "coalition");
  const memberCount = BigInt(Math.max(1, members.length));

  const baselineTotal = economics?.baselineTotalUsdc ?? 0n;
  const coalitionCost = economics?.coalitionCostUsdc ?? 0n;
  const netSavings = economics?.netSavingsUsdc ?? 0n;
  const pass = economics?.pass ?? false;

  // Deterministic integer share of total coalition cost per buyer (remainder on index 0)
  const baseShare = coalitionCost / memberCount;
  const remainder = coalitionCost % memberCount;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Savings Breakdown</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Individual baseline quotes vs. pooled coalition cost (6-dec USDC integer math)
          </p>
        </div>

        <Badge variant={pass ? "success" : "danger"}>
          {pass ? (
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
          ) : (
            <XCircle className="size-3.5" aria-hidden="true" />
          )}
          <span>
            {pass ? "Passes" : "Fails"} min savings ({formatUsdc(minSavingsUsdc)})
          </span>
        </Badge>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Waterfall-style horizontal bars */}
        <div className="space-y-3 rounded-lg border border-border/60 bg-background/50 p-4">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                Sum of 3 Individual Baselines
              </span>
              <span className="font-mono font-semibold tabular-nums">
                {formatUsdc(baselineTotal)}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-zinc-400"
                style={{ width: "100%" }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                Coalition Total Cost (Supplier {coalitionQuote ? formatUsdc(coalitionQuote.priceUsdc) : "—"} + UW + Swap + Chain)
              </span>
              <span className="font-mono font-semibold tabular-nums">
                {formatUsdc(coalitionCost)}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-sky-400"
                style={{ width: `${pctWidth(coalitionCost, baselineTotal)}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-emerald-400">Net Savings</span>
              <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                {formatUsdc(netSavings)}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-emerald-400"
                style={{ width: `${pctWidth(netSavings, baselineTotal)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Per-buyer table */}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Buyer</TableHead>
              <TableHead className="text-right">Baseline</TableHead>
              <TableHead className="text-right">Coalition Share</TableHead>
              <TableHead className="text-right">Buyer Net Savings</TableHead>
              <TableHead className="text-right">Quote Origin</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member, idx) => {
              const bq = baselineQuotes.find((q) => q.forBuyer === member.ensName);
              const baseline = bq?.priceUsdc ?? 0n;
              const share = baseShare + (BigInt(idx) < remainder ? 1n : 0n);
              const saved = baseline - share;

              return (
                <TableRow key={member.ensName}>
                  <TableCell className="font-mono text-xs">{member.ensName}</TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums">
                    {formatUsdc(baseline)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums">
                    {formatUsdc(share)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold text-emerald-400 tabular-nums">
                    +{formatUsdc(saved)}
                  </TableCell>
                  <TableCell className="text-right">
                    <OriginBadge origin={bq?.origin ?? "simulated"} />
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

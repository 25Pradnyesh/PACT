import { Check, X } from "lucide-react";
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
          <CardTitle>Savings breakdown</CardTitle>
          <p className="mt-1 text-[14px] text-ink-muted">
            Individual baseline quotes compared against pooled coalition cost in integer USDC.
          </p>
        </div>

        <Badge variant={pass ? "success" : "danger"}>
          {pass ? (
            <Check className="size-3.5" aria-hidden="true" />
          ) : (
            <X className="size-3.5" aria-hidden="true" />
          )}
          <span>
            {pass ? "Passes" : "Fails"} minimum ({formatUsdc(minSavingsUsdc)})
          </span>
        </Badge>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Comparison bars */}
        <div className="space-y-3.5 rounded-[6px] border border-engrave/60 bg-paper p-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[14px]">
              <span className="text-ink-muted">Sum of three individual baselines</span>
              <span className="font-semibold text-ink tabular-nums">
                {formatUsdc(baselineTotal)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-engrave/25">
              <div className="h-full rounded-full bg-engrave" style={{ width: "100%" }} />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[14px]">
              <span className="text-ink-muted">
                Coalition cost (supplier{" "}
                {coalitionQuote ? formatUsdc(coalitionQuote.priceUsdc) : "—"} plus fees)
              </span>
              <span className="font-semibold text-ink tabular-nums">
                {formatUsdc(coalitionCost)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-engrave/25">
              <div
                className="h-full rounded-full bg-ink"
                style={{ width: `${pctWidth(coalitionCost, baselineTotal)}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[14px]">
              <span className="font-medium text-note">Net savings</span>
              <span className="font-semibold text-note tabular-nums">
                {formatUsdc(netSavings)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-engrave/25">
              <div
                className="h-full rounded-full bg-note"
                style={{ width: `${pctWidth(netSavings, baselineTotal)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Per-buyer ruled table */}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Buyer</TableHead>
              <TableHead className="text-right">Baseline</TableHead>
              <TableHead className="text-right">Coalition share</TableHead>
              <TableHead className="text-right">Buyer savings</TableHead>
              <TableHead className="text-right">Origin</TableHead>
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
                  <TableCell className="font-medium text-ink">
                    {member.ensName}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatUsdc(baseline)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatUsdc(share)}
                  </TableCell>
                  <TableCell className="text-right font-semibold text-note tabular-nums">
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

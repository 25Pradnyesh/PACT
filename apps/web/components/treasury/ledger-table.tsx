import type { LedgerEntry } from "@pact/core";
import { OriginBadge } from "@/components/origin-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatAmount, formatUtcTime, truncateHex } from "@/lib/format";

export interface LedgerTableProps {
  entries: LedgerEntry[];
}

export function LedgerTable({ entries }: LedgerTableProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-baseline justify-between gap-3">
        <div>
          <CardTitle>Treasury ledger</CardTitle>
          <p className="mt-1 text-[14px] text-ink-muted">
            Every HBAR and USDC movement, matched to its HCS message and marked real or simulated
          </p>
        </div>
        <span className="shrink-0 text-[14px] text-ink-muted tabular-nums">
          {entries.length} entries
        </span>
      </CardHeader>

      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Time</TableHead>
              <TableHead>Direction</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Counterparty</TableHead>
              <TableHead>Memo</TableHead>
              <TableHead>Transaction</TableHead>
              <TableHead className="text-right">Origin</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell className="text-ink-muted tabular-nums whitespace-nowrap">
                  {formatUtcTime(entry.ts)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <span
                    className={
                      entry.direction === "in"
                        ? "font-medium text-note"
                        : "font-medium text-ink-muted"
                    }
                  >
                    {entry.direction === "in" ? "Inflow" : "Outflow"}
                  </span>
                </TableCell>
                <TableCell className="text-right font-semibold text-ink tabular-nums whitespace-nowrap">
                  {entry.direction === "in" ? "+" : "-"}
                  {formatAmount(entry.amount, entry.unit)}
                </TableCell>
                <TableCell className="text-ink whitespace-nowrap">
                  {entry.counterparty}
                </TableCell>
                <TableCell className="min-w-[200px] text-ink-muted">
                  {entry.memo}
                </TableCell>
                <TableCell
                  className="font-mono text-ink-muted whitespace-nowrap"
                  title={entry.txId ?? undefined}
                >
                  {entry.txId ? truncateHex(entry.txId, 10, 6) : "—"}
                </TableCell>
                <TableCell className="text-right">
                  <OriginBadge origin={entry.origin} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

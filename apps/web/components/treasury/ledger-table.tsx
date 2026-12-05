import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import type { LedgerEntry } from "@pact/core";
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
import { formatAmount, formatUtcTime, truncateHex } from "@/lib/format";

export interface LedgerTableProps {
  entries: LedgerEntry[];
}

export function LedgerTable({ entries }: LedgerTableProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div>
          <CardTitle>Treasury P&amp;L Ledger</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Every inflow/outflow reconciled with HCS &amp; tagged real vs. simulated
          </p>
        </div>
        <Badge variant="outline" className="font-mono">
          {entries.length} entries
        </Badge>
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
              <TableHead>Tx</TableHead>
              <TableHead className="text-right">Origin</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell className="font-mono text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                  {formatUtcTime(entry.ts)}
                </TableCell>
                <TableCell>
                  {entry.direction === "in" ? (
                    <Badge variant="success">
                      <ArrowDownLeft className="size-3" aria-hidden="true" />
                      <span>In</span>
                    </Badge>
                  ) : (
                    <Badge variant="secondary">
                      <ArrowUpRight className="size-3" aria-hidden="true" />
                      <span>Out</span>
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                  {entry.direction === "in" ? "+" : "-"}
                  {formatAmount(entry.amount, entry.unit)}
                </TableCell>
                <TableCell className="text-xs whitespace-nowrap">
                  {entry.counterparty}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground min-w-[200px]">
                  {entry.memo}
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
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

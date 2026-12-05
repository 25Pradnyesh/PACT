import type { HcsMessage } from "@pact/core";
import { OriginBadge } from "@/components/origin-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatHbar, formatUsdc, formatUtcTime, truncateHex } from "@/lib/format";

export interface HcsFeedEntry {
  sequenceNumber: number;
  message: HcsMessage;
}

export interface HcsFeedProps {
  items: HcsFeedEntry[];
}

function summarizeMessage(msg: HcsMessage): string {
  switch (msg.type) {
    case "INTENT":
      return `SKU ${msg.data.skuId} x${msg.data.lots} · max ${formatUsdc(msg.data.maxBudgetUsdc)}`;
    case "BASELINE_QUOTE":
      return `${msg.data.forBuyer}: ${formatUsdc(msg.data.priceUsdc)}`;
    case "COALITION_QUOTE":
      return `Volume x${msg.data.lots}: ${formatUsdc(msg.data.priceUsdc)}`;
    case "ECON_CHECK":
      return `Net savings ${formatUsdc(msg.data.netSavingsUsdc)} (${msg.data.pass ? "PASS" : "FAIL"})`;
    case "COALITION_CREATED":
      return `Escrow ${truncateHex(msg.data.escrow)}`;
    case "DEPOSIT":
      return `Deposited ${formatHbar(msg.data.amountTinybar)}`;
    case "UNDERWRITE":
      return `Collateral ${formatHbar(msg.data.collateralTinybar)} · fee ${formatHbar(msg.data.feeTinybar)}`;
    case "SWAP_DECISION":
      return `${msg.data.approved ? "Approved" : "Rejected"} · ${formatHbar(msg.data.amountInTinybar)} -> ${formatUsdc(msg.data.expectedOutUsdc)} (${msg.data.slippageBps} bps)`;
    case "SWAP_RESULT":
      return `Swapped ${formatHbar(msg.data.amountInTinybar)} -> ${formatUsdc(msg.data.amountOutUsdc)}`;
    case "SUPPLIER_PAID":
      return `Paid ${formatUsdc(msg.data.amountUsdc)}`;
    case "DELIVERY_COMMIT":
      return `sha256 ${truncateHex(msg.data.hash)}`;
    case "RECEIPT":
      return `Hash match: ${msg.data.hashMatches ? "yes" : "no"}`;
    case "SETTLED":
      return msg.data.txId ? `Tx ${truncateHex(msg.data.txId)}` : "Settled";
    case "BREACH":
      return `Slashed ${formatHbar(msg.data.slashedTinybar)}`;
    case "EXPIRED":
      return `Refunded ${formatHbar(msg.data.refundedTinybar)}`;
    case "DISSOLVED":
      return "Coalition dissolved";
  }
}

export function HcsFeed({ items }: HcsFeedProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div>
          <CardTitle>Live HCS Evidence Feed</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Ordered consensus log from Hedera Consensus Service topic
          </p>
        </div>
        <Badge variant="outline" className="font-mono">
          {items.length} events
        </Badge>
      </CardHeader>

      <CardContent>
        <ul className="divide-y divide-border/60">
          {items.map(({ sequenceNumber, message }) => (
            <li
              key={`${sequenceNumber}-${message.correlationId}`}
              className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  #{sequenceNumber}
                </span>
                <Badge variant="secondary" className="font-mono text-[11px]">
                  {message.type}
                </Badge>
                <span className="truncate font-mono text-xs text-foreground">
                  {message.actor}
                </span>
                <span className="text-xs text-muted-foreground">
                  {summarizeMessage(message)}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <OriginBadge origin={message.origin} />
                <time
                  dateTime={new Date(message.ts).toISOString()}
                  className="font-mono text-[11px] text-muted-foreground tabular-nums"
                >
                  {formatUtcTime(message.ts)}
                </time>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

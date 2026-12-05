import type { ReactNode } from "react";
import type { HcsMessage } from "@pact/core";
import { OriginBadge } from "@/components/origin-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatHbar, formatUsdc, formatUtcTime, truncateHex } from "@/lib/format";

export interface HcsFeedEntry {
  sequenceNumber: number;
  message: HcsMessage;
}

export interface HcsFeedProps {
  items: HcsFeedEntry[];
}

function eventLabel(type: HcsMessage["type"]): string {
  switch (type) {
    case "INTENT":
      return "Buyer intent";
    case "BASELINE_QUOTE":
      return "Baseline quote";
    case "COALITION_QUOTE":
      return "Coalition quote";
    case "ECON_CHECK":
      return "Economics check";
    case "COALITION_CREATED":
      return "Coalition created";
    case "DEPOSIT":
      return "Deposit";
    case "UNDERWRITE":
      return "Underwrite";
    case "AI_PROPOSAL":
      return "AI proposal";
    case "SWAP_DECISION":
      return "Swap decision";
    case "SWAP_RESULT":
      return "Swap result";
    case "SUPPLIER_PAID":
      return "Supplier paid";
    case "DELIVERY_COMMIT":
      return "Delivery commit";
    case "RECEIPT":
      return "Receipt";
    case "SETTLED":
      return "Settled";
    case "BREACH":
      return "Breach";
    case "EXPIRED":
      return "Expired";
    case "DISSOLVED":
      return "Dissolved";
  }
}

function summarizeMessage(msg: HcsMessage): ReactNode {
  switch (msg.type) {
    case "INTENT":
      return (
        <>
          SKU {msg.data.skuId} x{msg.data.lots}, max {formatUsdc(msg.data.maxBudgetUsdc)}
        </>
      );
    case "BASELINE_QUOTE":
      return (
        <>
          {msg.data.forBuyer}: {formatUsdc(msg.data.priceUsdc)}
        </>
      );
    case "COALITION_QUOTE":
      return (
        <>
          Volume x{msg.data.lots}: {formatUsdc(msg.data.priceUsdc)}
        </>
      );
    case "ECON_CHECK":
      return (
        <>
          Net savings {formatUsdc(msg.data.netSavingsUsdc)} (
          {msg.data.pass ? "passed" : "failed"})
        </>
      );
    case "COALITION_CREATED":
      return (
        <>
          Escrow <span className="font-mono">{truncateHex(msg.data.escrow)}</span>
        </>
      );
    case "DEPOSIT":
      return <>Deposited {formatHbar(msg.data.amountTinybar)}</>;
    case "UNDERWRITE":
      return (
        <>
          Collateral {formatHbar(msg.data.collateralTinybar)}, fee{" "}
          {formatHbar(msg.data.feeTinybar)}
        </>
      );
    case "AI_PROPOSAL":
      return (
        <>
          {msg.data.proposal}: {msg.data.rationale}
        </>
      );
    case "SWAP_DECISION":
      return (
        <>
          {msg.data.approved ? "Approved" : "Rejected"}{" "}
          {formatHbar(msg.data.amountInTinybar)} for{" "}
          {formatUsdc(msg.data.expectedOutUsdc)} ({msg.data.slippageBps} bps)
        </>
      );
    case "SWAP_RESULT":
      return (
        <>
          Swapped {formatHbar(msg.data.amountInTinybar)} for{" "}
          {formatUsdc(msg.data.amountOutUsdc)}
        </>
      );
    case "SUPPLIER_PAID":
      return <>Paid {formatUsdc(msg.data.amountUsdc)}</>;
    case "DELIVERY_COMMIT":
      return (
        <>
          Hash <span className="font-mono">{truncateHex(msg.data.hash)}</span>
        </>
      );
    case "RECEIPT":
      return <>Hash match: {msg.data.hashMatches ? "verified" : "mismatch"}</>;
    case "SETTLED":
      return msg.data.txId ? (
        <>
          Transaction <span className="font-mono">{truncateHex(msg.data.txId)}</span>
        </>
      ) : (
        "Settled"
      );
    case "BREACH":
      return <>Slashed {formatHbar(msg.data.slashedTinybar)}</>;
    case "EXPIRED":
      return <>Refunded {formatHbar(msg.data.refundedTinybar)}</>;
    case "DISSOLVED":
      return "Coalition dissolved";
  }
}

export function HcsFeed({ items }: HcsFeedProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-baseline justify-between gap-3">
        <div>
          <CardTitle>Consensus event log</CardTitle>
          <p className="mt-1 text-[14px] text-ink-muted">
            Every agent decision, in the order Hedera stamped it
          </p>
        </div>
        <span className="shrink-0 text-[14px] text-ink-muted tabular-nums">
          {items.length} events
        </span>
      </CardHeader>

      <CardContent>
        <ul className="divide-y divide-engrave/50">
          {items.map(({ sequenceNumber, message }) => (
            <li
              key={`${sequenceNumber}-${message.correlationId}`}
              className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 min-w-0 text-[14px]">
                <span className="text-ink-muted tabular-nums">
                  #{sequenceNumber}
                </span>
                <span className="font-semibold text-ink">
                  {eventLabel(message.type)}
                </span>
                <span className="truncate text-ink">{message.actor}</span>
                <span className="text-ink-muted tabular-nums">
                  {summarizeMessage(message)}
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <OriginBadge origin={message.origin} />
                <time
                  dateTime={new Date(message.ts).toISOString()}
                  className="text-[14px] text-ink-muted tabular-nums"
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

"use client";

import { useState } from "react";
import type { CoalitionProjection } from "@pact/core";
import { formatHbar, formatUsdc } from "@/lib/format";
import { receiptJson, receiptOf } from "@/lib/replay";
import { shortId } from "@/lib/pact-data";

const BTN = "inline-flex min-h-11 items-center rounded-lg border border-ink/70 px-4 text-[14px] font-medium hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ink";

function Money({ v, unit, muted }: { v: bigint | null; unit: "usdc" | "hbar"; muted?: boolean }) {
  if (v === null) return <span className="text-ink-muted">Not recorded</span>;
  const short = unit === "usdc" ? formatUsdc(v) : formatHbar(v);
  const exact = unit === "usdc" ? formatUsdc(v, 6) : formatHbar(v, 8);
  return (
    <span className={`tabular-nums ${muted ? "text-ink-muted" : ""}`} title={`Exact: ${exact}`}>
      {short}
    </span>
  );
}

/** Settlement receipt for one coalition: outcome, cost waterfall, buyers, transactions, export. */
export function ReceiptPanel({ projection, topicId, escrow }: { projection: CoalitionProjection; topicId: string; escrow: string | null }) {
  const r = receiptOf(projection);
  const simulatedSupplier = projection.events.some((e) => e.message.type === "COALITION_QUOTE" && e.message.origin === "simulated");
  const [copied, setCopied] = useState<string | null>(null);

  const auditUrl = () => `${location.origin}/activity?id=${r.coalitionId}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(auditUrl());
      setCopied("Link copied");
    } catch {
      setCopied("Copy failed; the link is in the address bar of the audit page");
    }
  };
  const download = () => {
    const blob = new Blob([receiptJson(r, { topicId, escrow })], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `pact-receipt-${shortId(r.coalitionId)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const headline =
    r.outcome === "settled"
      ? { text: "Settled", detail: "The buyers saved", value: <Money v={r.netSavingsUsdc} unit="usdc" />, cls: "text-note" }
      : r.outcome === "breached"
        ? { text: "Breached", detail: "Collateral paid to buyers (recorded)", value: <Money v={r.compensationTinybar} unit="hbar" />, cls: "text-seal" }
        : r.outcome === "expired"
          ? { text: "Expired", detail: "Deposits refunded (recorded)", value: <Money v={r.refundTinybar} unit="hbar" />, cls: "text-ink" }
          : { text: "In progress", detail: "Projected savings, not realized", value: <Money v={r.netSavingsUsdc} unit="usdc" muted />, cls: "text-ink" };

  return (
    <section aria-labelledby="receipt-title" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 id="receipt-title" className="text-[20px] font-medium text-ink">
            Receipt <span className="font-mono text-[15px] text-ink-muted">{shortId(r.coalitionId)}</span>
          </h3>
          <p className={`text-[15px] font-medium ${headline.cls}`}>{headline.text}</p>
        </div>
        <div className="text-right">
          <p className="text-[13px] text-ink-muted">{headline.detail}</p>
          <p className="text-[32px] leading-tight font-medium tracking-tight">{headline.value}</p>
        </div>
      </div>

      <dl className="divide-y divide-engrave rounded-xl border border-engrave bg-surface px-4 text-[15px]">
        <div className="flex justify-between gap-4 py-2.5">
          <dt>Three buyers buying alone</dt>
          <dd><Money v={r.baselineUsdc} unit="usdc" /></dd>
        </div>
        <div className="flex justify-between gap-4 py-2.5">
          <dt>Supplier group price {simulatedSupplier ? <span className="text-[13px] text-ink-muted">(simulated supplier)</span> : null}</dt>
          <dd><Money v={r.supplierUsdc} unit="usdc" /></dd>
        </div>
        <div className="flex justify-between gap-4 py-2.5">
          <dt>Underwriter fee, swap and gas <span className="text-[13px] text-ink-muted">(estimated at quote time)</span></dt>
          <dd><Money v={r.feesUsdc} unit="usdc" /></dd>
        </div>
        <div className="flex justify-between gap-4 py-2.5 font-medium">
          <dt>All-in cost together</dt>
          <dd><Money v={r.allInUsdc} unit="usdc" /></dd>
        </div>
        <div className="flex justify-between gap-4 py-2.5 font-medium">
          <dt>{r.savingsRealized ? "Net savings" : "Projected savings, not realized"}</dt>
          <dd className={r.savingsRealized ? "text-note" : "text-ink-muted"}><Money v={r.netSavingsUsdc} unit="usdc" /></dd>
        </div>
      </dl>
      <p className="text-[13px] text-ink-muted">
        Amounts show two decimals; hover any figure for the exact value. Savings come from the economics check recorded before the trade. Underwriter collateral is separate from the purchase:{" "}
        <Money v={r.collateralTinybar} unit="hbar" />.
      </p>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[440px] border-collapse text-[15px]">
          <caption className="mb-2 text-left text-[13px] text-ink-muted">Per buyer</caption>
          <thead>
            <tr className="border-b border-ink/60 text-left text-[13px] text-ink-muted">
              <th scope="col" className="py-2 pr-3 font-normal">Buyer</th>
              <th scope="col" className="py-2 pr-3 font-normal">Deposit</th>
              <th scope="col" className="py-2 pr-3 font-normal">Share of all-in cost</th>
              <th scope="col" className="py-2 font-normal">Delivery receipt</th>
            </tr>
          </thead>
          <tbody>
            {r.buyers.map((b) => (
              <tr key={b.name} className="border-b border-engrave">
                <td className="py-2.5 pr-3">{b.name}</td>
                <td className="py-2.5 pr-3"><Money v={b.depositTinybar} unit="hbar" /></td>
                <td className="py-2.5 pr-3"><Money v={b.shareUsdc} unit="usdc" /></td>
                <td className="py-2.5">{b.receipt === "confirmed" ? "Hash matches" : b.receipt === "mismatch" ? "Hash mismatch" : "Not confirmed"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <details className="rounded-xl border border-engrave bg-surface px-4 py-3">
        <summary className="min-h-11 cursor-pointer content-center text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-ink">
          Transactions on Hedera testnet ({r.transfers.length})
        </summary>
        <ul className="mt-2 space-y-1.5 text-[14px]">
          {r.transfers.map((t) => (
            <li key={t.txId + t.label} className="flex flex-wrap justify-between gap-x-4">
              <span>{t.label}</span>
              <a href={t.href} target="_blank" rel="noreferrer" className="font-mono text-[13px] text-brand-ink underline underline-offset-4">
                View on HashScan
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[13px] text-ink-muted">Each link is the transaction the agent recorded on HCS. The delivery artifact behind the committed hash is simulated.</p>
      </details>

      <div className="flex flex-wrap items-center gap-3">
        <a href={`/activity?id=${r.coalitionId}`} className={BTN}>
          View full audit trail
        </a>
        <button type="button" onClick={copy} className={BTN}>
          Copy audit link
        </button>
        <button type="button" onClick={download} className={BTN}>
          Export receipt JSON
        </button>
        <span role="status" className="text-[13px] text-ink-muted">
          {copied}
        </span>
      </div>
    </section>
  );
}

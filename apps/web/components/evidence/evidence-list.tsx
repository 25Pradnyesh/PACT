"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { EvidenceItem, EvidenceKind } from "@pact/core";
import { OriginBadge } from "@/components/origin-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { truncateMiddle } from "@/lib/format";

export interface EvidenceListProps {
  items: EvidenceItem[];
}

const KIND_LABELS: Record<EvidenceKind, string> = {
  contract: "Contract",
  tx: "Transaction",
  hcs: "HCS topic",
  ens: "ENS record",
  swap: "SaucerSwap",
};

function explorerLinkLabel(item: EvidenceItem): string {
  if (item.kind === "ens" || (item.href && item.href.includes("ens.domains"))) {
    return "View on ENS";
  }
  return "View on HashScan";
}

export function EvidenceList({ items }: EvidenceListProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function handleCopy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts; fail silently.
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-baseline justify-between gap-3">
        <div>
          <CardTitle>Evidence register</CardTitle>
          <p className="mt-1 text-[14px] text-ink-muted">
            Every on-chain record behind this coalition, each one checkable on HashScan or ENS
          </p>
        </div>
        <span className="shrink-0 text-[14px] text-ink-muted tabular-nums">
          {items.length} records
        </span>
      </CardHeader>

      <CardContent>
        {/* Column headers on medium+ viewports */}
        <div
          aria-hidden="true"
          className="hidden border-b border-engrave pb-2.5 text-[14px] font-medium text-ink-muted md:grid md:grid-cols-[110px_minmax(0,1.25fr)_minmax(0,1fr)_auto] md:gap-4"
        >
          <span>Kind</span>
          <span>Record</span>
          <span>Identifier</span>
          <span className="text-right">Verification</span>
        </div>

        <ul className="divide-y divide-engrave/50">
          {items.map((item, idx) => {
            const key = `${item.kind}-${idx}-${item.value}`;
            const isCopied = copiedKey === key;

            return (
              <li
                key={key}
                className="flex flex-col gap-2.5 py-3.5 last:pb-0 md:grid md:grid-cols-[110px_minmax(0,1.25fr)_minmax(0,1fr)_auto] md:items-center md:gap-4"
              >
                <span className="text-[14px] font-medium text-ink-muted">
                  {KIND_LABELS[item.kind]}
                </span>

                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="text-[14px] font-medium text-ink">
                    {item.label}
                  </span>
                  <OriginBadge origin={item.origin} />
                </div>

                <p
                  className="truncate font-mono text-[14px] text-ink-muted"
                  title={item.value}
                >
                  {truncateMiddle(item.value, 10, 8)}
                </p>

                <div className="flex flex-wrap items-center gap-3 md:justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleCopy(key, item.value)}
                    aria-label={`Copy ${item.label}`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="size-3.5 text-note" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </Button>

                  {item.href && (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center rounded-[4px] text-[14px] font-medium text-ink underline decoration-engrave underline-offset-4 transition-colors outline-none hover:decoration-ink focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface whitespace-nowrap"
                    >
                      {explorerLinkLabel(item)}
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

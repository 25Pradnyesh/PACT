"use client";

import { useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Copy,
  ExternalLink,
  FileCode2,
  Globe,
  Hash,
  MessageSquareText,
} from "lucide-react";
import type { EvidenceItem, EvidenceKind } from "@pact/core";
import { OriginBadge } from "@/components/origin-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface EvidenceListProps {
  items: EvidenceItem[];
}

const KIND_META: Record<
  EvidenceKind,
  { label: string; icon: typeof FileCode2 }
> = {
  contract: { label: "Contract", icon: FileCode2 },
  tx: { label: "Transaction", icon: Hash },
  hcs: { label: "HCS Topic", icon: MessageSquareText },
  ens: { label: "ENS Record", icon: Globe },
  swap: { label: "SaucerSwap", icon: ArrowLeftRight },
};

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
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div>
          <CardTitle>On-Chain &amp; ENS Sponsor Evidence</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Every contract address, Hedera tx, HCS topic sequence, SaucerSwap tx, and Sepolia ENS record
          </p>
        </div>
        <Badge variant="outline" className="font-mono">
          {items.length} records
        </Badge>
      </CardHeader>

      <CardContent>
        <ul className="divide-y divide-border/60">
          {items.map((item, idx) => {
            const key = `${item.kind}-${idx}-${item.value}`;
            const meta = KIND_META[item.kind];
            const Icon = meta.icon;
            const isCopied = copiedKey === key;

            return (
              <li
                key={key}
                className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="gap-1">
                      <Icon className="size-3" aria-hidden="true" />
                      <span>{meta.label}</span>
                    </Badge>
                    <span className="text-sm font-medium text-foreground">
                      {item.label}
                    </span>
                    <OriginBadge origin={item.origin} />
                  </div>
                  <p className="break-all font-mono text-xs text-muted-foreground">
                    {item.value}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleCopy(key, item.value)}
                    aria-label={`Copy ${item.label}`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="size-3.5 text-emerald-400" aria-hidden="true" />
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
                      className="inline-flex h-7 items-center gap-1 rounded-[min(var(--radius-md),12px)] border border-border bg-background px-2.5 text-[0.8rem] font-medium text-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span>Open</span>
                      <ExternalLink className="size-3.5" aria-hidden="true" />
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

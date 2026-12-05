"use client";

import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import type { CoalitionState } from "@pact/core";
import { Pill, Row } from "@/components/pact/ui";
import { readEscrow, type EscrowSnapshot } from "@/lib/escrow";
import { formatHbar } from "@/lib/format";
import { STATE_LABEL } from "@/lib/pact-data";
import { PUBLIC_ENV } from "@/lib/public-env";

type Status = { kind: "loading" } | { kind: "ok"; snap: EscrowSnapshot } | { kind: "error"; message: string };

/** Reads the coalition straight from PactEscrow, so the page does not rely on the HCS log alone. */
export function EscrowCheck({ escrow: own, coalitionId, hcsState }: { escrow?: string; coalitionId: string; hcsState: CoalitionState }) {
  const escrow = (own ?? PUBLIC_ENV.escrowAddress) as `0x${string}` | undefined;
  const [status, setStatus] = useState<Status>({ kind: "loading" });

  useEffect(() => {
    if (!escrow) return;
    let alive = true;
    readEscrow(escrow, coalitionId as `0x${string}`)
      .then((snap) => alive && setStatus({ kind: "ok", snap }))
      .catch((e: Error) => alive && setStatus({ kind: "error", message: e.message.split("\n")[0] ?? "read failed" }));
    return () => {
      alive = false;
    };
  }, [escrow, coalitionId]);

  if (!escrow) return null;
  const link = (
    <a href={`https://hashscan.io/testnet/contract/${escrow}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-ink underline-offset-4 hover:underline">
      PactEscrow on HashScan <ExternalLink className="size-3.5" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );

  return (
    <div className="mt-4 border-t border-engrave pt-3" aria-live="polite">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h3 className="text-[14px] font-semibold text-ink">On-chain escrow</h3>
        {status.kind === "loading" ? (
          <Pill tone="grey">Reading contract…</Pill>
        ) : status.kind === "error" ? (
          <Pill tone="amber">Contract unreachable</Pill>
        ) : status.snap.state === hcsState ? (
          <Pill tone="green">Matches the HCS log</Pill>
        ) : (
          <Pill tone="amber">Differs from the HCS log</Pill>
        )}
      </div>
      {status.kind === "ok" ? (
        <dl>
          <Row label="Contract state" value={STATE_LABEL[status.snap.state]?.label ?? `Unknown (${status.snap.state})`} />
          <Row label="Buyer deposits" value={`${status.snap.depositCount} of 3`} />
          <Row label="Collateral posted" value={formatHbar(status.snap.collateralTinybar)} />
          <Row label="Delivery hash committed" value={status.snap.deliveryCommitted ? "Yes" : "No"} />
          <Row label="Receipts confirmed" value={`${status.snap.receiptCount} of 3`} />
        </dl>
      ) : status.kind === "error" ? (
        <p className="text-[13px] text-ink-muted">Could not read the contract ({status.message}). The figures above come from the HCS log.</p>
      ) : null}
      <div className="mt-2">{link}</div>
    </div>
  );
}

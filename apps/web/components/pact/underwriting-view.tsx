"use client";

import { DataSourceBanner, PactGate } from "@/components/data-source-banner";
import { DecisionPanel } from "@/components/pact/decision-panel";
import { PageHeader } from "@/components/pact/page-header";
import { ActionLink, GhostLink, Panel, PanelTitle, Pill, Row, TextLink } from "@/components/pact/ui";
import { formatHbar, formatUsdc, truncateHex } from "@/lib/format";
import { shortId } from "@/lib/pact-data";
import type { PactRecord as PactData } from "@/lib/use-pact-data";

const deadlineFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

const UW_HEADER = (
  <PageHeader
    title="Underwriting & execution"
    description="The underwriter bonds the purchase, the treasury swaps HBAR for USDC behind five guardrails, and every step lands on Hedera."
    art="execution"
  />
);

export function UnderwritingView() {
  return <PactGate header={UW_HEADER}>{(data) => <UnderwritingBody data={data} />}</PactGate>;
}

function UnderwritingBody({ data }: { data: PactData }) {
  const { status, live, coalition, quotes, evidence, treasury, reserveFloorTinybar } = data;
  const { economics, deliveryDeadline } = coalition;
  const groupQuote = quotes.find((quote) => quote.kind === "coalition");
  const swap = evidence.find((item) => item.kind === "swap");
  const deadline = deliveryDeadline === 0 ? null : new Date(deliveryDeadline);
  const origin = live ? "real" : "simulated";

  return (
    <>
      {UW_HEADER}
      <div className="mb-5">
        <DataSourceBanner status={status} />
      </div>

      <div className="grid items-start gap-5 tabular-nums lg:grid-cols-[1.15fr_1fr]">
        <Panel data-origin={origin}>
          <PanelTitle>Execution plan</PanelTitle>
          <dl>
            <Row label="Coalition" value={shortId(coalition.id)} />
            <Row label="Service" value={coalition.skuId} />
            <Row
              label="Group quote"
              value={groupQuote ? (
                <span data-origin={groupQuote.origin}>
                  {formatUsdc(groupQuote.priceUsdc)}
                  {groupQuote.origin === "simulated" && <span className="block text-xs text-ink-muted">Simulated</span>}
                </span>
              ) : "—"}
            />
            <Row label="Individual baseline total" value={economics ? formatUsdc(economics.baselineTotalUsdc) : "—"} />
            <Row label="Underwriter fee" value={formatHbar(coalition.underwriterFeeTinybar)} />
            <Row label="Bond (collateral)" value={formatHbar(coalition.collateralTinybar)} />
            <Row label="Total cost" value={economics ? formatUsdc(economics.coalitionCostUsdc) : "—"} strong />
            <Row
              label="Delivery deadline"
              value={deadline ? <time dateTime={deadline.toISOString()}>{deadlineFormat.format(deadline)} UTC</time> : "Not set"}
            />
          </dl>
          <div className="mt-4 flex flex-wrap gap-4">
            <ActionLink href="/activity">See the audit trail</ActionLink>
            <GhostLink href="/coalition">Back to coalition</GhostLink>
          </div>
        </Panel>

        <div className="grid min-w-0 gap-5">
          <Panel data-origin="real">
            <DecisionPanel projection={data.projection} />
          </Panel>

          <Panel data-origin={live ? (swap?.origin ?? origin) : "simulated"}>
            <PanelTitle>
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-black font-sans text-sm font-semibold text-white">
                  H
                </span>
                Hedera testnet transaction
              </span>
            </PanelTitle>
            <dl>
              <Row label="State" value={swap ? <Pill tone="green">Confirmed</Pill> : <Pill tone="amber">Pending</Pill>} />
              <Row
                label="Transaction ID"
                value={swap ? (
                  <span title={swap.value}>
                    {swap.href ? <TextLink href={swap.href}>{truncateHex(swap.value)}</TextLink> : truncateHex(swap.value)}
                  </span>
                ) : "—"}
              />
              <Row label="Network" value="Hedera Testnet" />
            </dl>
          </Panel>

          <Panel data-origin={origin}>
            <PanelTitle>Treasury balances now</PanelTitle>
            <p className="mb-2 text-xs text-ink-muted">
              {treasury.state === "ok" ? `Current account balance, read at ${new Date(treasury.readAt).toLocaleTimeString()}. Not the balance this run's decision saw.` : treasury.state === "loading" ? "Reading the account from the Mirror Node…" : `Balance unknown (${treasury.detail}).`}
            </p>
            <dl>
              <Row label="HBAR" value={treasury.state === "ok" ? formatHbar(treasury.hbarTinybar) : "Unknown"} />
              <Row label="USDC" value={treasury.state === "ok" ? formatUsdc(treasury.usdcMicro) : "Unknown"} />
              <Row label="Reserve floor (policy)" value={formatHbar(reserveFloorTinybar)} />
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}

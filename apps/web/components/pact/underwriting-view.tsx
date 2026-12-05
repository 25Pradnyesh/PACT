"use client";

import type { SwapFailure } from "@pact/core";
import { DataSourceBanner } from "@/components/data-source-banner";
import { PageHeader } from "@/components/pact/page-header";
import { ActionLink, GhostLink, Panel, PanelTitle, Pill, Row, TextLink } from "@/components/pact/ui";
import { formatHbar, formatUsdc, truncateHex } from "@/lib/format";
import { shortId } from "@/lib/pact-data";
import { usePactData, type PactData } from "@/lib/use-pact-data";

const GUARDRAIL_LABELS: Record<SwapFailure, string> = {
  slippage: "Price impact",
  quoteAge: "Quote age",
  minSavings: "Savings kept",
  reserve: "Gas reserve",
  amountLimit: "Swap size",
  fundedCap: "Fits pooled funds",
};

const deadlineFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

function SwapDecision({ decision, live }: Pick<PactData, "decision" | "live">) {
  let summary = "The treasury has not decided on a swap yet.";
  if (decision) {
    const { quote, guardrails } = decision;
    summary = guardrails.ok
      ? `Swap approved: ${formatHbar(quote.amountInTinybar)} for ${formatUsdc(quote.amountOutUsdc)} at ${quote.expectedSlippageBps} bps price impact. All five guardrails passed.`
      : `Swap rejected: failed ${guardrails.failures.map((name) => GUARDRAIL_LABELS[name].toLowerCase()).join(", ")}.`;
  }

  return (
    <Panel data-origin={live ? "real" : "simulated"}>
      <PanelTitle>Decision</PanelTitle>
      <p className="text-sm text-ink">{summary}</p>
      {decision && (
        <ul className="mt-3 divide-y divide-engrave/70 border-t border-engrave/70">
          {decision.guardrails.checks.map((check) => (
            <li key={check.name} className="flex items-start justify-between gap-4 py-2 last:pb-0">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{GUARDRAIL_LABELS[check.name]}</p>
                <p className="text-xs wrap-anywhere text-ink-muted">{check.detail}</p>
              </div>
              <Pill tone={check.ok ? "green" : "red"}>{check.ok ? "Pass" : "Fail"}</Pill>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function UnderwritingView() {
  const { status, live, coalition, quotes, decision, evidence, treasury } = usePactData();
  const { economics, deliveryDeadline } = coalition;
  const groupQuote = quotes.find((quote) => quote.kind === "coalition");
  const swap = evidence.find((item) => item.kind === "swap");
  const deadline = deliveryDeadline === 0 ? null : new Date(deliveryDeadline);
  const origin = live ? "real" : "simulated";

  return (
    <>
      <PageHeader
        title="Underwriting & execution"
        description="The underwriter bonds the purchase, the treasury swaps HBAR for USDC behind five guardrails, and every step lands on Hedera."
        art="execution"
      />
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
          <SwapDecision decision={decision} live={live} />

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
            <PanelTitle>Treasury balances</PanelTitle>
            <dl>
              <Row label="HBAR" value={formatHbar(treasury.hbarTinybar)} />
              <Row label="USDC" value={formatUsdc(treasury.usdcMicro)} />
              <Row label="Reserve floor" value={formatHbar(treasury.reserveFloorTinybar)} />
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}

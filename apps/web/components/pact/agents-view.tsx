"use client";

import type { AgentIdentity, Role } from "@pact/core";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { DataSourceBanner, PactGate } from "@/components/data-source-banner";
import { PageHeader } from "@/components/pact/page-header";
import { AgentAvatar, Panel, Pill, Row, Tabs, TextLink, type PillTone } from "@/components/pact/ui";
import { formatHbar, formatUsdc, truncateHex } from "@/lib/format";
import { useEnsStatus, type EnsState } from "@/lib/use-ens-status";
import type { PactRecord as PactData } from "@/lib/use-pact-data";

const ROLE_TABS = [
  { key: "buyer", label: "Buyers" },
  { key: "underwriter", label: "Underwriters" },
  { key: "supplier", label: "Suppliers" },
  { key: "treasury", label: "Treasury" },
] as const;

const ROLE_PILLS: Record<Role, { label: string; tone: PillTone }> = {
  buyer: { label: "Buyer", tone: "green" },
  underwriter: { label: "Underwriter", tone: "orange" },
  supplier: { label: "Supplier", tone: "grey" },
  treasury: { label: "Treasury", tone: "amber" },
  orchestrator: { label: "Orchestrator", tone: "grey" },
};

function AgentCard({ agent: local, data, ens }: { agent: AgentIdentity; data: PactData; ens?: EnsState }) {
  // A name that resolves on Sepolia wins over the local config fallback.
  const agent = ens?.status === "resolved" ? ens.agent : local;
  const buyerIndex = data.agents.filter((a) => a.role === "buyer").findIndex((a) => a.ensName === agent.ensName);
  const { ensName, role, hederaAccountId, evmAddress, endpoint, resolvedFromEns } = agent;
  const { coalition, quotes, live } = data;
  const rolePill = ROLE_PILLS[role];
  const baselines = role === "buyer" ? quotes.filter((q) => q.kind === "baseline" && q.forBuyer === ensName) : [];
  const budget = baselines.reduce((sum, quote) => sum + quote.priceUsdc, 0n);
  const budgetSimulated = baselines.some((quote) => quote.origin === "simulated");
  const joined = role === "buyer" && coalition.members.some((member) => member.ensName === ensName);

  return (
    <Panel className="flex flex-col" data-origin={resolvedFromEns ? "real" : "simulated"}>
      <div className="flex items-start justify-between gap-3">
        <AgentAvatar role={role} index={Math.max(buyerIndex, 0)} />
        <Pill tone={rolePill.tone}>{rolePill.label}</Pill>
      </div>
      <h2 className="mt-3 font-heading text-[17px] wrap-anywhere text-ink">{ensName}</h2>
      <dl className="mt-2 [&>div]:gap-2 [&>div]:text-xs [&_dd]:min-w-0 [&_dd]:wrap-anywhere">
        <Row label="Hedera account" value={hederaAccountId} />
        <Row label="EVM" value={evmAddress ? <span title={evmAddress}>{truncateHex(evmAddress)}</span> : "Not set"} />
        <Row label="Endpoint" value={endpoint ?? "Not set"} />
        <Row
          label="Resolution"
          value={
            !ens || ens.status === "checking" ? (
              <Pill tone="grey">Checking ENS…</Pill>
            ) : (
              <Pill tone={resolvedFromEns ? "green" : "amber"}>{resolvedFromEns ? "Resolved via ENS" : "Not on ENS, from local config"}</Pill>
            )
          }
        />
        {role === "buyer" && (
          <>
            <Row
              label="Budget"
              value={
                <span data-origin={live && !budgetSimulated ? "real" : "simulated"}>
                  {formatUsdc(budget)}
                  {budgetSimulated && <span className="block text-ink-muted">Simulated</span>}
                </span>
              }
            />
            <Row
              label="Coalition"
              value={
                <span data-origin={live ? "real" : "simulated"}>
                  {joined ? <Pill tone="green">Joined coalition</Pill> : "—"}
                </span>
              }
            />
          </>
        )}
        {role === "underwriter" && (
          <>
            <Row
              label="Collateral"
              value={<span data-origin={live ? "real" : "simulated"}>{formatHbar(coalition.collateralTinybar)}</span>}
            />
            <Row
              label="Fee"
              value={<span data-origin={live ? "real" : "simulated"}>{formatHbar(coalition.underwriterFeeTinybar)}</span>}
            />
          </>
        )}
      </dl>
      <footer className="mt-auto pt-3">
        <TextLink href={`https://sepolia.app.ens.domains/${encodeURIComponent(ensName)}`}>View on ENS</TextLink>
      </footer>
    </Panel>
  );
}

function AgentDirectory({ data }: { data: PactData }) {
  const role = useSearchParams().get("role");
  const current = ROLE_TABS.find((tab) => tab.key === role)?.key ?? "all";
  const { agents } = data;
  const ens = useEnsStatus(agents.map((a) => ({ name: a.ensName, role: a.role })));
  const visibleAgents = current === "all" ? agents : agents.filter((agent) => agent.role === current);
  const tabs = [
    { key: "all", label: `All agents (${agents.length})`, href: "/agents" },
    ...ROLE_TABS.map(({ key, label }) => ({
      key,
      label: `${label} (${agents.filter((agent) => agent.role === key).length})`,
      href: `/agents?role=${key}`,
    })),
  ];

  return (
    <div className="tabular-nums">
      <Tabs items={tabs} current={current} />
      {visibleAgents.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {visibleAgents.map((agent) => <AgentCard key={agent.ensName} agent={agent} data={data} ens={ens[agent.ensName]} />)}
        </div>
      ) : (
        <Panel className="text-sm text-ink-muted">No agents with this role in the current run.</Panel>
      )}
    </div>
  );
}

const AGENTS_HEADER = (
  <PageHeader
    title="Agents"
    description="Buyers, the supplier, the underwriter and the treasury, identified by ENS. An ENS name identifies an agent; it is not a rating of it."
    art="agents"
  />
);

export function AgentsView() {
  return <PactGate header={AGENTS_HEADER}>{(data) => <AgentsBody data={data} />}</PactGate>;
}

function AgentsBody({ data }: { data: PactData }) {
  return (
    <>
      {AGENTS_HEADER}
      <div className="mb-5">
        <DataSourceBanner status={data.status} />
      </div>
      <Suspense fallback={null}>
        <AgentDirectory data={data} />
      </Suspense>
    </>
  );
}

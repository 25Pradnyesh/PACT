"use client";

import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import type { Role } from "@pact/core";
import { DataSourceBanner } from "@/components/data-source-banner";
import { PageHeader } from "@/components/pact/page-header";
import { AgentAvatar, Panel, PanelTitle, Pill, Row } from "@/components/pact/ui";
import { resolveAgent } from "@/lib/ens";
import { formatUsdc } from "@/lib/format";
import { hashscanTopicUrl } from "@/lib/hcs";
import { shortId, STATE_LABEL } from "@/lib/pact-data";
import { PUBLIC_AGENTS, PUBLIC_ENV } from "@/lib/public-env";
import { usePactData } from "@/lib/use-pact-data";

const REPO = "https://github.com/25Pradnyesh/PACT";
const PARENT = process.env.NEXT_PUBLIC_ENS_PARENT_NAME || "pactdemo.eth";

const ROLES: { sub: string; role: Role }[] = [
  { sub: "buyer-a", role: "buyer" },
  { sub: "buyer-b", role: "buyer" },
  { sub: "buyer-c", role: "buyer" },
  { sub: "supplier", role: "supplier" },
  { sub: "underwriter", role: "underwriter" },
  { sub: "treasury", role: "treasury" },
];

// Mirrors TREASURY_POLICY in agents/src/treasury.ts, the limits the treasury agent enforces.
const GUARDRAILS = [
  ["Price impact of the swap", "1% at most"],
  ["Age of the price quote", "30 seconds at most"],
  ["Savings left after the swap", "2 USDC at least"],
  ["HBAR kept back for gas", "5 HBAR at least"],
  ["Size of any one swap", "50 HBAR at most"],
] as const;

type EnsState = { status: "checking" } | { status: "resolved"; hedera: string } | { status: "missing"; reason: string };

function useEnsStatus() {
  const [state, setState] = useState<Record<string, EnsState>>({});
  useEffect(() => {
    let alive = true;
    for (const { sub, role } of ROLES) {
      const name = `${sub}.${PARENT}`;
      resolveAgent(name, role)
        .then((a) => alive && setState((s) => ({ ...s, [sub]: { status: "resolved", hedera: a.hederaAccountId } })))
        .catch((e: Error) => alive && setState((s) => ({ ...s, [sub]: { status: "missing", reason: e.message.replace(`${name}: `, "") } })));
    }
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

function Step({ n, title, status, children }: { n: number; title: string; status: React.ReactNode; children: React.ReactNode }) {
  return (
    <Panel>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="flex size-7 items-center justify-center rounded-full border border-ink/60 text-[13px] font-semibold tabular-nums" aria-hidden="true">
          {n}
        </span>
        <h2 className="font-heading text-[20px] text-ink">{title}</h2>
        <span className="ml-auto">{status}</span>
      </div>
      {children}
    </Panel>
  );
}

const Code = ({ children }: { children: string }) => <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[12px] text-ink">{children}</code>;

export function OnboardingView() {
  const data = usePactData();
  const ens = useEnsStatus();
  const resolved = ROLES.filter(({ sub }) => ens[sub]?.status === "resolved").length;
  const checking = ROLES.some(({ sub }) => !ens[sub] || ens[sub].status === "checking");
  const intents = data.live ? data.feed.filter((f) => f.message.type === "INTENT") : [];
  const networkReady = Boolean(PUBLIC_ENV.topicId && PUBLIC_ENV.escrowAddress);

  return (
    <>
      <PageHeader
        title="Get started"
        description="Register agents, set their budgets and limits, then let them form coalitions on their own. Each step shows its real status."
        art="market"
      />
      <div className="mb-5">
        <DataSourceBanner status={data.status} />
      </div>

      <div className="grid gap-5">
        <Step n={1} title="Network and evidence log" status={<Pill tone={networkReady ? "green" : "amber"}>{networkReady ? "Ready" : "Not configured"}</Pill>}>
          <dl>
            <Row label="Network" value="Hedera testnet" />
            <Row
              label="HCS evidence topic"
              value={
                PUBLIC_ENV.topicId ? (
                  <a href={hashscanTopicUrl(PUBLIC_ENV.topicId)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
                    {PUBLIC_ENV.topicId} <ExternalLink className="size-3.5" aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                ) : (
                  "Not set"
                )
              }
            />
            <Row
              label="PactEscrow contract"
              value={
                PUBLIC_ENV.escrowAddress ? (
                  <a href={`https://hashscan.io/testnet/contract/${PUBLIC_ENV.escrowAddress}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-[13px] underline-offset-4 hover:underline">
                    {PUBLIC_ENV.escrowAddress.slice(0, 10)}…{PUBLIC_ENV.escrowAddress.slice(-6)} <ExternalLink className="size-3.5" aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                ) : (
                  "Not deployed"
                )
              }
            />
          </dl>
          <p className="mt-3 text-[13px] text-ink-muted">
            The operator creates the agent accounts and the topic with <Code>pnpm gate hedera</Code>, then deploys the escrow. Keys stay in the operator&rsquo;s <Code>.env</Code> and never reach this page.
          </p>
        </Step>

        <Step
          n={2}
          title="Register agent identities on ENS"
          status={checking ? <Pill tone="grey">Checking Sepolia…</Pill> : <Pill tone={resolved === ROLES.length ? "green" : "amber"}>{resolved} of {ROLES.length} resolved</Pill>}
        >
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {ROLES.map(({ sub, role }, i) => {
              const s = ens[sub];
              const local = PUBLIC_AGENTS[sub]?.id;
              return (
                <li key={sub} className="flex items-start gap-3 rounded-lg border border-engrave bg-paper/60 p-3">
                  <AgentAvatar role={role} index={i} />
                  <div className="min-w-0 text-[13px]">
                    <p className="font-semibold break-all text-ink">
                      {sub}.{PARENT}
                    </p>
                    <p className="text-ink-muted">
                      {role}, Hedera {local ?? "not created"}
                    </p>
                    <div className="mt-1">
                      {!s || s.status === "checking" ? (
                        <Pill tone="grey">Checking</Pill>
                      ) : s.status === "resolved" ? (
                        <Pill tone="green">Resolved via ENS</Pill>
                      ) : (
                        <Pill tone="amber" className="whitespace-normal">
                          Not registered: {s.reason}
                        </Pill>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-[13px] text-ink-muted">
            Until a name resolves, agents fall back to their local config and the UI marks them &ldquo;From local config&rdquo;. An ENS name identifies an agent; it does not prove the agent is honest. Records to set:{" "}
            <a href={`${REPO}/blob/main/docs/ENS-SETUP.md`} target="_blank" rel="noreferrer" className="font-medium text-brand-ink underline-offset-4 hover:underline">
              ENS setup sheet
            </a>
            .
          </p>
        </Step>

        <Step n={3} title="Budgets and spending limits" status={<Pill tone={intents.length ? "green" : "grey"}>{intents.length ? "Read from HCS" : "No intents yet"}</Pill>}>
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <PanelTitle>Buyer budgets (latest intents)</PanelTitle>
              {intents.length === 0 ? (
                <p className="text-[14px] text-ink-muted">No buyer has published an intent on the topic yet.</p>
              ) : (
                <dl>
                  {intents.map(({ sequenceNumber, message }) =>
                    message.type === "INTENT" ? (
                      <Row key={sequenceNumber} label={message.actor} value={`${formatUsdc(message.data.maxBudgetUsdc)} max, ${message.data.lots} ${message.data.lots === 1 ? "lot" : "lots"}`} />
                    ) : null,
                  )}
                </dl>
              )}
            </div>
            <div>
              <PanelTitle>Treasury guardrails</PanelTitle>
              <dl>
                {GUARDRAILS.map(([rule, limit]) => (
                  <Row key={rule} label={rule} value={limit} />
                ))}
              </dl>
              <p className="mt-2 text-[12px] text-ink-muted">
                Configured in <Code>agents/src/treasury.ts</Code>. An AI advisor proposes each buy, but these limits keep a hard veto.
              </p>
            </div>
          </div>
        </Step>

        <Step n={4} title="Publish intents and run a coalition" status={<Pill tone="amber">Operator CLI only</Pill>}>
          <p className="text-[14px] text-ink">
            Agents sign with their own keys, so this page cannot start a run: browser wallet signing is not part of this build. The operator starts one from the repo:
          </p>
          <ul className="mt-3 grid gap-2 text-[13px] text-ink-muted">
            <li>
              <Code>pnpm scenario success</Code> buyers pool funds, the treasury swaps, the supplier delivers and everyone settles.
            </li>
            <li>
              <Code>pnpm scenario breach</Code> the supplier misses the deadline and the underwriter&rsquo;s collateral goes to the buyers.
            </li>
            <li>
              <Code>pnpm scenario expiry</Code> one buyer never pays in, so every deposit is refunded.
            </li>
          </ul>
          <div className="mt-4">
            <PanelTitle>Coalitions on record</PanelTitle>
            {data.live && data.coalitions.length ? (
              <ul className="flex flex-wrap gap-2">
                {data.coalitions.map((c) => (
                  <li key={c.id}>
                    <a href={`/coalition?id=${c.id}`} className="inline-flex items-center gap-2 rounded-lg border border-engrave bg-surface px-3 py-2 text-[13px] outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ink">
                      <span className="font-semibold">{shortId(c.id)}</span>
                      <Pill tone={STATE_LABEL[c.state].tone}>{STATE_LABEL[c.state].label}</Pill>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[14px] text-ink-muted">No coalitions on the topic yet.</p>
            )}
          </div>
        </Step>
      </div>
    </>
  );
}

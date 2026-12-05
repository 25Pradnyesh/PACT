import { Check, Clock } from "lucide-react";
import type { AgentIdentity, CoalitionMember, Role } from "@pact/core";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatHbar, truncateHex } from "@/lib/format";

export interface AgentCardsProps {
  agents: AgentIdentity[];
  members: CoalitionMember[];
}

function roleLabel(role: Role): string {
  switch (role) {
    case "buyer":
      return "Buyer";
    case "underwriter":
      return "Underwriter";
    case "treasury":
      return "Treasury";
    case "supplier":
      return "Supplier";
    case "orchestrator":
      return "Orchestrator";
  }
}

export function AgentCards({ agents, members }: AgentCardsProps) {
  const memberByEns = new Map(members.map((m) => [m.ensName, m]));

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-baseline justify-between gap-2">
          <CardTitle>Coalition directory</CardTitle>
          <span className="text-[14px] text-ink-muted tabular-nums">
            {agents.length} agents
          </span>
        </div>
        <p className="text-[14px] text-ink-muted">
          Identities resolved from Sepolia ENS text records.
        </p>
      </CardHeader>

      <CardContent>
        <ul className="divide-y divide-engrave/50">
          {agents.map((agent) => {
            const member = memberByEns.get(agent.ensName);

            return (
              <li key={agent.ensName} className="space-y-1.5 py-3.5 first:pt-1 last:pb-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-serif text-[16px] font-medium text-ink">
                    {agent.ensName}
                  </span>
                  <span className="shrink-0 text-[14px] text-ink-muted">
                    {roleLabel(agent.role)}
                  </span>
                </div>

                {agent.description && (
                  <p className="text-[14px] text-ink-muted">{agent.description}</p>
                )}

                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 pt-1 text-[14px]">
                  <dt className="text-ink-muted">Hedera account</dt>
                  <dd className="text-right text-ink tabular-nums">
                    {agent.hederaAccountId}
                  </dd>

                  {agent.evmAddress && (
                    <>
                      <dt className="text-ink-muted">EVM address</dt>
                      <dd
                        className="text-right font-mono text-ink"
                        title={agent.evmAddress}
                      >
                        {truncateHex(agent.evmAddress)}
                      </dd>
                    </>
                  )}

                  {member && (
                    <>
                      <dt className="text-ink-muted">Escrow share</dt>
                      <dd className="text-right font-medium text-ink tabular-nums">
                        {formatHbar(member.shareTinybar, 2)}
                      </dd>
                    </>
                  )}

                  <dt className="text-ink-muted">Directory</dt>
                  <dd className="text-right text-ink">
                    {agent.resolvedFromEns ? "Resolved via ENS" : "Local config"}
                  </dd>
                </dl>

                {member && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[14px]">
                    <span className="inline-flex items-center gap-1 text-ink">
                      {member.deposited ? (
                        <Check className="size-3.5 text-note" aria-hidden="true" />
                      ) : (
                        <Clock className="size-3.5 text-ink-muted" aria-hidden="true" />
                      )}
                      <span>{member.deposited ? "Deposited" : "Pending deposit"}</span>
                    </span>

                    <span className="inline-flex items-center gap-1 text-ink-muted">
                      {member.receiptConfirmed ? (
                        <Check className="size-3.5 text-note" aria-hidden="true" />
                      ) : (
                        <Clock className="size-3.5 text-ink-muted" aria-hidden="true" />
                      )}
                      <span>
                        {member.receiptConfirmed ? "Receipt confirmed" : "No receipt"}
                      </span>
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

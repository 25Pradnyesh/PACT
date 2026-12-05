import {
  CheckCircle2,
  Clock,
  Globe,
  Landmark,
  Package,
  Shield,
  User,
} from "lucide-react";
import type { AgentIdentity, CoalitionMember, Role } from "@pact/core";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatHbar, truncateHex } from "@/lib/format";

export interface AgentCardsProps {
  agents: AgentIdentity[];
  members: CoalitionMember[];
}

function roleIcon(role: Role) {
  switch (role) {
    case "buyer":
      return User;
    case "underwriter":
      return Shield;
    case "treasury":
      return Landmark;
    case "supplier":
      return Package;
    case "orchestrator":
      return Globe;
  }
}

export function AgentCards({ agents, members }: AgentCardsProps) {
  const memberByEns = new Map(members.map((m) => [m.ensName, m]));

  return (
    <section aria-labelledby="agents-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="agents-heading" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Coalition Agents ({agents.length})
        </h2>
        <span className="text-xs text-muted-foreground">
          Discovered via Sepolia ENS text records
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {agents.map((agent) => {
          const Icon = roleIcon(agent.role);
          const member = memberByEns.get(agent.ensName);

          return (
            <Card key={agent.ensName} className="flex flex-col justify-between">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary text-foreground">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <CardTitle className="truncate font-mono text-sm">
                        {agent.ensName}
                      </CardTitle>
                      <p className="mt-1 text-xs capitalize text-muted-foreground">
                        {agent.role}
                      </p>
                    </div>
                  </div>
                  {agent.resolvedFromEns ? (
                    <Badge variant="info">
                      <Globe className="size-3" aria-hidden="true" />
                      <span>Resolved via ENS</span>
                    </Badge>
                  ) : (
                    <Badge variant="secondary">
                      <span>Local config</span>
                    </Badge>
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-2.5 text-xs">
                {agent.description && (
                  <p className="text-muted-foreground">{agent.description}</p>
                )}

                <dl className="grid grid-cols-2 gap-x-2 gap-y-1 rounded-lg border border-border/60 bg-background/50 p-2.5 font-mono text-[11px]">
                  <dt className="text-muted-foreground">Hedera ID</dt>
                  <dd className="text-right text-foreground">{agent.hederaAccountId}</dd>
                  {agent.evmAddress && (
                    <>
                      <dt className="text-muted-foreground">EVM</dt>
                      <dd className="text-right text-foreground">
                        {truncateHex(agent.evmAddress)}
                      </dd>
                    </>
                  )}
                  {member && (
                    <>
                      <dt className="text-muted-foreground">Share</dt>
                      <dd className="text-right text-foreground tabular-nums">
                        {formatHbar(member.shareTinybar, 2)}
                      </dd>
                    </>
                  )}
                </dl>

                {member && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <Badge variant={member.deposited ? "success" : "warning"}>
                      {member.deposited ? (
                        <CheckCircle2 className="size-3" aria-hidden="true" />
                      ) : (
                        <Clock className="size-3" aria-hidden="true" />
                      )}
                      <span>{member.deposited ? "Deposited" : "Pending deposit"}</span>
                    </Badge>
                    <Badge variant={member.receiptConfirmed ? "success" : "secondary"}>
                      {member.receiptConfirmed ? (
                        <CheckCircle2 className="size-3" aria-hidden="true" />
                      ) : (
                        <Clock className="size-3" aria-hidden="true" />
                      )}
                      <span>
                        {member.receiptConfirmed ? "Receipt confirmed" : "No receipt"}
                      </span>
                    </Badge>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}

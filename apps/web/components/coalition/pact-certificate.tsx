import { CoalitionState, type AgentIdentity, type Coalition } from "@pact/core";
import { Badge } from "@/components/ui/badge";
import { formatHbar, formatUsdc, truncateHex } from "@/lib/format";

export interface PactCertificateProps {
  coalition: Coalition;
  agents: AgentIdentity[];
}

type BadgeVariant = "success" | "danger" | "secondary" | "info";

const STATUS: Record<CoalitionState, { label: string; variant: BadgeVariant }> = {
  [CoalitionState.None]: { label: "Draft", variant: "secondary" },
  [CoalitionState.Proposed]: { label: "Collecting deposits", variant: "info" },
  [CoalitionState.Ready]: { label: "Funded", variant: "info" },
  [CoalitionState.Executing]: { label: "Buying", variant: "info" },
  [CoalitionState.Delivered]: { label: "Delivered", variant: "info" },
  [CoalitionState.Settled]: { label: "Settled", variant: "success" },
  [CoalitionState.Breached]: { label: "Breached", variant: "danger" },
  [CoalitionState.Expired]: { label: "Expired", variant: "secondary" },
};

/** Coalition summary: what was bought, what happened to the money, who signed. */
export function PactCertificate({ coalition, agents }: PactCertificateProps) {
  const agentByEns = new Map(agents.map((a) => [a.ensName, a]));
  const economics = coalition.economics;
  const status = STATUS[coalition.state];

  // The headline states what actually happened: savings are only "saved" once settled.
  const headline = (() => {
    switch (coalition.state) {
      case CoalitionState.Settled:
        return { text: economics ? `Saved ${formatUsdc(economics.netSavingsUsdc)}` : "Settled", tone: "text-note" };
      case CoalitionState.Breached:
        return { text: `Buyers compensated ${formatHbar(coalition.collateralTinybar, 2)}`, tone: "text-seal" };
      case CoalitionState.Expired:
        return { text: "Refunded in full", tone: "text-ink-muted" };
      default:
        return { text: economics ? `Projected saving ${formatUsdc(economics.netSavingsUsdc)}` : "Savings pending", tone: "text-ink" };
    }
  })();

  const comparison = economics
    ? `${formatUsdc(economics.baselineTotalUsdc)} bought alone, ${formatUsdc(economics.coalitionCostUsdc)} together`
    : "Waiting for supplier quotes";

  return (
    <section
      aria-labelledby="pact-certificate-title"
      className="rounded-xl border border-engrave/70 bg-surface"
    >
      <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h2 id="pact-certificate-title" className="text-[20px] font-semibold leading-tight text-ink">
            Coalition for market-data credits
          </h2>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-ink-muted">
            <span>
              SKU <span className="text-ink">{coalition.skuId}</span>
            </span>
            <span title={coalition.id}>
              ID <span className="font-mono text-ink">{truncateHex(coalition.id, 8, 6)}</span>
            </span>
          </p>
        </div>
        <Badge variant={status.variant} className="self-start">
          <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
          {status.label}
        </Badge>
      </div>

      <div className="border-y border-engrave/50 px-6 py-5">
        <p className={`text-[30px] font-semibold leading-tight tracking-tight tabular-nums sm:text-[36px] ${headline.tone}`}>
          {headline.text}
        </p>
        <p className="mt-1 text-[14px] text-ink-muted tabular-nums">{comparison}</p>
      </div>

      <div className="grid gap-6 p-6 md:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <h3 className="text-[14px] font-medium text-ink-muted">Buyers</h3>
          <ul className="mt-2 grid gap-3 sm:grid-cols-3">
            {coalition.members.map((member) => {
              const identity = agentByEns.get(member.ensName);
              return (
                <li key={member.ensName} className="min-w-0">
                  <p className="truncate text-[14px] font-medium text-ink">{member.ensName}</p>
                  <p className="text-[14px] text-ink-muted tabular-nums">
                    {identity?.hederaAccountId ?? truncateHex(member.evmAddress)}
                    <span className="mx-1.5 text-engrave" aria-hidden="true">/</span>
                    {identity?.resolvedFromEns ? "ENS" : "Local config"}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="min-w-0 md:border-l md:border-engrave/50 md:pl-6">
          <h3 className="text-[14px] font-medium text-ink-muted">Underwriter</h3>
          <p className="mt-2 truncate text-[14px] font-medium text-ink">{coalition.underwriter.ensName}</p>
          <p className="text-[14px] text-ink-muted tabular-nums">
            {formatHbar(coalition.collateralTinybar, 2)} collateral
          </p>
        </div>
      </div>
    </section>
  );
}

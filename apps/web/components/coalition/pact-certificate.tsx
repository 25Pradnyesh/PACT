import type { AgentIdentity, Coalition } from "@pact/core";
import { GuillocheBorder } from "@/components/guilloche";
import { CoalitionSeal } from "@/components/seal";
import { formatHbar, formatUsdc, truncateHex } from "@/lib/format";

export interface PactCertificateProps {
  coalition: Coalition;
  agents: AgentIdentity[];
}

export function PactCertificate({ coalition, agents }: PactCertificateProps) {
  const agentByEns = new Map(agents.map((a) => [a.ensName, a]));
  const economics = coalition.economics;

  const netSavingsText = economics
    ? `Saved ${formatUsdc(economics.netSavingsUsdc)}`
    : "Savings pending";

  const comparisonText = economics
    ? `${formatUsdc(economics.baselineTotalUsdc)} bought alone → ${formatUsdc(economics.coalitionCostUsdc)} together`
    : "Economics check awaiting supplier quotes";

  return (
    <section aria-labelledby="pact-certificate-title">
      <GuillocheBorder>
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          {/* Seal stacks on top at 375px, sits on the right on desktop */}
          <div className="order-first flex justify-center border-b border-engrave/50 pb-5 md:order-last md:border-b-0 md:border-l md:pb-0 md:pl-7">
            <CoalitionSeal state={coalition.state} />
          </div>

          <div className="min-w-0 flex-1 space-y-6">
            {/* Serial number, SKU, and certificate title */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px]">
                <div className="flex items-center gap-1.5">
                  <span className="text-ink-muted">Serial</span>
                  <span
                    className="font-mono text-ink"
                    title={coalition.id}
                  >
                    {truncateHex(coalition.id, 8, 6)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-ink-muted">SKU</span>
                  <span className="font-medium text-ink">{coalition.skuId}</span>
                </div>
              </div>

              <h2
                id="pact-certificate-title"
                className="font-serif text-[28px] font-semibold leading-[1.2] tracking-tight text-ink"
              >
                Coalition for market-data credits
              </h2>
            </div>

            {/* Big serif net savings figure in brass */}
            <div className="border-y border-engrave/50 py-4">
              <p className="font-serif text-[44px] font-semibold leading-[1.08] tracking-tight text-brass tabular-nums">
                {netSavingsText}
              </p>
              <p className="mt-1.5 text-[14px] text-ink-muted tabular-nums">
                {comparisonText}
              </p>
            </div>

            {/* Three buyer signatories as signature lines */}
            <div className="space-y-2.5">
              <p className="text-[14px] font-medium text-ink-muted">
                Buyer signatories
              </p>
              <ul className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {coalition.members.map((member) => {
                  const identity = agentByEns.get(member.ensName);
                  return (
                    <li key={member.ensName} className="min-w-0">
                      <p className="truncate border-b border-engrave pb-1.5 font-serif text-[16px] font-medium text-ink">
                        {member.ensName}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[14px] text-ink-muted">
                        <span className="tabular-nums">
                          {identity?.hederaAccountId ?? truncateHex(member.evmAddress)}
                        </span>
                        <span>
                          {identity?.resolvedFromEns ? "Resolved via ENS" : "Local config"}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Underwriter guarantee */}
            <p className="border-t border-engrave/50 pt-3.5 text-[14px] text-ink">
              Guaranteed by{" "}
              <span className="font-serif font-medium">
                {coalition.underwriter.ensName}
              </span>{" "}
              — collateral{" "}
              <span className="font-semibold tabular-nums">
                {formatHbar(coalition.collateralTinybar, 2)}
              </span>
            </p>
          </div>
        </div>
      </GuillocheBorder>
    </section>
  );
}

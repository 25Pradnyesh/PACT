import type { Origin } from "@pact/core";
import { Badge } from "@/components/ui/badge";

export interface OriginBadgeProps {
  origin: Origin;
}

export function OriginBadge({ origin }: OriginBadgeProps) {
  if (origin === "real") {
    return (
      <Badge variant="real" title="Verified on-chain or live testnet action">
        Real
      </Badge>
    );
  }
  return (
    <Badge variant="simulated" title="Deterministic fixture or simulated counterparty">
      Simulated
    </Badge>
  );
}

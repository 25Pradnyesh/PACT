import { CheckCircle2, FlaskConical } from "lucide-react";
import type { Origin } from "@pact/core";
import { Badge } from "@/components/ui/badge";

export interface OriginBadgeProps {
  origin: Origin;
}

export function OriginBadge({ origin }: OriginBadgeProps) {
  if (origin === "real") {
    return (
      <Badge variant="success" title="Verified on-chain / live testnet action">
        <CheckCircle2 className="size-3" aria-hidden="true" />
        <span>Real</span>
      </Badge>
    );
  }
  return (
    <Badge variant="warning" title="Deterministic fixture / simulated counterparty">
      <FlaskConical className="size-3" aria-hidden="true" />
      <span>Simulated</span>
    </Badge>
  );
}

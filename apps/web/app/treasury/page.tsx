import { TreasuryView } from "@/components/treasury/treasury-view";
import {
  MOCK_GUARDRAILS_PASS,
  MOCK_GUARDRAILS_REJECT,
  MOCK_LEDGER,
  MOCK_READY_STATE,
  MOCK_SWAP_QUOTE,
  MOCK_TREASURY_BALANCES,
} from "@/mock";

export default function TreasuryPage() {
  return (
    <TreasuryView
      hbarTinybar={MOCK_TREASURY_BALANCES.hbarTinybar}
      usdcMicro={MOCK_TREASURY_BALANCES.usdcMicro}
      reserveFloorTinybar={MOCK_TREASURY_BALANCES.reserveFloorTinybar}
      quote={MOCK_SWAP_QUOTE}
      guardrailsPass={MOCK_GUARDRAILS_PASS}
      guardrailsReject={MOCK_GUARDRAILS_REJECT}
      ledger={MOCK_LEDGER}
      loadState={MOCK_READY_STATE}
    />
  );
}

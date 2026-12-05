import { CoalitionLiveView } from "@/components/coalition/coalition-live-view";
import {
  MOCK_AGENTS,
  MOCK_COALITION_BREACHED,
  MOCK_COALITION_EXPIRED,
  MOCK_COALITION_SETTLED,
  MOCK_HCS_FEED,
  MOCK_MIN_SAVINGS_USDC,
  MOCK_QUOTES,
  MOCK_READY_STATE,
} from "@/mock";

export default function CoalitionLivePage() {
  return (
    <CoalitionLiveView
      agents={MOCK_AGENTS}
      coalition={MOCK_COALITION_SETTLED}
      breachedCoalition={MOCK_COALITION_BREACHED}
      expiredCoalition={MOCK_COALITION_EXPIRED}
      quotes={MOCK_QUOTES}
      minSavingsUsdc={MOCK_MIN_SAVINGS_USDC}
      feed={MOCK_HCS_FEED}
      loadState={MOCK_READY_STATE}
    />
  );
}

import { EvidenceView } from "@/components/evidence/evidence-view";
import { MOCK_EVIDENCE, MOCK_READY_STATE } from "@/mock";

export default function EvidencePage() {
  return <EvidenceView items={MOCK_EVIDENCE} loadState={MOCK_READY_STATE} />;
}

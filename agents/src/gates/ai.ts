import { aiEnabled, aiModel, propose } from "../ai.js";

/** G4: the AI advisor answers with a valid proposal. Costs no HBAR. */
export async function run(): Promise<void> {
  if (!aiEnabled()) throw new Error("no GEMINI_API_KEY or ANTHROPIC_API_KEY in .env, agents will run on rules alone");
  const p = await propose("buyer_join", "buyer agent", {
    myBaselineSoloPriceUsdc: 10_000_000n,
    myCoalitionShareUsdc: 8_230_000n,
    myMaxBudgetUsdc: 12_000_000n,
    myMinPersonalSavingsUsdc: 500_000n,
  });
  if (!p) throw new Error(`${aiModel()} returned no valid proposal (see the warning above)`);
  console.log(`  🤖 ${p.model} proposes ${p.proposal}: ${p.rationale}`);
}

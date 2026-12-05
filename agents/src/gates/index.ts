/**
 * Feasibility gates (PRD §8). Usage: pnpm gate <hedera|saucerswap|ens|ai|all>
 * G1 hedera     — operator works, role accounts + HCS topic can be created, contract deploys
 * G2 saucerswap — live testnet quote + tiny real swap on the demo route
 * G3 ens        — resolve parent name + text records on Sepolia
 * G4 ai         — the AI advisor returns a valid proposal (no HBAR spent)
 */
const which = process.argv[2] ?? "all";

const gates: Record<string, () => Promise<void>> = {
  hedera: async () => (await import("./hedera.js")).run(),
  saucerswap: async () => (await import("./saucerswap.js")).run(),
  ens: async () => (await import("./ens.js")).run(),
  ai: async () => (await import("./ai.js")).run(),
};

const names = which === "all" ? Object.keys(gates) : [which];
let failed = 0;
for (const n of names) {
  const g = gates[n];
  if (!g) {
    console.error(`unknown gate: ${n}`);
    process.exit(2);
  }
  try {
    await g();
    console.log(`✅ gate ${n} passed`);
  } catch (e) {
    failed++;
    console.error(`❌ gate ${n} failed: ${(e as Error).message}`);
  }
}
process.exitCode = failed ? 1 : 0; // not process.exit(): on Windows it can abort while fetch sockets close
export {};

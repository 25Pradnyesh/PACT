/**
 * End-to-end check of the website group buy (Phase C) without a browser: plays the human with the
 * BUYER_A test key, calling the same functions the /api/join and /api/advance routes call.
 * Real testnet actions (deposits, swap, payment). Usage: pnpm --filter @pact/agents web:e2e
 */
import { advance, join } from "./live.js";
import { confirm, escrowAs } from "./lib/escrow.js";
import { tinybarToWeibar } from "./lib/chain.js";
import { need } from "./lib/env.js";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const j = await join(need("BUYER_A_EVM"));
console.log(`joined ${j.coalitionId}\n  share ${Number(j.shareTinybar) / 1e8} HBAR, net savings ${Number(j.netSavingsUsdc) / 1e6} USDC`);

for (let step = 0; step < 30; step++) {
  const r = await advance(j.coalitionId);
  console.log(`  [${r.state}] ${r.next}: ${r.detail}`);
  if (r.next === "done") break;
  if (r.next === "user-deposit") {
    const h = await confirm(await escrowAs("BUYER_A").write.deposit([j.coalitionId], { value: tinybarToWeibar(BigInt(j.shareTinybar)) }));
    console.log(`  you deposited: ${h}`);
  } else if (r.next === "user-receipt" && r.deliveryHash) {
    const h = await confirm(await escrowAs("BUYER_A").write.confirmReceipt([j.coalitionId, r.deliveryHash]));
    console.log(`  you confirmed receipt: ${h}`);
  } else {
    await sleep(5_000);
  }
}
console.log(`\nOpen: /activity?id=${j.coalitionId}`);

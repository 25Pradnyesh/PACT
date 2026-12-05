import { TINYBAR_PER_HBAR } from "@pact/core";
import { need } from "../lib/env.js";
import { balanceTinybar, operatorClient } from "../lib/hedera.js";

/** G1 step 1: operator credentials work and account is funded. (Account/topic/deploy steps added at 9:30.) */
export async function run(): Promise<void> {
  const client = operatorClient();
  try {
    const bal = await balanceTinybar(client, need("HEDERA_OPERATOR_ID"));
    console.log(`operator balance: ${bal / TINYBAR_PER_HBAR} HBAR`);
    if (bal < 100n * TINYBAR_PER_HBAR) throw new Error("operator has < 100 HBAR — use the portal faucet");
  } finally {
    client.close();
  }
}

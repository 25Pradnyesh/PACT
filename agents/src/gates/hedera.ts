import {
  AccountCreateTransaction,
  Hbar,
  PrivateKey,
  TopicCreateTransaction,
  TopicInfoQuery,
  TopicMessageSubmitTransaction,
} from "@hashgraph/sdk";
import { TINYBAR_PER_HBAR } from "@pact/core";
import { need, opt } from "../lib/env.js";
import { upsertEnv } from "../lib/envfile.js";
import { balanceTinybar, evmFromKey, operatorClient, verifyKeyMatchesAccount } from "../lib/hedera.js";
import { ROLE_ACCOUNTS } from "../lib/roles.js";

/**
 * G1 — Hedera feasibility:
 *  1. operator credentials work and it holds ≥ 400 HBAR
 *  2. create missing role accounts (ECDSA + EVM alias), fund them, save ids/keys to .env
 *  3. create the HCS evidence topic if missing, submit + read back a ping
 * Idempotent: re-running skips what already exists. Contract deploy is `pnpm --filter @pact/contracts deploy:hedera`.
 */
export async function run(): Promise<void> {
  const client = operatorClient();
  try {
    const operatorId = need("HEDERA_OPERATOR_ID");
    const opEvm = await verifyKeyMatchesAccount(operatorId, need("HEDERA_OPERATOR_KEY"));
    const bal = await balanceTinybar(operatorId);
    console.log(`operator ${operatorId} (${opEvm}): ${bal / TINYBAR_PER_HBAR} HBAR`);

    const missing = ROLE_ACCOUNTS.filter((r) => !opt(`${r.env}_ID`) || !opt(`${r.env}_KEY`));
    const needHbar = missing.reduce((s, r) => s + BigInt(r.hbar), 0n) + 20n;
    if (bal < needHbar * TINYBAR_PER_HBAR) throw new Error(`operator needs ≥ ${needHbar} HBAR — use the portal faucet`);

    for (const r of ROLE_ACCOUNTS) {
      if (!missing.includes(r)) {
        // existing role: key must control the account; (re)derive the EVM address from the key
        const evm = await verifyKeyMatchesAccount(need(`${r.env}_ID`), need(`${r.env}_KEY`));
        upsertEnv(`${r.env}_EVM`, evm);
        const b = await balanceTinybar(need(`${r.env}_ID`));
        console.log(`  ✓ ${r.ens.padEnd(12)} ${need(`${r.env}_ID`)}  ${evm}  ${b / TINYBAR_PER_HBAR} HBAR`);
        continue;
      }
      const key = PrivateKey.generateECDSA();
      const receipt = await (
        await new AccountCreateTransaction().setECDSAKeyWithAlias(key).setInitialBalance(new Hbar(r.hbar)).execute(client)
      ).getReceipt(client);
      const id = receipt.accountId!.toString();
      upsertEnv(`${r.env}_ID`, id);
      upsertEnv(`${r.env}_KEY`, `0x${key.toStringRaw()}`);
      upsertEnv(`${r.env}_EVM`, evmFromKey(key.toStringRaw()));
      console.log(`  + ${r.ens.padEnd(12)} ${id}  0x${key.publicKey.toEvmAddress()}  (${r.hbar} HBAR)`);
    }

    let topicId = opt("HCS_TOPIC_ID");
    if (!topicId) {
      const receipt = await (await new TopicCreateTransaction().setTopicMemo("PACT evidence v1").execute(client)).getReceipt(client);
      topicId = receipt.topicId!.toString();
      upsertEnv("HCS_TOPIC_ID", topicId);
      upsertEnv("NEXT_PUBLIC_HCS_TOPIC_ID", topicId);
      console.log(`  + HCS topic ${topicId}`);
    }
    const info = await new TopicInfoQuery().setTopicId(topicId).execute(client);
    const ping = await (
      await new TopicMessageSubmitTransaction().setTopicId(topicId).setMessage(JSON.stringify({ ping: Date.now() })).execute(client)
    ).getReceipt(client);
    console.log(`  ✓ HCS topic ${topicId} (${info.topicMemo}) ping seq #${ping.topicSequenceNumber?.toString()}`);
  } finally {
    client.close();
  }
}

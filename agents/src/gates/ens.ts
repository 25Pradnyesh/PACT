import { ENS_KEYS } from "@pact/core";
import { createPublicClient, http } from "viem";
import { normalize } from "viem/ens";
import { sepolia } from "viem/chains";
import { ROLE_OF, SUB_OF } from "../identity.js";
import { need, opt } from "../lib/env.js";
import type { RoleEnv } from "../lib/roles.js";

const ENVS: RoleEnv[] = ["BUYER_A", "BUYER_B", "BUYER_C", "SUPPLIER", "UNDERWRITER", "TREASURY"];

/** G3: every agent subname resolves on Sepolia (ENSv2 Universal Resolver) with the exact PACT records. */
export async function run(): Promise<void> {
  const client = createPublicClient({ chain: sepolia, transport: http(opt("SEPOLIA_RPC_URL")) });
  const parent = need("ENS_PARENT_NAME");
  console.log(`${parent} resolver → ${(await client.getEnsResolver({ name: normalize(parent) }).catch(() => null)) ?? "(none)"}`);

  let bad = 0;
  for (const env of ENVS) {
    const name = normalize(`${SUB_OF[env]}.${parent}`);
    const [role, hedera, description] = await Promise.all([
      client.getEnsText({ name, key: ENS_KEYS.role }),
      client.getEnsText({ name, key: ENS_KEYS.hedera }),
      client.getEnsText({ name, key: ENS_KEYS.description }),
    ]);
    const ok = role === ROLE_OF[env] && hedera === need(`${env}_ID`) && Boolean(description);
    if (!ok) bad++;
    console.log(`${ok ? "✓" : "✗"} ${name}  role=${role ?? "-"}  hedera=${hedera ?? "-"}  description=${description ? "set" : "-"}`);
  }
  if (bad) throw new Error(`${bad} agent subname(s) missing or mismatched records; run pnpm ens:register`);
}

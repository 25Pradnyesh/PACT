import { ENS_KEYS } from "@pact/core";
import { createPublicClient, http } from "viem";
import { normalize } from "viem/ens";
import { sepolia } from "viem/chains";
import { need, opt } from "../lib/env.js";

const SUBNAMES = ["buyer-a", "buyer-b", "buyer-c", "supplier", "underwriter", "treasury"] as const;

/** G3: parent + role subnames resolve on Sepolia with PACT text records. */
export async function run(): Promise<void> {
  const client = createPublicClient({ chain: sepolia, transport: http(opt("SEPOLIA_RPC_URL")) });
  const parent = need("ENS_PARENT_NAME");

  const owner = await client.getEnsAddress({ name: normalize(parent) });
  console.log(`${parent} → ${owner ?? "(no addr record)"}`);

  let missing = 0;
  for (const sub of SUBNAMES) {
    const name = normalize(`${sub}.${parent}`);
    const [role, hedera] = await Promise.all([
      client.getEnsText({ name, key: ENS_KEYS.role }),
      client.getEnsText({ name, key: ENS_KEYS.hedera }),
    ]);
    const ok = Boolean(role && hedera);
    if (!ok) missing++;
    console.log(`${ok ? "✓" : "✗"} ${name}  role=${role ?? "-"}  hedera=${hedera ?? "-"}`);
  }
  if (missing) throw new Error(`${missing} subname(s) missing ${ENS_KEYS.role}/${ENS_KEYS.hedera} text records`);
}

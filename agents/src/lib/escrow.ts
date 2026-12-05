import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getContract, type Abi, type Address } from "viem";
import { ROOT_DIR, need } from "./env.js";
import { publicClient, walletFor } from "./chain.js";
import type { RoleEnv } from "./roles.js";

const artifact = JSON.parse(
  readFileSync(resolve(ROOT_DIR, "contracts/artifacts/contracts/PactEscrow.sol/PactEscrow.json"), "utf8"),
) as { abi: Abi };

export const escrowAbi = artifact.abi;
export const escrowAddress = () => need("PACT_ESCROW_ADDRESS") as Address;

/** Escrow contract bound to one role's wallet (each agent signs its own txs). */
export function escrowAs(role: RoleEnv | "HEDERA_OPERATOR") {
  return getContract({ address: escrowAddress(), abi: escrowAbi, client: { public: publicClient, wallet: walletFor(role) } });
}

/** Wait for a tx and fail loudly on revert. Returns the hash. */
export async function confirm(hash: `0x${string}`): Promise<`0x${string}`> {
  const r = await publicClient.waitForTransactionReceipt({ hash, timeout: 60_000 });
  if (r.status !== "success") throw new Error(`tx reverted: ${hash}`);
  return hash;
}

import { getContract, type Address } from "viem";
import { need } from "./env.js";
import { publicClient, walletFor } from "./chain.js";
import { escrowAbi } from "./escrowAbi.js";
import type { RoleEnv } from "./roles.js";

export { escrowAbi };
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

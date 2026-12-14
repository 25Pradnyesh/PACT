import { ENS_KEYS, type AgentIdentity, type EvmAddress, type Role } from "@pact/core";
import { createPublicClient, getAddress, http } from "viem";
import { sepolia } from "viem/chains";
import { normalize } from "viem/ens";
import { need, opt } from "./lib/env.js";
import type { RoleEnv } from "./lib/roles.js";

const ens = createPublicClient({ chain: sepolia, transport: http(opt("SEPOLIA_RPC_URL")) });

export interface ResolvedAgent extends AgentIdentity {
  env: RoleEnv;
  evm: EvmAddress; // address PACT will actually transact with
}

export const ROLE_OF: Record<RoleEnv, Role> = {
  BUYER_A: "buyer",
  BUYER_B: "buyer",
  BUYER_C: "buyer",
  SUPPLIER: "supplier",
  UNDERWRITER: "underwriter",
  TREASURY: "treasury",
};

export const SUB_OF: Record<RoleEnv, string> = {
  BUYER_A: "buyer-a",
  BUYER_B: "buyer-b",
  BUYER_C: "buyer-c",
  SUPPLIER: "supplier",
  UNDERWRITER: "underwriter",
  TREASURY: "treasury",
};

/** The `description` text record of each agent subname (docs/guides/ENS-SETUP.md). */
export const DESCRIPTION_OF: Record<RoleEnv, string> = {
  BUYER_A: "Buyer agent A. Joins a coalition only if it beats buying alone.",
  BUYER_B: "Buyer agent B. Joins a coalition only if it beats buying alone.",
  BUYER_C: "Buyer agent C. Joins a coalition only if it beats buying alone.",
  SUPPLIER: "Simulated compute-credit supplier. Quotes solo and group prices.",
  UNDERWRITER: "Posts collateral that guarantees delivery, for a fee.",
  TREASURY: "Swaps HBAR for USDC on SaucerSwap behind five guardrails.",
};

/**
 * Discover an agent via ENS (Sepolia). The Hedera account in the `pact.hedera` text record
 * must match the local key's account, otherwise we refuse to proceed (no silent hard-coding).
 * If ENS is not set up yet, fall back to .env and mark resolvedFromEns=false (shown in the UI).
 */
export async function resolveRole(env: RoleEnv): Promise<ResolvedAgent> {
  const parent = need("ENS_PARENT_NAME");
  const ensName = `${SUB_OF[env]}.${parent}`;
  const localId = need(`${env}_ID`);
  const localEvm = getAddress(need(`${env}_EVM`)) as EvmAddress;
  const base = { env, ensName, role: ROLE_OF[env], evm: localEvm, evmAddress: localEvm } as const;

  try {
    const name = normalize(ensName);
    const [role, hedera, endpoint, description, addr] = await Promise.all([
      ens.getEnsText({ name, key: ENS_KEYS.role }),
      ens.getEnsText({ name, key: ENS_KEYS.hedera }),
      ens.getEnsText({ name, key: ENS_KEYS.endpoint }),
      ens.getEnsText({ name, key: ENS_KEYS.description }),
      ens.getEnsAddress({ name }),
    ]);
    if (!role || !hedera) throw new Error("records missing");
    if (role !== ROLE_OF[env]) throw new Error(`ENS role "${role}" ≠ expected "${ROLE_OF[env]}"`);
    if (hedera !== localId) throw new Error(`ENS pact.hedera ${hedera} ≠ local account ${localId} — refusing`);
    return { ...base, hederaAccountId: hedera, endpoint: endpoint ?? null, description: description ?? null, evmAddress: (addr as EvmAddress | null) ?? localEvm, resolvedFromEns: true };
  } catch (e) {
    const msg = (e as Error).message;
    if (msg.includes("refusing") || msg.includes("≠ expected")) throw e; // mismatch is fatal
    console.warn(`  ⚠ ${ensName}: ENS not resolved (${msg}) — using .env fallback`);
    return { ...base, hederaAccountId: localId, endpoint: null, description: null, resolvedFromEns: false };
  }
}

export async function resolveAll(): Promise<Record<RoleEnv, ResolvedAgent>> {
  const envs: RoleEnv[] = ["BUYER_A", "BUYER_B", "BUYER_C", "SUPPLIER", "UNDERWRITER", "TREASURY"];
  const list = await Promise.all(envs.map(resolveRole));
  for (const a of list) console.log(`  ${a.resolvedFromEns ? "🟢 ENS" : "🟡 env"} ${a.ensName.padEnd(28)} ${a.hederaAccountId}  ${a.evm}`);
  return Object.fromEntries(list.map((a) => [a.env, a])) as Record<RoleEnv, ResolvedAgent>;
}

import { ENS_KEYS, type AgentIdentity, type Role } from "@pact/core";
import { createPublicClient, http } from "viem";
import { sepolia } from "viem/chains";
import { normalize } from "viem/ens";

const client = createPublicClient({
  chain: sepolia,
  transport: http(process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || undefined),
});

const roles = {
  buyer: true,
  supplier: true,
  underwriter: true,
  treasury: true,
  orchestrator: true,
} satisfies Record<Role, true>;

function isRole(value: string): value is Role {
  return Object.hasOwn(roles, value);
}

export class EnsResolutionError extends Error {
  constructor(public readonly ensName: string, message: string) {
    super(`${ensName}: ${message}`);
    this.name = "EnsResolutionError";
  }
}

export async function resolveAgent(
  name: string,
  expectedRole?: Role,
): Promise<AgentIdentity> {
  const ensName = normalize(name);
  const [role, hederaAccountId, endpoint, description, evmAddress] = await Promise.all([
    client.getEnsText({ name: ensName, key: ENS_KEYS.role }),
    client.getEnsText({ name: ensName, key: ENS_KEYS.hedera }),
    client.getEnsText({ name: ensName, key: ENS_KEYS.endpoint }),
    client.getEnsText({ name: ensName, key: ENS_KEYS.description }),
    client.getEnsAddress({ name: ensName }),
  ]);

  if (!role?.trim()) {
    throw new EnsResolutionError(ensName, `Missing ${ENS_KEYS.role} record`);
  }
  if (!isRole(role)) {
    throw new EnsResolutionError(ensName, `Invalid role "${role}"`);
  }
  if (!hederaAccountId?.trim()) {
    throw new EnsResolutionError(ensName, `Missing ${ENS_KEYS.hedera} record`);
  }
  if (expectedRole !== undefined && role !== expectedRole) {
    throw new EnsResolutionError(ensName, `Expected role "${expectedRole}", got "${role}"`);
  }

  return {
    ensName,
    role,
    hederaAccountId,
    evmAddress,
    endpoint: endpoint || null,
    description: description || null,
    resolvedFromEns: true,
  };
}

export async function resolveAgents(names: string[]): Promise<AgentIdentity[]> {
  return Promise.all(names.map((name) => resolveAgent(name)));
}

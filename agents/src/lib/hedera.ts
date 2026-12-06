import { AccountId, Client, PrivateKey } from "@hashgraph/sdk";
import { getAddress } from "viem";
import { need, needKey, opt } from "./env.js";

const MIRROR = (opt("HEDERA_MIRROR_URL") ?? "https://testnet.mirrornode.hedera.com/api/v1").replace(/\/+$/, "");

/** Operator client for Hedera testnet (ECDSA key). */
export function operatorClient(): Client {
  const id = AccountId.fromString(need("HEDERA_OPERATOR_ID"));
  const key = PrivateKey.fromStringECDSA(needKey("HEDERA_OPERATOR_KEY"));
  return Client.forTestnet().setOperator(id, key);
}

/** Client that pays + signs as a role account (ECDSA). */
export function roleClient(role: string): Client {
  const id = AccountId.fromString(need(`${role}_ID`));
  const key = PrivateKey.fromStringECDSA(needKey(`${role}_KEY`));
  return Client.forTestnet().setOperator(id, key);
}

export interface MirrorAccount {
  account: string;
  evm_address: string | null;
  balance: { balance: number; timestamp: string };
}

/**
 * Account info from the Mirror Node. (AccountBalanceQuery was retired from consensus nodes in
 * Hedera v0.77 — balances must come from the Mirror Node.) Retries briefly: new accounts take a few seconds to appear.
 */
export async function mirrorAccount(idOrEvm: string, retries = 5): Promise<MirrorAccount> {
  for (let i = 0; ; i++) {
    const res = await fetch(`${MIRROR}/accounts/${idOrEvm}`, { headers: { accept: "application/json" } });
    if (res.ok) return (await res.json()) as MirrorAccount;
    if (res.status !== 404 || i >= retries) throw new Error(`Mirror Node ${res.status} for account ${idOrEvm}`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}

/** HBAR balance in tinybar (Mirror Node, a few seconds behind consensus). */
export async function balanceTinybar(accountId: string): Promise<bigint> {
  return BigInt((await mirrorAccount(accountId)).balance.balance);
}

/** EVM address derived from an ECDSA private key (the account's alias). */
export function evmFromKey(keyHex: string): `0x${string}` {
  return getAddress(`0x${PrivateKey.fromStringECDSA(keyHex).publicKey.toEvmAddress()}`);
}

/** Verify the key controls the Hedera account: mirror node's evm_address must equal the key-derived address. */
export async function verifyKeyMatchesAccount(accountId: string, keyHex: string): Promise<`0x${string}`> {
  const derived = evmFromKey(keyHex);
  const info = await mirrorAccount(accountId);
  if (!info.evm_address || getAddress(info.evm_address) !== derived) {
    throw new Error(`key for ${accountId} derives ${derived} but account evm_address is ${info.evm_address ?? "none"} — use an ECDSA key with EVM alias`);
  }
  return derived;
}

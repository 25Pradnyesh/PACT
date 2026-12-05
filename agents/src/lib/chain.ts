import { createPublicClient, createWalletClient, defineChain, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { need, opt } from "./env.js";
import type { RoleEnv } from "./roles.js";

/** Hedera testnet EVM (via Hashio JSON-RPC relay). */
export const hederaTestnet = defineChain({
  id: 296,
  name: "Hedera Testnet",
  nativeCurrency: { name: "HBAR", symbol: "HBAR", decimals: 18 }, // relay speaks weibar (18 dec)
  rpcUrls: { default: { http: [opt("HEDERA_RPC_URL") ?? "https://testnet.hashio.io/api"] } },
  blockExplorers: { default: { name: "HashScan", url: "https://hashscan.io/testnet" } },
});

/**
 * HBAR unit bridge. Inside the EVM `msg.value`/balances are TINYBAR (8 dec);
 * over JSON-RPC tx `value` and eth_getBalance are WEIBAR (18 dec). Convert only here.
 */
export const WEIBAR_PER_TINYBAR = 10_000_000_000n;
export const tinybarToWeibar = (t: bigint) => t * WEIBAR_PER_TINYBAR;
export const weibarToTinybar = (w: bigint) => w / WEIBAR_PER_TINYBAR;

export const publicClient = createPublicClient({ chain: hederaTestnet, transport: http() });

export function walletFor(role: RoleEnv | "HEDERA_OPERATOR") {
  const key = need(`${role}_KEY`) as Hex;
  const account = privateKeyToAccount(key.startsWith("0x") ? key : (`0x${key}` as Hex));
  return createWalletClient({ account, chain: hederaTestnet, transport: http() });
}

export const hashscanTx = (hash: string) => `https://hashscan.io/testnet/transaction/${hash}`;

import { CoalitionState, deliveryHash, deliverySpecSchema, fetchDeliverySnapshot, type DeliverySpec } from "@pact/core";
import {
  BaseError,
  ContractFunctionRevertedError,
  InsufficientFundsError,
  UserRejectedRequestError,
  createPublicClient,
  createWalletClient,
  custom,
  defineChain,
  http,
  parseAbi,
  type Address,
  type EIP1193Provider,
  type Hex,
} from "viem";
import type { EscrowSnapshot } from "./escrow";
import { PUBLIC_ENV } from "./public-env";

/** Browser wallet (MetaMask) helpers for joining a group buy. The page never sees a private key. */

const RPC = "https://testnet.hashio.io/api";
export const HEDERA_TESTNET = defineChain({
  id: 296,
  name: "Hedera Testnet",
  nativeCurrency: { name: "HBAR", symbol: "HBAR", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
  blockExplorers: { default: { name: "HashScan", url: "https://hashscan.io/testnet" } },
  testnet: true,
});
const CHAIN_HEX = "0x128";

/** JSON-RPC carries value in weibars (18 dp); escrow shares are tinybars (8 dp): 1 tinybar = 10^10 wei. */
export const WEI_PER_TINYBAR = 10n ** 10n;

export function tinybarToWei(tinybar: bigint): bigint {
  if (tinybar < 0n) throw new RangeError("negative amount");
  return tinybar * WEI_PER_TINYBAR;
}

/** Rounds down: a wallet balance below one tinybar cannot pay anything. */
export function weiToTinybar(wei: bigint): bigint {
  return wei / WEI_PER_TINYBAR;
}

/** API amounts arrive as decimal strings; anything else is a server bug, never a number to guess at. */
export function parseAmount(s: unknown): bigint {
  if (typeof s !== "string" || !/^\d+$/.test(s)) throw new Error(`Bad amount: ${String(s)}`);
  return BigInt(s);
}

export function isHederaTestnet(chainId: string | number | null | undefined): boolean {
  if (chainId == null || chainId === "") return false;
  try {
    return BigInt(chainId) === 296n;
  } catch {
    return false;
  }
}

export const isBytes32 = (v: unknown): v is Hex => typeof v === "string" && /^0x[0-9a-fA-F]{64}$/.test(v);
export const isAddress = (v: unknown): v is Address => typeof v === "string" && /^0x[0-9a-fA-F]{40}$/.test(v);

export type TxErrorKind = "rejected" | "insufficient" | "reverted" | "other";

/** Sorts a wallet/RPC failure into the states the page words differently. */
export function classifyTxError(e: unknown): { kind: TxErrorKind; message: string } {
  const code = (e as { code?: unknown } | null)?.code;
  if (code === 4001 || code === "ACTION_REJECTED") return { kind: "rejected", message: "You declined the request in your wallet." };
  if (e instanceof BaseError) {
    if (e.walk((x) => x instanceof UserRejectedRequestError || (x as { code?: unknown }).code === 4001))
      return { kind: "rejected", message: "You declined the request in your wallet." };
    if (e.walk((x) => x instanceof InsufficientFundsError))
      return { kind: "insufficient", message: "Your wallet does not hold enough HBAR for this amount plus the network fee." };
    const revert = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError)
      return { kind: "reverted", message: `The escrow refused this transaction (${revert.data?.errorName ?? revert.reason ?? "reverted"}).` };
    return { kind: "other", message: e.shortMessage };
  }
  const msg = e instanceof Error ? e.message : String(e);
  if (/insufficient (funds|balance)/i.test(msg)) return { kind: "insufficient", message: "Your wallet does not hold enough HBAR for this amount plus the network fee." };
  return { kind: "other", message: msg.split("\n")[0] || "Unknown wallet error" };
}

export type Stage = { key: string; label: string; done: boolean };

/** Stage list for the tracker. The escrow snapshot separates "funded" from "underwritten", which share state Ready. */
export function stageProgress(state: CoalitionState, snap?: EscrowSnapshot | null): Stage[] {
  const past = (s: CoalitionState) => state >= s && state <= CoalitionState.Settled;
  return [
    { key: "joined", label: "Joined", done: state !== CoalitionState.None },
    { key: "funded", label: "Funded", done: past(CoalitionState.Ready) || snap?.depositCount === 3 },
    { key: "underwritten", label: "Underwritten", done: past(CoalitionState.Ready) || (snap?.collateralTinybar ?? 0n) > 0n },
    { key: "paid", label: "Bought and paid", done: past(CoalitionState.Delivered) || !!snap?.supplierPaid },
    { key: "delivered", label: "Delivered", done: past(CoalitionState.Delivered) },
    { key: "settled", label: "Settled", done: state === CoalitionState.Settled },
  ].map((s) => ({ ...s, done: Boolean(s.done) }));
}

/** Whole seconds left, floored at zero. */
export const secondsLeft = (deadlineMs: number, nowMs: number) => Math.max(0, Math.floor((deadlineMs - nowMs) / 1000));

export function formatCountdown(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// ── browser side ────────────────────────────────────────────────────

export function getInjected(): EIP1193Provider | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { ethereum?: EIP1193Provider }).ethereum;
}

const publicClient = createPublicClient({ chain: HEDERA_TESTNET, transport: http() });

/** Only call from a user click: this opens the wallet's connect prompt. */
export async function connect(p: EIP1193Provider): Promise<Address> {
  const [account] = await p.request({ method: "eth_requestAccounts" });
  if (!account) throw new Error("The wallet returned no account.");
  return account;
}

/** Already-authorised accounts, without prompting (for resuming after a reload). */
export async function connectedAccount(p: EIP1193Provider): Promise<Address | undefined> {
  const accounts = await p.request({ method: "eth_accounts" });
  return accounts[0];
}

/** Drops this site's access to the wallet (MetaMask supports wallet_revokePermissions). Older wallets ignore it; the page forgets the account either way. */
export async function disconnect(p: EIP1193Provider): Promise<void> {
  try {
    await (p.request as (a: { method: string; params: unknown[] }) => Promise<unknown>)({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] });
  } catch {
    // not supported or declined: still forget the account locally
  }
}

export const readChainId = (p: EIP1193Provider) => p.request({ method: "eth_chainId" });

export async function ensureHederaTestnet(p: EIP1193Provider): Promise<void> {
  try {
    await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_HEX }] });
  } catch (e) {
    const code = (e as { code?: number }).code ?? (e as { data?: { originalError?: { code?: number } } }).data?.originalError?.code;
    if (code !== 4902) throw e;
    await p.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: CHAIN_HEX,
          chainName: "Hedera Testnet",
          nativeCurrency: { name: "HBAR", symbol: "HBAR", decimals: 18 },
          rpcUrls: [RPC],
          blockExplorerUrls: ["https://hashscan.io/testnet"],
        },
      ],
    });
  }
}

/** Reads from the public relay, not the wallet, so the figure does not depend on the wallet's network. */
export async function readBalanceTinybar(address: Address): Promise<bigint> {
  return weiToTinybar(await publicClient.getBalance({ address }));
}

const ESCROW_ABI = parseAbi([
  "function deposit(bytes32 id) payable",
  "function confirmReceipt(bytes32 id, bytes32 hash)",
  "error AlreadyDone()",
  "error DeadlinePassed()",
  "error HashMismatch()",
  "error NotAuthorized()",
  "error WrongAmount()",
  "error WrongState(uint8 expected, uint8 actual)",
]);

/** The page signs only to the escrow it was built with, never to an address from the API or localStorage. */
export function assertPinnedEscrow(escrow: Address, pinned: string | undefined = PUBLIC_ENV.escrowAddress): void {
  if (!pinned || !isAddress(pinned)) throw new Error("This site has no escrow address configured, so it will not ask you to sign.");
  if (escrow.toLowerCase() !== pinned.toLowerCase()) throw new Error("The payment address does not match PACT's escrow. Nothing was sent.");
}

const walletFor = (p: EIP1193Provider, account: Address) => createWalletClient({ account, chain: HEDERA_TESTNET, transport: custom(p) });

/**
 * After a successful simulation: ask the wallet to sign, then wait for the receipt. `onSent` fires as soon as a
 * hash exists so the caller can lock the button: from then on the outcome is "pending" or "unknown", never "retry".
 */
async function signAndWait(write: () => Promise<Hex>, onSent: (hash: Hex) => void): Promise<Hex> {
  const hash = await write();
  onSent(hash);
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 120_000 });
  if (receipt.status !== "success") throw new Error("The transaction was mined but reverted.");
  return hash;
}

export async function sendDeposit(p: EIP1193Provider, account: Address, escrow: Address, coalitionId: Hex, shareTinybar: bigint, onSent: (h: Hex) => void) {
  assertPinnedEscrow(escrow);
  const { request } = await publicClient.simulateContract({
    account,
    address: escrow,
    abi: ESCROW_ABI,
    functionName: "deposit",
    args: [coalitionId],
    value: tinybarToWei(shareTinybar),
  });
  return signAndWait(() => walletFor(p, account).writeContract(request), onSent);
}

export async function sendConfirmReceipt(p: EIP1193Provider, account: Address, escrow: Address, coalitionId: Hex, deliveryHash: Hex, onSent: (h: Hex) => void) {
  assertPinnedEscrow(escrow);
  const { request } = await publicClient.simulateContract({
    account,
    address: escrow,
    abi: ESCROW_ABI,
    functionName: "confirmReceipt",
    args: [coalitionId, deliveryHash],
  });
  return signAndWait(() => walletFor(p, account).writeContract(request), onSent);
}

/** Re-fetches the delivered public data and hashes it in this browser. The receipt is signed with this hash, never the server's. */
export async function hashDeliveryLocally(spec: DeliverySpec): Promise<Hex> {
  return deliveryHash(await fetchDeliverySnapshot(spec, PUBLIC_ENV.mirrorUrl)) as Hex;
}

/** Re-checks a hash whose outcome we lost (timeout, reload). null = still not mined. */
export async function txStatus(hash: Hex): Promise<"success" | "reverted" | null> {
  try {
    return (await publicClient.getTransactionReceipt({ hash })).status;
  } catch {
    return null;
  }
}

// ── /api/join and /api/advance payloads (validated: they decide what the wallet signs) ──

export type JoinInfo = {
  open: boolean;
  reason?: string;
  product: { skuId: string; unitsPerLot: number; baselinePerLotUsdc: bigint; groupPricePerLotUsdc: bigint };
  shareTinybar: bigint;
  buyersNeeded: number;
  fundingWindowSec: number;
};

export type JoinSession = {
  coalitionId: Hex;
  address: Address;
  escrow: Address;
  shareTinybar: string;
  fundingDeadline: number;
  /** Deposit / receipt tx hashes, kept so a reload never re-sends a payment whose outcome is unknown. */
  depositTx?: Hex;
  receiptTx?: Hex;
};

export type AdvanceNext = "user-deposit" | "working" | "user-receipt" | "done";
export type Advance = { state: CoalitionState; next: AdvanceNext; detail: string; deliveryHash?: Hex; spec?: DeliverySpec };

const obj = (v: unknown): Record<string, unknown> => {
  if (!v || typeof v !== "object") throw new Error("Unexpected server response");
  return v as Record<string, unknown>;
};
const num = (v: unknown, what: string) => {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`Unexpected ${what} from server`);
  return v;
};

export function parseJoinInfo(v: unknown): JoinInfo {
  const o = obj(v);
  const p = obj(o.product);
  return {
    open: o.open === true,
    reason: typeof o.reason === "string" ? o.reason : undefined,
    product: {
      skuId: String(p.skuId ?? ""),
      unitsPerLot: num(p.unitsPerLot, "units"),
      baselinePerLotUsdc: parseAmount(p.baselinePerLotUsdc),
      groupPricePerLotUsdc: parseAmount(p.groupPricePerLotUsdc),
    },
    shareTinybar: parseAmount(o.shareTinybar),
    buyersNeeded: num(o.buyersNeeded, "buyer count"),
    fundingWindowSec: num(o.fundingWindowSec, "funding window"),
  };
}

/** The POST /api/join answer, bound to the address that asked. */
export function parseJoinResponse(v: unknown, address: Address): JoinSession {
  const o = obj(v);
  if (!isBytes32(o.coalitionId)) throw new Error("Server returned a malformed coalition id");
  if (!isAddress(o.escrow)) throw new Error("Server returned a malformed escrow address");
  parseAmount(o.shareTinybar);
  return { coalitionId: o.coalitionId, address, escrow: o.escrow, shareTinybar: o.shareTinybar as string, fundingDeadline: num(o.fundingDeadline, "deadline") };
}

const NEXT: readonly AdvanceNext[] = ["user-deposit", "working", "user-receipt", "done"];

export function parseAdvance(v: unknown): Advance {
  const o = obj(v);
  const state = num(o.state, "state");
  if (!Number.isInteger(state) || state < 0 || state > 7) throw new Error(`Unknown coalition state ${state}`);
  if (!NEXT.includes(o.next as AdvanceNext)) throw new Error(`Unknown next step ${String(o.next)}`);
  return {
    state: state as CoalitionState,
    next: o.next as AdvanceNext,
    detail: typeof o.detail === "string" ? o.detail : "",
    deliveryHash: isBytes32(o.deliveryHash) ? o.deliveryHash : undefined,
    spec: o.spec === undefined ? undefined : deliverySpecSchema.safeParse(o.spec).data,
  };
}

/** localStorage is user-editable: anything malformed is dropped rather than trusted. */
export function parseJoinSession(raw: string | null): JoinSession | null {
  if (!raw) return null;
  try {
    const o = obj(JSON.parse(raw));
    if (!isAddress(o.address)) return null;
    const s = parseJoinResponse(o, o.address);
    return { ...s, depositTx: isBytes32(o.depositTx) ? o.depositTx : undefined, receiptTx: isBytes32(o.receiptTx) ? o.receiptTx : undefined };
  } catch {
    return null;
  }
}

import { Hbar, Status, StatusError, TokenAssociateTransaction, TokenId, TransferTransaction, ReceiptStatusError } from "@hashgraph/sdk";
import { allocate, guardrails, TREASURY_POLICY, type GuardrailResult, type SwapQuote } from "@pact/core";
import { encodeFunctionData, parseAbi, parseEventLogs, type Address } from "viem";
import { publicClient, tinybarToWeibar, walletFor, weibarToTinybar } from "./lib/chain.js";
import { need } from "./lib/env.js";
import { roleClient } from "./lib/hedera.js";
import { SS, pathOutReversed, quoteHbarForUsdc, quoteHbarToUsdc } from "./lib/saucerswap.js";

export { TREASURY_POLICY };

const POOL_FEE_BPS = 30n; // 0.3% tier

/** Ensure an account is associated with the USDC token (idempotent). */
export async function ensureUsdcAssociated(role: string): Promise<void> {
  const client = roleClient(role);
  try {
    const tx = await new TokenAssociateTransaction().setAccountId(need(`${role}_ID`)).setTokenIds([TokenId.fromString(SS.usdc.id)]).execute(client);
    await tx.getReceipt(client);
    console.log(`  🔗 ${role} associated with USDC ${SS.usdc.id}`);
  } catch (e) {
    const status = (e as ReceiptStatusError | StatusError).status;
    if (status === Status.TokenAlreadyAssociatedToAccount) return;
    throw e;
  } finally {
    client.close();
  }
}

export interface SwapPlan {
  quote: SwapQuote;
  needTinybar: bigint; // raw HBAR needed at this quote (no headroom)
  spotUsdcPerHbar: bigint; // USDC micro per 1 HBAR
  swapCostUsdc: bigint; // pool fee + price impact, valued in USDC
}

/** Fresh live quote for buying exactly `usdcOut`, plus slippage vs spot. */
export async function planSwap(usdcOut: bigint): Promise<SwapPlan> {
  const fetchedAt = Date.now(); // age counts from when we started asking, not when the answer arrived
  const [needTinybar, spot] = await Promise.all([quoteHbarForUsdc(usdcOut), quoteHbarToUsdc(100_000_000n)]);
  const idealTinybar = (usdcOut * 100_000_000n) / spot; // at spot price (spot already includes pool fee)
  const impactBps = idealTinybar > 0n ? Number(((needTinybar - idealTinybar) * 10_000n) / idealTinybar) : 0;
  const amountIn = (needTinybar * 10_100n) / 10_000n; // +1% headroom, unused HBAR is refunded
  const swapCostUsdc = (usdcOut * POOL_FEE_BPS) / 10_000n + (usdcOut * BigInt(Math.max(impactBps, 0))) / 10_000n;
  return {
    needTinybar,
    spotUsdcPerHbar: spot,
    swapCostUsdc,
    quote: {
      dex: "saucerswap",
      route: [SS.whbar.id, SS.usdc.id],
      amountInTinybar: amountIn,
      amountOutUsdc: usdcOut,
      minAmountOutUsdc: usdcOut,
      expectedSlippageBps: Math.max(impactBps, 0),
      fetchedAt,
    },
  };
}

export async function treasuryBalanceTinybar(): Promise<bigint> {
  const evm = need("TREASURY_EVM") as Address;
  return weibarToTinybar(await publicClient.getBalance({ address: evm }));
}

export function checkGuardrails(plan: SwapPlan, netSavingsUsdc: bigint, balanceTinybar: bigint): GuardrailResult {
  return guardrails({ quote: plan.quote, now: Date.now(), policy: TREASURY_POLICY, netSavingsUsdc, treasuryBalanceTinybar: balanceTinybar });
}

const exactOutputAbi = parseAbi([
  "struct ExactOutputParams { bytes path; address recipient; uint256 deadline; uint256 amountOut; uint256 amountInMaximum; }",
  "function exactOutput(ExactOutputParams params) payable returns (uint256 amountIn)",
  "function refundETH() payable",
  "function multicall(bytes[] data) payable returns (bytes[] results)",
]);

const poolSwapEvent = parseAbi([
  "event Swap(address indexed sender, address indexed recipient, int256 amount0, int256 amount1, uint160 sqrtPriceX96, uint128 liquidity, int24 tick)",
]);

export interface SwapResult {
  hash: `0x${string}`;
  amountInTinybar: bigint; // HBAR that actually entered the pool (Swap event) — excludes gas
  amountOutUsdc: bigint;
}

/**
 * Real SaucerSwap V2 swap: exact USDC out, HBAR in capped at min(plan headroom, funded cap),
 * unused HBAR refunded by the router. Actual amounts come from the pool Swap event, not balance
 * deltas (which would count gas as swap principal).
 */
export async function executeSwap(plan: SwapPlan, capTinybar: bigint, deadlineSec: bigint): Promise<SwapResult> {
  if (BigInt(Math.floor(Date.now() / 1000)) >= deadlineSec) throw new Error("router deadline already passed");
  if (Date.now() - plan.quote.fetchedAt > TREASURY_POLICY.maxQuoteAgeMs) throw new Error("quote went stale before submit");
  const maxIn = plan.quote.amountInTinybar < capTinybar ? plan.quote.amountInTinybar : capTinybar;
  const wallet = walletFor("TREASURY");
  const swap = encodeFunctionData({
    abi: exactOutputAbi,
    functionName: "exactOutput",
    args: [{ path: pathOutReversed(), recipient: wallet.account.address, deadline: deadlineSec, amountOut: plan.quote.amountOutUsdc, amountInMaximum: maxIn }],
  });
  const refund = encodeFunctionData({ abi: exactOutputAbi, functionName: "refundETH" });
  const hash = await wallet.writeContract({
    address: SS.swapRouter,
    abi: exactOutputAbi,
    functionName: "multicall",
    args: [[swap, refund]],
    value: tinybarToWeibar(maxIn), // relay wants weibar
    gas: 1_500_000n,
  });
  const r = await publicClient.waitForTransactionReceipt({ hash, timeout: 90_000 });
  if (r.status !== "success") throw new Error(`swap reverted: ${hash}`);

  const ev = parseEventLogs({ abi: poolSwapEvent, logs: r.logs, eventName: "Swap" })[0];
  return { hash, ...swapAmounts(ev?.args, { amountInTinybar: maxIn, amountOutUsdc: plan.quote.amountOutUsdc }) };
}

/** Pool Swap deltas → amounts. Positive = into the pool (WHBAR, 8 dec), negative = out (USDC). Either token order. */
export function swapAmounts(
  ev: { amount0: bigint; amount1: bigint } | undefined,
  fallback: { amountInTinybar: bigint; amountOutUsdc: bigint },
): { amountInTinybar: bigint; amountOutUsdc: bigint } {
  if (!ev) return fallback; // conservative: assume the whole cap was spent
  const { amount0, amount1 } = ev;
  return { amountInTinybar: amount0 > 0n ? amount0 : amount1, amountOutUsdc: amount0 < 0n ? -amount0 : -amount1 };
}

/** Pay the supplier in USDC (HTS transfer, treasury signs). Returns Hedera tx id. */
export async function paySupplierUsdc(amountUsdc: bigint): Promise<string> {
  if (amountUsdc > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("amount too large");
  const client = roleClient("TREASURY");
  try {
    const tx = await new TransferTransaction()
      .addTokenTransfer(SS.usdc.id, need("TREASURY_ID"), -Number(amountUsdc))
      .addTokenTransfer(SS.usdc.id, need("SUPPLIER_ID"), Number(amountUsdc))
      .execute(client);
    await tx.getReceipt(client);
    return tx.transactionId.toString();
  } finally {
    client.close();
  }
}

/** Return HBAR (or, with `token`, that HTS token) pro rata to buyer shares, in one atomic multi-transfer. */
export async function refundLeftover(leftoverTinybar: bigint, buyerIds: string[], weights: bigint[], token?: string): Promise<string | null> {
  if (leftoverTinybar <= 0n) return null;
  if (token && leftoverTinybar > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("amount too large");
  const parts = allocate(leftoverTinybar, weights);
  const client = roleClient("TREASURY");
  try {
    const tx = new TransferTransaction();
    if (token) {
      tx.addTokenTransfer(token, need("TREASURY_ID"), -Number(leftoverTinybar));
      buyerIds.forEach((id, i) => tx.addTokenTransfer(token, id, Number(parts[i]!)));
    } else {
      tx.addHbarTransfer(need("TREASURY_ID"), Hbar.fromTinybars((-leftoverTinybar).toString()));
      buyerIds.forEach((id, i) => tx.addHbarTransfer(id, Hbar.fromTinybars(parts[i]!.toString())));
    }
    const resp = await tx.execute(client);
    await resp.getReceipt(client);
    return resp.transactionId.toString();
  } finally {
    client.close();
  }
}

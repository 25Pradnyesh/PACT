import { encodePacked, parseAbi, type Address } from "viem";
import { publicClient } from "./chain.js";

/** SaucerSwap V2 on Hedera testnet (ids verified 2026-12-05 via test-api.saucerswap.finance/v2/pools). */
export const SS = {
  quoterV2: "0x00000000000000000000000000000000001535b2" as Address, // 0.0.1390002
  swapRouter: "0x0000000000000000000000000000000000159398" as Address, // 0.0.1414040
  whbar: { id: "0.0.15058", evm: "0x0000000000000000000000000000000000003ad2" as Address, decimals: 8 },
  usdc: { id: "0.0.5449", evm: "0x0000000000000000000000000000000000001549" as Address, decimals: 6 }, // pool #91, deepest WHBAR/USDC
  fee: 3000,
} as const;

export const quoterAbi = parseAbi([
  "function quoteExactInput(bytes path, uint256 amountIn) returns (uint256 amountOut, uint160[] sqrtPriceX96AfterList, uint32[] initializedTicksCrossedList, uint256 gasEstimate)",
  "function quoteExactOutput(bytes path, uint256 amountOut) returns (uint256 amountIn, uint160[] sqrtPriceX96AfterList, uint32[] initializedTicksCrossedList, uint256 gasEstimate)",
]);

export const routerAbi = parseAbi([
  "struct ExactInputParams { bytes path; address recipient; uint256 deadline; uint256 amountIn; uint256 amountOutMinimum; }",
  "function exactInput(ExactInputParams params) payable returns (uint256 amountOut)",
  "function refundETH() payable",
  "function multicall(bytes[] data) payable returns (bytes[] results)",
]);

/** HBAR→USDC path (exact input). Output-quote paths are encoded reversed. */
export const pathIn = () => encodePacked(["address", "uint24", "address"], [SS.whbar.evm, SS.fee, SS.usdc.evm]);
export const pathOutReversed = () => encodePacked(["address", "uint24", "address"], [SS.usdc.evm, SS.fee, SS.whbar.evm]);

/** USDC out for `tinybarIn` HBAR (on-chain, read-only). */
export async function quoteHbarToUsdc(tinybarIn: bigint): Promise<bigint> {
  const { result } = await publicClient.simulateContract({ address: SS.quoterV2, abi: quoterAbi, functionName: "quoteExactInput", args: [pathIn(), tinybarIn] });
  return result[0];
}

/** HBAR (tinybar) needed to receive exactly `usdcOut`. */
export async function quoteHbarForUsdc(usdcOut: bigint): Promise<bigint> {
  const { result } = await publicClient.simulateContract({ address: SS.quoterV2, abi: quoterAbi, functionName: "quoteExactOutput", args: [pathOutReversed(), usdcOut] });
  return result[0];
}

import { TINYBAR_PER_HBAR } from "@pact/core";
import { SS, quoteHbarForUsdc, quoteHbarToUsdc } from "../lib/saucerswap.js";

/** G2 (quote half): live on-chain QuoterV2 quotes on the demo route. Swap half runs inside the treasury agent. */
export async function run(): Promise<void> {
  const out = await quoteHbarToUsdc(10n * TINYBAR_PER_HBAR);
  console.log(`10 HBAR → ${Number(out) / 10 ** SS.usdc.decimals} USDC (${SS.usdc.id})`);
  const need = await quoteHbarForUsdc(24_000_000n);
  console.log(`24 USDC ← ${Number(need) / 1e8} HBAR`);
  if (out <= 0n || need <= 0n) throw new Error("zero quote — no usable liquidity on route");
}

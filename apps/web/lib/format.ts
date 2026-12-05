import { TINYBAR_PER_HBAR, USDC_MICRO_PER_USDC } from "@pact/core";

/**
 * Format a bigint amount of tinybars (8 decimals) into a human-readable HBAR string.
 * Uses pure integer division/modulo — never JS floating point math.
 */
export function formatHbar(tinybars: bigint, maxFractionDigits = 2): string {
  const negative = tinybars < 0n;
  const abs = negative ? -tinybars : tinybars;
  const whole = abs / TINYBAR_PER_HBAR;
  const rem = abs % TINYBAR_PER_HBAR;

  const fracPadded = rem.toString().padStart(8, "0");
  const sliced = fracPadded.slice(0, maxFractionDigits).replace(/0+$/, "");
  const sign = negative ? "-" : "";

  if (sliced.length === 0) {
    return `${sign}${whole.toLocaleString("en-US")} HBAR`;
  }
  return `${sign}${whole.toLocaleString("en-US")}.${sliced} HBAR`;
}

/**
 * Format a bigint amount of USDC micro-units (6 decimals) into a human-readable USDC string.
 * Uses pure integer division/modulo — never JS floating point math.
 */
export function formatUsdc(microUsdc: bigint, fractionDigits = 2): string {
  const negative = microUsdc < 0n;
  const abs = negative ? -microUsdc : microUsdc;
  const whole = abs / USDC_MICRO_PER_USDC;
  const rem = abs % USDC_MICRO_PER_USDC;

  const fracPadded = rem.toString().padStart(6, "0").slice(0, fractionDigits);
  const sign = negative ? "-" : "";

  if (fractionDigits <= 0) {
    return `${sign}${whole.toLocaleString("en-US")} USDC`;
  }
  return `${sign}${whole.toLocaleString("en-US")}.${fracPadded} USDC`;
}

/**
 * Format a ledger amount according to its unit ("tinybar" | "usdc").
 */
export function formatAmount(amount: bigint, unit: "tinybar" | "usdc"): string {
  return unit === "tinybar" ? formatHbar(amount, 4) : formatUsdc(amount, 2);
}

/**
 * Format an epoch millisecond timestamp in deterministic UTC HH:MM:SS.
 */
export function formatUtcTime(tsMs: number): string {
  const d = new Date(tsMs);
  const hh = d.getUTCHours().toString().padStart(2, "0");
  const mm = d.getUTCMinutes().toString().padStart(2, "0");
  const ss = d.getUTCSeconds().toString().padStart(2, "0");
  return `${hh}:${mm}:${ss} UTC`;
}

/**
 * Truncate long EVM addresses or hashes for compact display.
 */
export function truncateHex(hex: string, head = 6, tail = 4): string {
  if (hex.length <= head + tail + 2) return hex;
  return `${hex.slice(0, head)}…${hex.slice(-tail)}`;
}

/**
 * Truncate any long identifier in the middle for compact register display.
 */
export function truncateMiddle(value: string, head = 12, tail = 8): string {
  return truncateHex(value, head, tail);
}

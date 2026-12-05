// OWNER: Codex (Task C1). Implement per PRD.md §5. Signature is fixed.
import type { Allocation } from "./types";

/**
 * Split `total` pro rata by `weights`. Floor each part, then hand out the
 * remainder 1 unit at a time starting from the lowest index. Parts always sum to total.
 * Throws on empty weights, negative values, or all-zero weights.
 */
export function allocate(total: bigint, weights: bigint[]): Allocation {
  if (weights.length === 0) {
    throw new Error("At least one weight is required");
  }
  if (total < 0n || weights.some((weight) => weight < 0n)) {
    throw new Error("Total and weights must be non-negative");
  }

  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0n);
  if (totalWeight === 0n) {
    throw new Error("At least one weight must be positive");
  }

  const parts = weights.map((weight) => (total * weight) / totalWeight);
  const remainder = total - parts.reduce((sum, part) => sum + part, 0n);
  return parts.map((part, index) => part + (BigInt(index) < remainder ? 1n : 0n));
}

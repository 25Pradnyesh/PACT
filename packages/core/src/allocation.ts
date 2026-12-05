// OWNER: Codex (Task C1). Implement per PRD.md §5. Signature is fixed.
import type { Allocation } from "./types.js";

/**
 * Split `total` pro rata by `weights`. Floor each part, then hand out the
 * remainder 1 unit at a time starting from the lowest index. Parts always sum to total.
 * Throws on empty weights, negative values, or all-zero weights.
 */
export function allocate(_total: bigint, _weights: bigint[]): Allocation {
  throw new Error("not implemented: allocate (Codex C1)");
}

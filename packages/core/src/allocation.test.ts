import { describe, expect, it } from "vitest";
import { allocate } from "./allocation";

describe("allocate", () => {
  it("assigns the remainder one unit at a time from the lowest index", () => {
    expect(allocate(11n, [1n, 1n, 2n])).toEqual([3n, 3n, 5n]);
    expect(allocate(1n, [0n, 1n, 1n])).toEqual([1n, 0n, 0n]);
  });

  it("supports a zero total and an exact split", () => {
    expect(allocate(0n, [1n, 0n, 2n])).toEqual([0n, 0n, 0n]);
    expect(allocate(12n, [1n, 0n, 2n])).toEqual([4n, 0n, 8n]);
  });

  it("preserves the total and the pro rata split across 256 deterministic cases", () => {
    let seed = 17n;
    const next = () => {
      seed = (1_664_525n * seed + 1_013_904_223n) % 4_294_967_296n;
      return seed;
    };

    for (let sample = 0; sample < 256; sample++) {
      const total = sample % 2 === 0 ? next() % 128n : next() * 10_000_000_000_000_000n;
      const weights = Array.from({ length: (sample % 16) + 1 }, (_, index) =>
        index === 0 ? (next() % 101n) + 1n : next() % 101n,
      );
      const totalWeight = weights.reduce((sum, weight) => sum + weight, 0n);
      const parts = allocate(total, weights);

      expect(parts).toHaveLength(weights.length);
      expect(parts.reduce((sum, part) => sum + part, 0n)).toBe(total);
      expect(parts.every((part, index) => {
        const floor = (total * weights[index]!) / totalWeight;
        return part === floor || part === floor + 1n;
      })).toBe(true);
    }
  });

  it.each([
    { label: "empty weights", total: 1n, weights: [] },
    { label: "negative total", total: -1n, weights: [1n] },
    { label: "negative weight", total: 1n, weights: [2n, -1n] },
    { label: "all-zero weights", total: 0n, weights: [0n, 0n] },
  ])("rejects $label", ({ total, weights }) => {
    expect(() => allocate(total, weights)).toThrow();
  });
});

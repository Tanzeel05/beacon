import { describe, it, expect } from "vitest";
import { fnv1a, hashToBucket, pickVariant, BUCKET_SPACE } from "@/lib/rules/bucket";

describe("fnv1a", () => {
  it("is deterministic for the same input", () => {
    expect(fnv1a("hello")).toBe(fnv1a("hello"));
  });

  it("produces different hashes for different inputs", () => {
    expect(fnv1a("hello")).not.toBe(fnv1a("world"));
  });

  it("always returns an unsigned 32-bit integer", () => {
    for (const input of ["", "a", "a very long string ".repeat(50)]) {
      const hash = fnv1a(input);
      expect(hash).toBeGreaterThanOrEqual(0);
      expect(hash).toBeLessThanOrEqual(0xffffffff);
    }
  });
});

describe("hashToBucket", () => {
  it("is stable for the same salt and subject", () => {
    const a = hashToBucket("flag-a:rule-1", "user-42");
    const b = hashToBucket("flag-a:rule-1", "user-42");
    expect(a).toBe(b);
  });

  it("is independent per salt for the same subject", () => {
    const a = hashToBucket("flag-a:rule-1", "user-42");
    const b = hashToBucket("flag-b:rule-1", "user-42");
    // Not guaranteed mathematically, but true for this salt/subject pair and
    // demonstrates rules bucket independently rather than sharing a bucket.
    expect(a).not.toBe(b);
  });

  it("stays within the bucket space", () => {
    for (let i = 0; i < 1000; i++) {
      const bucket = hashToBucket("salt", `subject-${i}`);
      expect(bucket).toBeGreaterThanOrEqual(0);
      expect(bucket).toBeLessThan(BUCKET_SPACE);
    }
  });

  it("distributes ~10000 subjects roughly uniformly across 2 buckets", () => {
    let countA = 0;
    const total = 10_000;
    for (let i = 0; i < total; i++) {
      const bucket = hashToBucket("uniformity-check", `subject-${i}`);
      if (bucket < BUCKET_SPACE / 2) countA++;
    }
    // Loose tolerance — this is a sanity check on distribution, not a
    // statistical uniformity test.
    expect(countA / total).toBeGreaterThan(0.45);
    expect(countA / total).toBeLessThan(0.55);
  });
});

describe("pickVariant", () => {
  it("picks the only variant in a single-slice rollout", () => {
    expect(pickVariant([{ variantKey: "on", weight: 100 }], 5000)).toBe("on");
  });

  it("respects weighted boundaries for a 50/50 split", () => {
    const rollout = [
      { variantKey: "control", weight: 50 },
      { variantKey: "treatment", weight: 50 },
    ];
    expect(pickVariant(rollout, 0)).toBe("control");
    expect(pickVariant(rollout, 4999)).toBe("control");
    expect(pickVariant(rollout, 5000)).toBe("treatment");
    expect(pickVariant(rollout, 9999)).toBe("treatment");
  });

  it("normalizes weights that don't sum to 100", () => {
    const rollout = [
      { variantKey: "control", weight: 1 },
      { variantKey: "treatment", weight: 3 },
    ];
    // 25% control / 75% treatment
    expect(pickVariant(rollout, 2000)).toBe("control");
    expect(pickVariant(rollout, 3000)).toBe("treatment");
  });

  it("falls back to the first variant when all weights are zero", () => {
    const rollout = [
      { variantKey: "a", weight: 0 },
      { variantKey: "b", weight: 0 },
    ];
    expect(pickVariant(rollout, 5000)).toBe("a");
  });
});

import { describe, it, expect } from "vitest";
import { sampleRatioMismatchTest } from "@/lib/stats/srm";

describe("sampleRatioMismatchTest", () => {
  it("reports no mismatch for a near-perfect 50/50 split", () => {
    const result = sampleRatioMismatchTest([5012, 4988], [1, 1]);
    expect(result.isMismatched).toBe(false);
    expect(result.pValue).toBeGreaterThan(0.001);
  });

  it("flags a severe mismatch on an intended 50/50 split that actually lands 60/40", () => {
    // 10,000 total exposures: 6,000 vs 4,000 against an expected 50/50 split
    // is a textbook SRM case — way outside natural sampling variance.
    const result = sampleRatioMismatchTest([6000, 4000], [1, 1]);
    expect(result.isMismatched).toBe(true);
    expect(result.pValue).toBeLessThan(0.001);
  });

  it("respects unequal expected weights (e.g. a 90/10 holdout)", () => {
    const result = sampleRatioMismatchTest([9005, 995], [90, 10]);
    expect(result.isMismatched).toBe(false);
  });

  it("flags mismatch against unequal expected weights when actual skews further", () => {
    const result = sampleRatioMismatchTest([8000, 2000], [90, 10]);
    expect(result.isMismatched).toBe(true);
  });

  it("throws on mismatched array lengths", () => {
    expect(() => sampleRatioMismatchTest([1, 2, 3], [1, 1])).toThrow();
  });
});

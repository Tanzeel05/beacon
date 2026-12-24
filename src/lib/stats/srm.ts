import { chiSquarePValue } from "./chiSquare";

export type SrmResult = {
  chiSquare: number;
  degreesOfFreedom: number;
  pValue: number;
  /**
   * Industry-standard threshold (popularized by Microsoft's experimentation
   * platform writeups): p < 0.001 is treated as a reliable sign that traffic
   * split is broken, not natural variance — much stricter than the usual
   * 0.05 because SRM checks run on every single experiment and a 5%
   * false-positive rate would make most experiments falsely flagged.
   */
  isMismatched: boolean;
};

/**
 * Sample Ratio Mismatch check: a chi-square goodness-of-fit test comparing
 * observed per-variant exposure counts against the allocation the experiment
 * was configured with. A significant mismatch usually means a bug in the
 * assignment/redirect path, bot traffic skewing one arm, or a caching layer
 * serving one variant more than intended — and it invalidates the headline
 * result even if the z-test looks "significant", so this is checked first.
 */
export function sampleRatioMismatchTest(
  observedCounts: number[],
  expectedWeights: number[]
): SrmResult {
  if (observedCounts.length !== expectedWeights.length || observedCounts.length < 2) {
    throw new RangeError("sampleRatioMismatchTest: need matching counts/weights for 2+ variants");
  }

  const totalObserved = observedCounts.reduce((sum, n) => sum + n, 0);
  const totalWeight = expectedWeights.reduce((sum, w) => sum + w, 0);

  const chiSquare = observedCounts.reduce((sum, observed, i) => {
    const expected = (expectedWeights[i] / totalWeight) * totalObserved;
    if (expected === 0) return sum;
    return sum + (observed - expected) ** 2 / expected;
  }, 0);

  const degreesOfFreedom = observedCounts.length - 1;
  const pValue = chiSquarePValue(chiSquare, degreesOfFreedom);

  return {
    chiSquare,
    degreesOfFreedom,
    pValue,
    isMismatched: pValue < 0.001,
  };
}

import { describe, it, expect } from "vitest";
import { twoProportionZTest } from "@/lib/stats/zTest";
import { normalCdf, normalQuantile, erf } from "@/lib/stats/normal";

describe("normal distribution helpers", () => {
  it("erf(0) is 0 and erf is odd", () => {
    expect(erf(0)).toBeCloseTo(0, 6);
    expect(erf(1)).toBeCloseTo(-erf(-1), 6);
  });

  it("normalCdf(0) is 0.5", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
  });

  it("normalCdf(1.959963984540054) is ~0.975 (two-tailed 95% boundary)", () => {
    expect(normalCdf(1.959963984540054)).toBeCloseTo(0.975, 4);
  });

  it("normalQuantile is the inverse of normalCdf", () => {
    for (const p of [0.01, 0.1, 0.5, 0.9, 0.99]) {
      const z = normalQuantile(p);
      expect(normalCdf(z)).toBeCloseTo(p, 4);
    }
  });
});

describe("twoProportionZTest", () => {
  it("reports no significant difference for identical conversion rates", () => {
    const result = twoProportionZTest(
      { exposures: 1000, conversions: 100 },
      { exposures: 1000, conversions: 100 }
    );
    expect(result.significant).toBe(false);
    expect(result.diff).toBeCloseTo(0, 10);
    expect(result.pValue).toBeCloseTo(1, 6);
  });

  it("detects a clearly significant lift with a large sample", () => {
    const result = twoProportionZTest(
      { exposures: 10_000, conversions: 800 }, // 8%
      { exposures: 10_000, conversions: 960 } // 9.6%, +20% relative
    );
    expect(result.significant).toBe(true);
    expect(result.pValue).toBeLessThan(0.05);
    expect(result.diff).toBeCloseTo(0.016, 3);
    expect(result.ci95[0]).toBeLessThan(result.diff);
    expect(result.ci95[1]).toBeGreaterThan(result.diff);
  });

  it("does not flag significance for a small sample with a noisy small difference", () => {
    const result = twoProportionZTest(
      { exposures: 50, conversions: 5 },
      { exposures: 50, conversions: 6 }
    );
    expect(result.significant).toBe(false);
  });

  it("CI excludes zero exactly when the result is significant", () => {
    const significant = twoProportionZTest(
      { exposures: 10_000, conversions: 800 },
      { exposures: 10_000, conversions: 960 }
    );
    expect(significant.ci95[0]).toBeGreaterThan(0);

    const notSignificant = twoProportionZTest(
      { exposures: 1000, conversions: 100 },
      { exposures: 1000, conversions: 105 }
    );
    expect(notSignificant.ci95[0]).toBeLessThan(0);
    expect(notSignificant.ci95[1]).toBeGreaterThan(0);
  });
});

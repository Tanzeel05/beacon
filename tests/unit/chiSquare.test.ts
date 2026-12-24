import { describe, it, expect } from "vitest";
import { chiSquareCdf, chiSquarePValue } from "@/lib/stats/chiSquare";

// Reference values from standard chi-square critical value tables.
describe("chiSquarePValue", () => {
  it("matches the df=1 critical value for p=0.05 (chi2=3.841)", () => {
    expect(chiSquarePValue(3.841, 1)).toBeCloseTo(0.05, 2);
  });

  it("matches the df=1 critical value for p=0.01 (chi2=6.635)", () => {
    expect(chiSquarePValue(6.635, 1)).toBeCloseTo(0.01, 2);
  });

  it("matches the df=1 critical value for p=0.001 (chi2=10.828)", () => {
    expect(chiSquarePValue(10.828, 1)).toBeCloseTo(0.001, 2);
  });

  it("matches the df=2 critical value for p=0.05 (chi2=5.991)", () => {
    expect(chiSquarePValue(5.991, 2)).toBeCloseTo(0.05, 2);
  });

  it("matches the df=3 critical value for p=0.05 (chi2=7.815)", () => {
    expect(chiSquarePValue(7.815, 3)).toBeCloseTo(0.05, 2);
  });

  it("returns 1 at x=0 and approaches 0 for large x", () => {
    expect(chiSquarePValue(0, 1)).toBeCloseTo(1, 10);
    expect(chiSquarePValue(100, 1)).toBeLessThan(1e-10);
  });
});

describe("chiSquareCdf", () => {
  it("is 0 for non-positive x", () => {
    expect(chiSquareCdf(0, 5)).toBe(0);
    expect(chiSquareCdf(-1, 5)).toBe(0);
  });

  it("is monotonically increasing in x", () => {
    const values = [1, 2, 3, 4, 5].map((x) => chiSquareCdf(x, 4));
    for (let i = 1; i < values.length; i++) {
      expect(values[i]).toBeGreaterThan(values[i - 1]);
    }
  });
});

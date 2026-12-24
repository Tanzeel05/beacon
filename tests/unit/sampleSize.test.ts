import { describe, it, expect } from "vitest";
import { requiredSampleSizePerVariant } from "@/lib/stats/sampleSize";

describe("requiredSampleSizePerVariant", () => {
  it("requires more samples to detect smaller effects", () => {
    const bigEffect = requiredSampleSizePerVariant({ baselineRate: 0.1, minimumDetectableEffect: 0.2 });
    const smallEffect = requiredSampleSizePerVariant({ baselineRate: 0.1, minimumDetectableEffect: 0.05 });
    expect(smallEffect).toBeGreaterThan(bigEffect);
  });

  it("requires more samples for higher power", () => {
    const standardPower = requiredSampleSizePerVariant({
      baselineRate: 0.1,
      minimumDetectableEffect: 0.1,
      power: 0.8,
    });
    const highPower = requiredSampleSizePerVariant({
      baselineRate: 0.1,
      minimumDetectableEffect: 0.1,
      power: 0.95,
    });
    expect(highPower).toBeGreaterThan(standardPower);
  });

  it("produces a sane order-of-magnitude result for a typical web experiment", () => {
    // 8% baseline, detect a 10% relative lift at 80% power — classic
    // textbook inputs that should land in the low tens of thousands.
    const n = requiredSampleSizePerVariant({ baselineRate: 0.08, minimumDetectableEffect: 0.1 });
    expect(n).toBeGreaterThan(10_000);
    expect(n).toBeLessThan(60_000);
  });
});

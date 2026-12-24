import { normalQuantile } from "./normal";

export type SampleSizeInput = {
  /** Estimated baseline conversion rate, e.g. 0.08 for 8%. */
  baselineRate: number;
  /** Minimum detectable *relative* lift, e.g. 0.1 for a 10% relative improvement. */
  minimumDetectableEffect: number;
  /** Default 0.05 (two-tailed). */
  alpha?: number;
  /** Default 0.8 (80% power). */
  power?: number;
};

/**
 * Required sample size *per variant* for a two-sample proportion test,
 * using the standard closed-form normal-approximation formula. This is a
 * planning estimate shown before an experiment starts, not something
 * computed from live data.
 */
export function requiredSampleSizePerVariant(input: SampleSizeInput): number {
  const alpha = input.alpha ?? 0.05;
  const power = input.power ?? 0.8;

  const p1 = input.baselineRate;
  const p2 = p1 * (1 + input.minimumDetectableEffect);

  const zAlpha = normalQuantile(1 - alpha / 2);
  const zBeta = normalQuantile(power);

  const pooled = (p1 + p2) / 2;
  const numerator =
    zAlpha * Math.sqrt(2 * pooled * (1 - pooled)) + zBeta * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2));

  const n = (numerator / (p2 - p1)) ** 2;
  return Math.ceil(n);
}

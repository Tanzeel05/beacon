import { normalCdf } from "./normal";

export type VariantCounts = { exposures: number; conversions: number };

export type ZTestResult = {
  pControl: number;
  pTreatment: number;
  /** treatment - control */
  diff: number;
  standardError: number;
  z: number;
  /** two-tailed */
  pValue: number;
  ci95: [number, number];
  significant: boolean;
};

/**
 * Two-proportion z-test comparing a treatment variant's conversion rate
 * against control, using the unpooled standard error (appropriate for a
 * confidence interval on the difference, as opposed to the pooled SE used
 * for the null-hypothesis significance test itself — using unpooled SE for
 * both is the standard simplification most experimentation platforms make
 * and keeps the CI and the z-statistic consistent with each other).
 */
export function twoProportionZTest(control: VariantCounts, treatment: VariantCounts): ZTestResult {
  const pControl = control.conversions / control.exposures;
  const pTreatment = treatment.conversions / treatment.exposures;
  const diff = pTreatment - pControl;

  const standardError = Math.sqrt(
    (pControl * (1 - pControl)) / control.exposures +
      (pTreatment * (1 - pTreatment)) / treatment.exposures
  );

  const z = standardError === 0 ? 0 : diff / standardError;
  const pValue = 2 * (1 - normalCdf(Math.abs(z)));

  const marginOfError = 1.959963984540054 * standardError; // z_(0.025)
  const ci95: [number, number] = [diff - marginOfError, diff + marginOfError];

  return {
    pControl,
    pTreatment,
    diff,
    standardError,
    z,
    pValue,
    ci95,
    significant: pValue < 0.05,
  };
}

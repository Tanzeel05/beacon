import { regularizedLowerIncompleteGamma } from "./gamma";

/** CDF of the chi-square distribution with `df` degrees of freedom at `x`. */
export function chiSquareCdf(x: number, df: number): number {
  if (x <= 0) return 0;
  return regularizedLowerIncompleteGamma(df / 2, x / 2);
}

/** Upper-tail p-value: P(X >= x) for X ~ chi-square(df). */
export function chiSquarePValue(x: number, df: number): number {
  return 1 - chiSquareCdf(x, df);
}

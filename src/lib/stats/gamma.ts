/**
 * Lanczos approximation of ln(Gamma(x)) (g=7, n=9 coefficients) and the
 * regularized lower incomplete gamma function P(a, x), implemented via the
 * classic Numerical Recipes split (series expansion for x < a+1, continued
 * fraction for x >= a+1). These are the two primitives the chi-square CDF
 * needs and neither has a native JS implementation.
 */

const LANCZOS_G = 7;
const LANCZOS_COEFFICIENTS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028,
  771.32342877765313, -176.61502916214059, 12.507343278686905,
  -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];

export function lnGamma(x: number): number {
  if (x < 0.5) {
    // Reflection formula for x < 0.5 to keep the Lanczos series well-conditioned.
    return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
  }

  const xm1 = x - 1;
  let a = LANCZOS_COEFFICIENTS[0];
  const t = xm1 + LANCZOS_G + 0.5;
  for (let i = 1; i < LANCZOS_G + 2; i++) {
    a += LANCZOS_COEFFICIENTS[i] / (xm1 + i);
  }
  return 0.5 * Math.log(2 * Math.PI) + (xm1 + 0.5) * Math.log(t) - t + Math.log(a);
}

const MAX_ITERATIONS = 200;
const EPSILON = 1e-14;
const FPMIN = 1e-300;

function gammaSeries(a: number, x: number): number {
  let sum = 1 / a;
  let term = sum;
  let n = a;
  for (let i = 0; i < MAX_ITERATIONS; i++) {
    n += 1;
    term *= x / n;
    sum += term;
    if (Math.abs(term) < Math.abs(sum) * EPSILON) break;
  }
  return sum * Math.exp(-x + a * Math.log(x) - lnGamma(a));
}

function gammaContinuedFraction(a: number, x: number): number {
  let b = x + 1 - a;
  let c = 1 / FPMIN;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= MAX_ITERATIONS; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = b + an / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < EPSILON) break;
  }
  const q = Math.exp(-x + a * Math.log(x) - lnGamma(a)) * h;
  return 1 - q;
}

/** Regularized lower incomplete gamma function P(a, x), for a > 0, x >= 0. */
export function regularizedLowerIncompleteGamma(a: number, x: number): number {
  if (x < 0 || a <= 0) throw new RangeError("regularizedLowerIncompleteGamma: invalid domain");
  if (x === 0) return 0;
  return x < a + 1 ? gammaSeries(a, x) : gammaContinuedFraction(a, x);
}

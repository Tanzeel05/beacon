/**
 * Deterministic hash-based bucketing, the same technique LaunchDarkly/GrowthBook
 * use for percentage rollouts: hash(salt + ":" + subjectKey) is stable, so a
 * given subject always lands in the same bucket for a given salt — no state
 * needs to be stored per-subject, and rollouts can be resized without
 * reshuffling subjects already in the smaller slice.
 *
 * FNV-1a (32-bit) — fast, dependency-free, good avalanche behavior for this
 * use case (we only need uniform distribution across 10000 buckets, not
 * cryptographic security).
 */
const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

export function fnv1a(input: string): number {
  let hash = FNV_OFFSET_BASIS;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME);
  }
  // Force unsigned 32-bit.
  return hash >>> 0;
}

export const BUCKET_SPACE = 10_000;

/** Returns a stable integer in [0, BUCKET_SPACE) for (salt, subjectKey). */
export function hashToBucket(salt: string, subjectKey: string): number {
  return fnv1a(`${salt}:${subjectKey}`) % BUCKET_SPACE;
}

/**
 * Picks a variant from a weighted rollout for a given bucket. Weights are
 * normalized internally so callers can pass e.g. [{a: 1}, {b: 1}] or
 * [{a: 50}, {b: 50}] interchangeably. Slices are walked in array order, so
 * changing weights shifts bucket boundaries deterministically rather than
 * reassigning at random — subjects near a boundary may flip, which is an
 * inherent, accepted property of weight changes (not a bug).
 */
export function pickVariant(
  rollout: { variantKey: string; weight: number }[],
  bucket: number
): string | undefined {
  const totalWeight = rollout.reduce((sum, slice) => sum + Math.max(slice.weight, 0), 0);
  if (totalWeight <= 0) return rollout[0]?.variantKey;

  const target = (bucket / BUCKET_SPACE) * totalWeight;
  let cumulative = 0;
  for (const slice of rollout) {
    cumulative += Math.max(slice.weight, 0);
    if (target < cumulative) return slice.variantKey;
  }
  return rollout[rollout.length - 1]?.variantKey;
}

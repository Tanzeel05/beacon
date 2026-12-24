import { hashToBucket, pickVariant } from "./bucket";
import { matchesAllConditions } from "./conditions";
import type { EvalContext, EvalResult, FlagStateInput, TargetingRuleInput } from "./types";

/**
 * Evaluates a flag for a single subject. Deterministic: the same
 * (flagKey, state, rules, context) always produces the same result, which is
 * what makes this safe to run both server-side and inside the SDK's local
 * cache without the two ever disagreeing.
 *
 * Order of precedence: flag off -> offVariant. Otherwise, rules are checked
 * in ascending `order`; the first whose conditions all match wins and its
 * rollout decides the variant via a bucket salted with the rule id (so
 * different rules bucket the same subject independently). No rule matches ->
 * defaultVariant.
 */
export function evaluateFlag(
  flagKey: string,
  state: FlagStateInput,
  rules: TargetingRuleInput[],
  context: EvalContext
): EvalResult {
  if (!state.enabled) {
    return { variantKey: state.offVariantKey, reason: "FLAG_DISABLED" };
  }

  const ordered = [...rules].sort((a, b) => a.order - b.order);
  for (const rule of ordered) {
    if (!matchesAllConditions(rule.conditions, context)) continue;

    const bucket = hashToBucket(`${flagKey}:${rule.id}`, context.subjectKey);
    const variantKey = pickVariant(rule.rollout, bucket) ?? state.defaultVariantKey;
    return { variantKey, reason: "RULE_MATCH", ruleId: rule.id };
  }

  return { variantKey: state.defaultVariantKey, reason: "FALLTHROUGH" };
}

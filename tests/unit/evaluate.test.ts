import { describe, it, expect } from "vitest";
import { evaluateFlag } from "@/lib/rules/evaluate";
import type { FlagStateInput, TargetingRuleInput } from "@/lib/rules/types";

const baseState: FlagStateInput = {
  enabled: true,
  defaultVariantKey: "false",
  offVariantKey: "false",
};

describe("evaluateFlag", () => {
  it("returns the off variant when the flag is disabled, ignoring rules", () => {
    const rules: TargetingRuleInput[] = [
      { id: "r1", order: 0, conditions: [], rollout: [{ variantKey: "true", weight: 100 }] },
    ];
    const result = evaluateFlag("my-flag", { ...baseState, enabled: false }, rules, {
      subjectKey: "user-1",
    });
    expect(result).toEqual({ variantKey: "false", reason: "FLAG_DISABLED" });
  });

  it("falls through to the default variant with no matching rules", () => {
    const result = evaluateFlag("my-flag", baseState, [], { subjectKey: "user-1" });
    expect(result).toEqual({ variantKey: "false", reason: "FALLTHROUGH" });
  });

  it("matches a rule with an attribute condition and applies its rollout", () => {
    const rules: TargetingRuleInput[] = [
      {
        id: "beta-users",
        order: 0,
        conditions: [{ attribute: "plan", operator: "equals", value: "beta" }],
        rollout: [{ variantKey: "true", weight: 100 }],
      },
    ];
    const match = evaluateFlag("my-flag", baseState, rules, {
      subjectKey: "user-1",
      attributes: { plan: "beta" },
    });
    expect(match).toEqual({ variantKey: "true", reason: "RULE_MATCH", ruleId: "beta-users" });

    const noMatch = evaluateFlag("my-flag", baseState, rules, {
      subjectKey: "user-2",
      attributes: { plan: "free" },
    });
    expect(noMatch.reason).toBe("FALLTHROUGH");
  });

  it("evaluates rules in ascending order and stops at the first match", () => {
    const rules: TargetingRuleInput[] = [
      {
        id: "second",
        order: 1,
        conditions: [],
        rollout: [{ variantKey: "true", weight: 100 }],
      },
      {
        id: "first",
        order: 0,
        conditions: [{ attribute: "plan", operator: "equals", value: "beta" }],
        rollout: [{ variantKey: "true", weight: 100 }],
      },
    ];
    const result = evaluateFlag("my-flag", baseState, rules, {
      subjectKey: "user-1",
      attributes: { plan: "pro" },
    });
    // "first" (order 0) doesn't match plan=pro, so it falls through to
    // "second" (order 1), which has no conditions.
    expect(result).toEqual({ variantKey: "true", reason: "RULE_MATCH", ruleId: "second" });
  });

  it("is deterministic across repeated evaluations for the same subject", () => {
    const rules: TargetingRuleInput[] = [
      {
        id: "half-rollout",
        order: 0,
        conditions: [],
        rollout: [
          { variantKey: "true", weight: 50 },
          { variantKey: "false", weight: 50 },
        ],
      },
    ];
    const results = Array.from({ length: 10 }, () =>
      evaluateFlag("my-flag", baseState, rules, { subjectKey: "consistent-user" })
    );
    expect(new Set(results.map((r) => r.variantKey)).size).toBe(1);
  });

  it("splits traffic roughly according to weighted rollout across many subjects", () => {
    const rules: TargetingRuleInput[] = [
      {
        id: "half-rollout",
        order: 0,
        conditions: [],
        rollout: [
          { variantKey: "true", weight: 50 },
          { variantKey: "false", weight: 50 },
        ],
      },
    ];
    let trueCount = 0;
    const total = 5000;
    for (let i = 0; i < total; i++) {
      const result = evaluateFlag("my-flag", baseState, rules, { subjectKey: `user-${i}` });
      if (result.variantKey === "true") trueCount++;
    }
    expect(trueCount / total).toBeGreaterThan(0.45);
    expect(trueCount / total).toBeLessThan(0.55);
  });
});

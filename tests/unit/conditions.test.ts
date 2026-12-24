import { describe, it, expect } from "vitest";
import { matchesCondition, matchesAllConditions } from "@/lib/rules/conditions";
import type { EvalContext } from "@/lib/rules/types";

const ctx: EvalContext = {
  subjectKey: "user-1",
  attributes: { plan: "pro", country: "PK", age: 25, tags: ["beta", "vip"] },
};

describe("matchesCondition", () => {
  it("equals / notEquals", () => {
    expect(matchesCondition({ attribute: "plan", operator: "equals", value: "pro" }, ctx)).toBe(true);
    expect(matchesCondition({ attribute: "plan", operator: "notEquals", value: "pro" }, ctx)).toBe(false);
  });

  it("in / notIn", () => {
    expect(matchesCondition({ attribute: "country", operator: "in", value: ["PK", "US"] }, ctx)).toBe(true);
    expect(matchesCondition({ attribute: "country", operator: "notIn", value: ["PK", "US"] }, ctx)).toBe(false);
  });

  it("contains on array attributes", () => {
    expect(matchesCondition({ attribute: "tags", operator: "contains", value: "beta" }, ctx)).toBe(true);
    expect(matchesCondition({ attribute: "tags", operator: "contains", value: "gamma" }, ctx)).toBe(false);
  });

  it("greaterThan / lessThan on numeric attributes", () => {
    expect(matchesCondition({ attribute: "age", operator: "greaterThan", value: 18 }, ctx)).toBe(true);
    expect(matchesCondition({ attribute: "age", operator: "lessThan", value: 18 }, ctx)).toBe(false);
  });

  it("returns false for missing attributes rather than throwing", () => {
    expect(matchesCondition({ attribute: "missing", operator: "equals", value: "x" }, ctx)).toBe(false);
  });

  it("supports the special subjectKey attribute", () => {
    expect(matchesCondition({ attribute: "subjectKey", operator: "equals", value: "user-1" }, ctx)).toBe(true);
  });
});

describe("matchesAllConditions", () => {
  it("treats an empty condition list as a catch-all match", () => {
    expect(matchesAllConditions([], ctx)).toBe(true);
  });

  it("ANDs multiple conditions", () => {
    const conditions = [
      { attribute: "plan", operator: "equals" as const, value: "pro" },
      { attribute: "country", operator: "equals" as const, value: "PK" },
    ];
    expect(matchesAllConditions(conditions, ctx)).toBe(true);
    expect(
      matchesAllConditions([...conditions, { attribute: "country", operator: "equals" as const, value: "US" }], ctx)
    ).toBe(false);
  });
});

import type { Condition, EvalContext } from "./types";

function getAttribute(ctx: EvalContext, attribute: string) {
  if (attribute === "subjectKey") return ctx.subjectKey;
  return ctx.attributes?.[attribute];
}

/** Evaluates a single condition against a context. Pure, no I/O. */
export function matchesCondition(condition: Condition, ctx: EvalContext): boolean {
  const actual = getAttribute(ctx, condition.attribute);
  if (actual === undefined) return false;

  switch (condition.operator) {
    case "equals":
      return actual === condition.value;
    case "notEquals":
      return actual !== condition.value;
    case "in":
      return Array.isArray(condition.value) && condition.value.includes(String(actual));
    case "notIn":
      return Array.isArray(condition.value) && !condition.value.includes(String(actual));
    case "contains":
      return Array.isArray(actual)
        ? actual.includes(String(condition.value))
        : String(actual).includes(String(condition.value));
    case "greaterThan":
      return Number(actual) > Number(condition.value);
    case "lessThan":
      return Number(actual) < Number(condition.value);
    default:
      return false;
  }
}

/** Empty condition list is an intentional catch-all, matching everyone. */
export function matchesAllConditions(conditions: Condition[], ctx: EvalContext): boolean {
  return conditions.every((condition) => matchesCondition(condition, ctx));
}

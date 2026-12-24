/** Request-time context an SDK consumer passes in to evaluate a flag. */
export type EvalContext = {
  subjectKey: string;
  attributes?: Record<string, string | number | boolean | string[] | undefined>;
};

export type ConditionOperator =
  | "equals"
  | "notEquals"
  | "in"
  | "notIn"
  | "contains"
  | "greaterThan"
  | "lessThan";

export type Condition = {
  attribute: string;
  operator: ConditionOperator;
  /** string/number/boolean for scalar ops, string[] for in/notIn/contains */
  value: string | number | boolean | string[];
};

export type RolloutSlice = {
  variantKey: string;
  /** Relative weight. Need not sum to 100 — normalized at evaluation time. */
  weight: number;
};

export type TargetingRuleInput = {
  id: string;
  order: number;
  conditions: Condition[];
  rollout: RolloutSlice[];
};

export type FlagStateInput = {
  enabled: boolean;
  defaultVariantKey: string;
  offVariantKey: string;
};

export type EvalReason =
  | "FLAG_DISABLED"
  | "RULE_MATCH"
  | "FALLTHROUGH"
  | "FLAG_NOT_FOUND";

export type EvalResult = {
  variantKey: string;
  reason: EvalReason;
  ruleId?: string;
};

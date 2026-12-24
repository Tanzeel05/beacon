import { z } from "zod";

export const signupSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(80),
  email: z.email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const conditionSchema = z.object({
  attribute: z.string().min(1).max(60),
  operator: z.enum(["equals", "notEquals", "in", "notIn", "contains", "greaterThan", "lessThan"]),
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]),
});

export const rolloutSliceSchema = z.object({
  variantKey: z.string().min(1),
  weight: z.number().min(0),
});

export const createProjectSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().min(1, "Project name is required").max(100),
});

export const createFlagSchema = z.object({
  projectId: z.string().min(1),
  key: z
    .string()
    .min(1, "Key is required")
    .max(60)
    .regex(/^[a-z0-9][a-z0-9-_]*$/, "Use lowercase letters, numbers, - and _ only"),
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500).optional(),
  type: z.enum(["BOOLEAN", "STRING", "NUMBER", "JSON"]).default("BOOLEAN"),
});

export const updateFlagStateSchema = z.object({
  flagId: z.string().min(1),
  environmentId: z.string().min(1),
  enabled: z.boolean(),
});

export const saveTargetingRuleSchema = z.object({
  id: z.string().optional(),
  flagId: z.string().min(1),
  environmentId: z.string().min(1),
  order: z.number().int().min(0),
  description: z.string().max(200).optional().nullish(),
  conditions: z.array(conditionSchema),
  rollout: z.array(rolloutSliceSchema).min(1),
});

export const reorderRulesSchema = z.object({
  flagId: z.string().min(1),
  environmentId: z.string().min(1),
  orderedRuleIds: z.array(z.string().min(1)),
});

export const createApiKeySchema = z.object({
  environmentId: z.string().min(1),
  name: z.string().min(1).max(60),
});

export const createExperimentSchema = z.object({
  projectId: z.string().min(1),
  flagId: z.string().min(1),
  environmentId: z.string().min(1),
  name: z.string().min(1).max(100),
  hypothesis: z.string().max(1000).optional().nullish(),
  variantKeys: z.array(z.string().min(1)).min(2),
  primaryMetricKey: z.string().min(1).max(60),
  primaryMetricName: z.string().min(1).max(100),
});

export const naturalLanguageRuleSchema = z.object({
  flagId: z.string().min(1),
  prompt: z.string().min(1).max(500),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

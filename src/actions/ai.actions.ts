"use server";

import { requireUserId, assertFlagAccess } from "@/lib/authz";
import { naturalLanguageRuleSchema } from "@/lib/validations";
import { parseTargetingRule } from "@/lib/ai/targetingAssistant";
import { summarizeExperiment } from "@/lib/ai/experimentSummary";
import { getExperimentResults } from "@/actions/experiment.actions";

export async function parseTargetingRuleAction(input: unknown) {
  const userId = await requireUserId();
  const parsed = naturalLanguageRuleSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input", result: undefined };
  }

  await assertFlagAccess(parsed.data.flagId, userId);
  const result = await parseTargetingRule(parsed.data.prompt);
  return { error: undefined, result };
}

export async function getExperimentSummaryAction(experimentId: string) {
  const results = await getExperimentResults(experimentId);
  return summarizeExperiment(results);
}

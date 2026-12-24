"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId, assertFlagAccess } from "@/lib/authz";
import { saveTargetingRuleSchema, reorderRulesSchema } from "@/lib/validations";
import { publishFlagChange } from "@/lib/redis";
import type { ActionResult } from "./auth.actions";

export async function saveTargetingRuleAction(input: unknown): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = saveTargetingRuleSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const flag = await assertFlagAccess(parsed.data.flagId, userId);
  const { id, flagId, environmentId, order, description, conditions, rollout } = parsed.data;

  const rule = id
    ? await prisma.targetingRule.update({
        where: { id },
        data: { order, description, conditions, rollout },
      })
    : await prisma.targetingRule.create({
        data: { flagId, environmentId, order, description, conditions, rollout },
      });

  await prisma.auditLogEntry.create({
    data: {
      projectId: flag.projectId,
      environmentId,
      userId,
      entityType: "TargetingRule",
      entityId: rule.id,
      action: id ? "UPDATED" : "CREATED",
      diff: { description, conditions, rollout },
    },
  });

  await publishFlagChange(environmentId, { type: "RULES_CHANGED", flagKey: flag.key });
  revalidatePath(`/projects/${flag.projectId}`);
  return {};
}

export async function deleteTargetingRuleAction(ruleId: string): Promise<ActionResult> {
  const userId = await requireUserId();
  const rule = await prisma.targetingRule.findUniqueOrThrow({ where: { id: ruleId } });
  const flag = await assertFlagAccess(rule.flagId, userId);

  await prisma.targetingRule.delete({ where: { id: ruleId } });

  await prisma.auditLogEntry.create({
    data: {
      projectId: flag.projectId,
      environmentId: rule.environmentId,
      userId,
      entityType: "TargetingRule",
      entityId: ruleId,
      action: "DELETED",
      diff: {},
    },
  });

  await publishFlagChange(rule.environmentId, { type: "RULES_CHANGED", flagKey: flag.key });
  revalidatePath(`/projects/${flag.projectId}`);
  return {};
}

export async function reorderRulesAction(input: unknown): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = reorderRulesSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const flag = await assertFlagAccess(parsed.data.flagId, userId);

  await prisma.$transaction(
    parsed.data.orderedRuleIds.map((ruleId, index) =>
      prisma.targetingRule.update({ where: { id: ruleId }, data: { order: index } })
    )
  );

  await publishFlagChange(parsed.data.environmentId, { type: "RULES_CHANGED", flagKey: flag.key });
  revalidatePath(`/projects/${flag.projectId}`);
  return {};
}

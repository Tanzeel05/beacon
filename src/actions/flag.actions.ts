"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUserId, assertProjectAccess, assertFlagAccess } from "@/lib/authz";
import { createFlagSchema, updateFlagStateSchema } from "@/lib/validations";
import { publishFlagChange } from "@/lib/redis";
import type { ActionResult } from "./auth.actions";

export async function createFlagAction(input: unknown): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = createFlagSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const project = await assertProjectAccess(parsed.data.projectId, userId);
  const environments = await prisma.environment.findMany({ where: { projectId: project.id } });

  const existing = await prisma.featureFlag.findUnique({
    where: { projectId_key: { projectId: project.id, key: parsed.data.key } },
  });
  if (existing) return { error: `A flag with key "${parsed.data.key}" already exists.` };

  const defaultVariants =
    parsed.data.type === "BOOLEAN"
      ? [
          { key: "true", value: true as const },
          { key: "false", value: false as const },
        ]
      : [{ key: "default", value: Prisma.JsonNull }];

  const flag = await prisma.featureFlag.create({
    data: {
      projectId: project.id,
      key: parsed.data.key,
      name: parsed.data.name,
      description: parsed.data.description,
      type: parsed.data.type,
      variants: { create: defaultVariants },
      states: {
        create: environments.map((env) => ({
          environmentId: env.id,
          enabled: false,
          defaultVariantKey: defaultVariants[defaultVariants.length - 1].key,
          offVariantKey: defaultVariants[defaultVariants.length - 1].key,
        })),
      },
    },
  });

  await prisma.auditLogEntry.create({
    data: {
      projectId: project.id,
      userId,
      entityType: "FeatureFlag",
      entityId: flag.id,
      action: "CREATED",
      diff: { key: flag.key, name: flag.name, type: flag.type },
    },
  });

  revalidatePath(`/projects/${project.id}`);
  return {};
}

export async function getFlagHeader(flagId: string) {
  const userId = await requireUserId();
  const flag = await assertFlagAccess(flagId, userId);
  const environments = await prisma.environment.findMany({
    where: { projectId: flag.projectId },
    orderBy: { createdAt: "asc" },
  });
  return { flag, environments };
}

export async function getFlagDetail(flagId: string, environmentId: string) {
  const userId = await requireUserId();
  const flag = await assertFlagAccess(flagId, userId);

  const [state, rules, variants] = await Promise.all([
    prisma.flagState.findUnique({ where: { flagId_environmentId: { flagId, environmentId } } }),
    prisma.targetingRule.findMany({
      where: { flagId, environmentId },
      orderBy: { order: "asc" },
    }),
    prisma.flagVariant.findMany({ where: { flagId } }),
  ]);

  return { flag, state, rules, variants };
}

export async function setFlagEnabledAction(input: unknown): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = updateFlagStateSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const flag = await assertFlagAccess(parsed.data.flagId, userId);

  const before = await prisma.flagState.findUnique({
    where: { flagId_environmentId: { flagId: parsed.data.flagId, environmentId: parsed.data.environmentId } },
  });

  await prisma.flagState.update({
    where: { flagId_environmentId: { flagId: parsed.data.flagId, environmentId: parsed.data.environmentId } },
    data: { enabled: parsed.data.enabled },
  });

  await prisma.auditLogEntry.create({
    data: {
      projectId: flag.projectId,
      environmentId: parsed.data.environmentId,
      userId,
      entityType: "FlagState",
      entityId: parsed.data.flagId,
      action: parsed.data.enabled ? "ENABLED" : "DISABLED",
      diff: { before: before?.enabled, after: parsed.data.enabled },
    },
  });

  await publishFlagChange(parsed.data.environmentId, {
    type: "FLAG_STATE_CHANGED",
    flagKey: flag.key,
    enabled: parsed.data.enabled,
  });

  revalidatePath(`/projects/${flag.projectId}`);
  return {};
}

export async function getAuditLog(projectId: string, take = 50) {
  const userId = await requireUserId();
  await assertProjectAccess(projectId, userId);

  return prisma.auditLogEntry.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    take,
  });
}

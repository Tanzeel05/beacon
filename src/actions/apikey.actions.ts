"use server";

import crypto from "node:crypto";
import { nanoid } from "nanoid";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId, assertProjectAccess } from "@/lib/authz";
import { createApiKeySchema } from "@/lib/validations";

/**
 * API keys are shown to the user exactly once (standard practice — like a
 * GitHub PAT). We store a bcrypt hash plus a short, non-secret prefix for
 * display/lookup, never the raw key.
 */
export async function createApiKeyAction(input: unknown) {
  const userId = await requireUserId();
  const parsed = createApiKeySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input", rawKey: undefined };
  }

  const environment = await prisma.environment.findUniqueOrThrow({
    where: { id: parsed.data.environmentId },
    include: { project: true },
  });
  await assertProjectAccess(environment.projectId, userId);

  const secret = crypto.randomBytes(24).toString("base64url");
  const prefix = `bcn_${environment.key.slice(0, 4)}_${nanoid(6)}`;
  const rawKey = `${prefix}.${secret}`;
  const hashedKey = await bcrypt.hash(rawKey, 10);

  await prisma.apiKey.create({
    data: { environmentId: environment.id, name: parsed.data.name, prefix, hashedKey },
  });

  revalidatePath(`/projects/${environment.projectId}`);
  return { error: undefined, rawKey };
}

export async function listApiKeysAction(environmentId: string) {
  const userId = await requireUserId();
  const environment = await prisma.environment.findUniqueOrThrow({ where: { id: environmentId } });
  await assertProjectAccess(environment.projectId, userId);

  return prisma.apiKey.findMany({
    where: { environmentId },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, prefix: true, lastUsedAt: true, revokedAt: true, createdAt: true },
  });
}

export async function revokeApiKeyAction(apiKeyId: string) {
  const userId = await requireUserId();
  const key = await prisma.apiKey.findUniqueOrThrow({
    where: { id: apiKeyId },
    include: { environment: true },
  });
  await assertProjectAccess(key.environment.projectId, userId);

  await prisma.apiKey.update({ where: { id: apiKeyId }, data: { revokedAt: new Date() } });
  revalidatePath(`/projects/${key.environment.projectId}`);
  return {};
}

"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId, assertWorkspaceMember, assertProjectAccess } from "@/lib/authz";
import { createProjectSchema } from "@/lib/validations";
import { slugify } from "@/lib/utils";
import type { ActionResult } from "./auth.actions";

const DEFAULT_ENVIRONMENTS = [
  { key: "production", name: "Production" },
  { key: "staging", name: "Staging" },
  { key: "development", name: "Development" },
];

export async function createProjectAction(input: unknown): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = createProjectSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  await assertWorkspaceMember(parsed.data.workspaceId, userId);

  await prisma.project.create({
    data: {
      workspaceId: parsed.data.workspaceId,
      name: parsed.data.name,
      slug: slugify(parsed.data.name),
      environments: { create: DEFAULT_ENVIRONMENTS },
    },
  });

  revalidatePath("/dashboard");
  return {};
}

export async function getProjectDetail(projectId: string) {
  const userId = await requireUserId();
  await assertProjectAccess(projectId, userId);

  return prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    include: {
      environments: { orderBy: { createdAt: "asc" } },
      flags: {
        where: { archivedAt: null },
        orderBy: { createdAt: "desc" },
        include: { states: true },
      },
    },
  });
}

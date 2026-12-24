"use server";

import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/authz";

export async function getWorkspacesForCurrentUser() {
  const userId = await requireUserId();
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId },
    include: {
      workspace: {
        include: { projects: { orderBy: { createdAt: "asc" } } },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  return memberships.map((m) => m.workspace);
}

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function requireUserId() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  return session.user.id;
}

export async function assertWorkspaceMember(workspaceId: string, userId: string) {
  const member = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
  });
  if (!member) throw new Error("You do not have access to this workspace.");
  return member;
}

/** Walks project -> workspace and checks membership in one query. */
export async function assertProjectAccess(projectId: string, userId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { workspace: { include: { members: { where: { userId } } } } },
  });
  if (!project || project.workspace.members.length === 0) {
    throw new Error("You do not have access to this project.");
  }
  return project;
}

export async function assertFlagAccess(flagId: string, userId: string) {
  const flag = await prisma.featureFlag.findUnique({
    where: { id: flagId },
    include: { project: { include: { workspace: { include: { members: { where: { userId } } } } } } },
  });
  if (!flag || flag.project.workspace.members.length === 0) {
    throw new Error("You do not have access to this flag.");
  }
  return flag;
}

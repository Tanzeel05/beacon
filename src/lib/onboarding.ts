import type { Prisma, PrismaClient } from "@prisma/client";
import { slugify } from "@/lib/utils";
import { nanoid } from "nanoid";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

const ENVIRONMENTS = [
  { key: "production", name: "Production" },
  { key: "staging", name: "Staging" },
  { key: "development", name: "Development" },
];

/**
 * Creates a personal workspace with a pre-populated demo project so a brand
 * new account has a real flag to explore immediately: a boolean flag that's
 * on in dev/staging behind a beta-tester rule and a 50/50 rollout, off in
 * production — exactly the shape a real rollout starts in.
 */
export async function createPersonalWorkspace(tx: Tx, userId: string, userName: string) {
  const firstName = userName.split(" ")[0] || "there";
  const workspace = await tx.workspace.create({
    data: {
      name: `${firstName}'s Workspace`,
      slug: `${slugify(firstName)}-${nanoid(6)}`,
      members: { create: { userId, role: "OWNER" } },
    },
  });

  const project = await tx.project.create({
    data: {
      name: "Demo Project",
      slug: "demo-project",
      workspaceId: workspace.id,
      environments: { create: ENVIRONMENTS },
    },
    include: { environments: true },
  });

  const production = project.environments.find((e) => e.key === "production")!;
  const staging = project.environments.find((e) => e.key === "staging")!;
  const development = project.environments.find((e) => e.key === "development")!;

  const flag = await tx.featureFlag.create({
    data: {
      projectId: project.id,
      key: "new-checkout-flow",
      name: "New checkout flow",
      description: "Redesigned one-page checkout. Roll out gradually behind this flag.",
      type: "BOOLEAN",
      variants: {
        create: [
          { key: "true", value: true },
          { key: "false", value: false },
        ],
      },
      states: {
        create: [
          { environmentId: production.id, enabled: false, defaultVariantKey: "false", offVariantKey: "false" },
          { environmentId: staging.id, enabled: true, defaultVariantKey: "false", offVariantKey: "false" },
          { environmentId: development.id, enabled: true, defaultVariantKey: "true", offVariantKey: "false" },
        ],
      },
    },
  });

  await tx.targetingRule.createMany({
    data: [
      {
        flagId: flag.id,
        environmentId: staging.id,
        order: 0,
        description: "Internal beta testers always get the new flow",
        conditions: [{ attribute: "plan", operator: "equals", value: "beta" }] satisfies Prisma.JsonArray,
        rollout: [{ variantKey: "true", weight: 100 }] satisfies Prisma.JsonArray,
      },
      {
        flagId: flag.id,
        environmentId: staging.id,
        order: 1,
        description: "Everyone else: 50/50 rollout",
        conditions: [] satisfies Prisma.JsonArray,
        rollout: [
          { variantKey: "true", weight: 50 },
          { variantKey: "false", weight: 50 },
        ] satisfies Prisma.JsonArray,
      },
    ],
  });

  await tx.auditLogEntry.create({
    data: {
      projectId: project.id,
      environmentId: staging.id,
      userId,
      entityType: "FeatureFlag",
      entityId: flag.id,
      action: "CREATED",
      diff: { key: flag.key, name: flag.name },
    },
  });

  return { workspace, project };
}

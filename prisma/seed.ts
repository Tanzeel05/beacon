import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { hashToBucket } from "../src/lib/rules/bucket";

const prisma = new PrismaClient();

const DEMO_EMAIL = "demo@beacon.dev";
const DEMO_PASSWORD = "password123";
const DEMO_API_KEY = "bcn_prod_demokey.local-dev-secret-not-for-production-use";

async function main() {
  const existing = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
  if (existing) {
    console.log(`Demo user ${DEMO_EMAIL} already exists — skipping seed (db already seeded).`);
    return;
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const user = await prisma.user.create({
    data: { name: "Demo User", email: DEMO_EMAIL, passwordHash },
  });

  const workspace = await prisma.workspace.create({
    data: {
      name: "Demo Workspace",
      slug: "demo-workspace",
      members: { create: { userId: user.id, role: "OWNER" } },
    },
  });

  const project = await prisma.project.create({
    data: {
      name: "Growth Experiments",
      slug: "growth-experiments",
      workspaceId: workspace.id,
      environments: {
        create: [
          { key: "production", name: "Production" },
          { key: "staging", name: "Staging" },
          { key: "development", name: "Development" },
        ],
      },
    },
    include: { environments: true },
  });
  const production = project.environments.find((e) => e.key === "production")!;

  const hashedKey = await bcrypt.hash(DEMO_API_KEY, 10);
  await prisma.apiKey.create({
    data: {
      environmentId: production.id,
      name: "Demo server key",
      prefix: DEMO_API_KEY.split(".")[0],
      hashedKey,
    },
  });

  // --- Flag + experiment #1: a clean, statistically significant win ------
  const checkoutFlag = await prisma.featureFlag.create({
    data: {
      projectId: project.id,
      key: "checkout-redesign",
      name: "Checkout redesign",
      description: "One-page checkout vs. the existing multi-step flow.",
      type: "BOOLEAN",
      variants: { create: [{ key: "true", value: true }, { key: "false", value: false }] },
      states: {
        create: project.environments.map((env) => ({
          environmentId: env.id,
          enabled: true,
          defaultVariantKey: "false",
          offVariantKey: "false",
        })),
      },
    },
  });

  await prisma.targetingRule.create({
    data: {
      flagId: checkoutFlag.id,
      environmentId: production.id,
      order: 0,
      description: "50/50 rollout",
      conditions: [],
      rollout: [
        { variantKey: "true", weight: 50 },
        { variantKey: "false", weight: 50 },
      ],
    },
  });

  const checkoutExperiment = await prisma.experiment.create({
    data: {
      projectId: project.id,
      flagId: checkoutFlag.id,
      environmentId: production.id,
      name: "Checkout redesign lift test",
      hypothesis: "The one-page checkout reduces drop-off and lifts purchase completion rate.",
      status: "RUNNING",
      startedAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
      metrics: { create: { key: "purchase", name: "Purchase completed", kind: "CONVERSION", goal: "INCREASE", isPrimary: true } },
    },
    include: { metrics: true },
  });
  const purchaseMetric = checkoutExperiment.metrics[0];

  await seedExperimentEvents({
    experimentId: checkoutExperiment.id,
    metricId: purchaseMetric.id,
    subjectCount: 10_000,
    splitWeights: { control: 50, treatment: 50 },
    conversionRates: { control: 0.08, treatment: 0.096 },
    subjectPrefix: "checkout-user",
  });

  // --- Flag + experiment #2: deliberately broken traffic split (SRM) -----
  const pricingFlag = await prisma.featureFlag.create({
    data: {
      projectId: project.id,
      key: "pricing-page-v2",
      name: "Pricing page v2",
      description: "New pricing page layout with simplified tiers.",
      type: "BOOLEAN",
      variants: { create: [{ key: "true", value: true }, { key: "false", value: false }] },
      states: {
        create: project.environments.map((env) => ({
          environmentId: env.id,
          enabled: true,
          defaultVariantKey: "false",
          offVariantKey: "false",
        })),
      },
    },
  });

  const pricingExperiment = await prisma.experiment.create({
    data: {
      projectId: project.id,
      flagId: pricingFlag.id,
      environmentId: production.id,
      name: "Pricing page signup lift test",
      hypothesis: "Simplified pricing tiers increase signup rate.",
      status: "RUNNING",
      startedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      metrics: { create: { key: "signup", name: "Signup started", kind: "CONVERSION", goal: "INCREASE", isPrimary: true } },
    },
    include: { metrics: true },
  });
  const signupMetric = pricingExperiment.metrics[0];

  // Intended a 50/50 split, but the assignment path is bugged and actually
  // sends ~62% of traffic to control — exactly the kind of bug the SRM check
  // exists to catch before anyone trusts the headline lift number.
  await seedExperimentEvents({
    experimentId: pricingExperiment.id,
    metricId: signupMetric.id,
    subjectCount: 9_000,
    splitWeights: { control: 62, treatment: 38 },
    conversionRates: { control: 0.11, treatment: 0.125 },
    subjectPrefix: "pricing-user",
  });

  console.log("\nSeeded demo data:");
  console.log(`  Login:        ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`  API key:      ${DEMO_API_KEY}`);
  console.log(`  Environment:  production (${production.id})`);
}

async function seedExperimentEvents(options: {
  experimentId: string;
  metricId: string;
  subjectCount: number;
  splitWeights: { control: number; treatment: number };
  conversionRates: { control: number; treatment: number };
  subjectPrefix: string;
}) {
  const exposures: { experimentId: string; variantKey: string; subjectKey: string }[] = [];
  const metricEvents: { experimentId: string; metricId: string; subjectKey: string }[] = [];
  const totalWeight = options.splitWeights.control + options.splitWeights.treatment;

  for (let i = 0; i < options.subjectCount; i++) {
    const subjectKey = `${options.subjectPrefix}-${i}`;
    // Reuses the same bucketing primitive the rule engine uses, so seeded
    // traffic is assigned exactly the way production traffic would be.
    const bucket = hashToBucket(`seed:${options.experimentId}`, subjectKey);
    const variantKey = bucket / 10_000 < options.splitWeights.control / totalWeight ? "control" : "treatment";
    exposures.push({ experimentId: options.experimentId, variantKey, subjectKey });

    const rate = variantKey === "control" ? options.conversionRates.control : options.conversionRates.treatment;
    const convertBucket = hashToBucket(`seed-convert:${options.experimentId}`, subjectKey) / 10_000;
    if (convertBucket < rate) {
      metricEvents.push({ experimentId: options.experimentId, metricId: options.metricId, subjectKey });
    }
  }

  await prisma.exposureEvent.createMany({ data: exposures });
  await prisma.metricEvent.createMany({ data: metricEvents });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

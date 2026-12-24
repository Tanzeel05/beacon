"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId, assertProjectAccess, assertFlagAccess } from "@/lib/authz";
import { createExperimentSchema } from "@/lib/validations";
import { twoProportionZTest, type VariantCounts } from "@/lib/stats/zTest";
import { sampleRatioMismatchTest } from "@/lib/stats/srm";
import type { ActionResult } from "./auth.actions";

export async function createExperimentAction(input: unknown): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = createExperimentSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const project = await assertProjectAccess(parsed.data.projectId, userId);
  await assertFlagAccess(parsed.data.flagId, userId);

  await prisma.experiment.create({
    data: {
      projectId: project.id,
      flagId: parsed.data.flagId,
      environmentId: parsed.data.environmentId,
      name: parsed.data.name,
      hypothesis: parsed.data.hypothesis,
      status: "RUNNING",
      startedAt: new Date(),
      metrics: {
        create: {
          key: parsed.data.primaryMetricKey,
          name: parsed.data.primaryMetricName,
          kind: "CONVERSION",
          goal: "INCREASE",
          isPrimary: true,
        },
      },
    },
  });

  revalidatePath(`/projects/${project.id}`);
  return {};
}

export async function getExperimentsForProject(projectId: string) {
  const userId = await requireUserId();
  await assertProjectAccess(projectId, userId);

  return prisma.experiment.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    include: { flag: true, environment: true, metrics: true },
  });
}

export type VariantResult = {
  variantKey: string;
  exposures: number;
  conversions: number;
  conversionRate: number;
  isControl: boolean;
  vsControl?: ReturnType<typeof twoProportionZTest>;
};

export type ExperimentResults = {
  variants: VariantResult[];
  srm: ReturnType<typeof sampleRatioMismatchTest> | null;
};

/**
 * Computes live experiment results straight from exposure/metric event
 * tables using the pure stats-engine functions in src/lib/stats — nothing
 * here is precomputed or cached, since a single experiment's event volume is
 * small enough to aggregate on read.
 */
export async function getExperimentResults(experimentId: string): Promise<ExperimentResults> {
  const userId = await requireUserId();
  const experiment = await prisma.experiment.findUniqueOrThrow({
    where: { id: experimentId },
    include: { metrics: true },
  });
  await assertProjectAccess(experiment.projectId, userId);

  const primaryMetric = experiment.metrics.find((m) => m.isPrimary) ?? experiment.metrics[0];

  const exposures = await prisma.exposureEvent.findMany({
    where: { experimentId },
    select: { variantKey: true, subjectKey: true },
  });

  if (exposures.length === 0) {
    return { variants: [], srm: null };
  }

  // A metric event doesn't carry the variant key itself, only the subject —
  // join it back to the variant the subject was exposed to in memory. Event
  // volume per experiment is small enough that this is simpler and cheaper
  // than N additional queries.
  const convertedSubjects = primaryMetric
    ? new Set(
        (
          await prisma.metricEvent.findMany({
            where: { experimentId, metricId: primaryMetric.id },
            select: { subjectKey: true },
          })
        ).map((e) => e.subjectKey)
      )
    : new Set<string>();

  const variantKeys = [...new Set(exposures.map((e) => e.variantKey))];
  const counts: VariantCounts[] = [];
  const variantResults: VariantResult[] = [];

  for (const variantKey of variantKeys) {
    const subjectsInVariant = exposures.filter((e) => e.variantKey === variantKey);
    const exposureCount = subjectsInVariant.length;
    const conversions = subjectsInVariant.filter((e) => convertedSubjects.has(e.subjectKey)).length;

    counts.push({ exposures: exposureCount, conversions });
    variantResults.push({
      variantKey,
      exposures: exposureCount,
      conversions,
      conversionRate: exposureCount > 0 ? conversions / exposureCount : 0,
      isControl: false,
    });
  }

  // The variant keyed "control" is treated as the baseline for pairwise
  // z-test comparisons; fall back to the first variant if none is named that.
  const controlIndex = variantResults.findIndex((v) => v.variantKey === "control");
  const safeControlIndex = controlIndex === -1 ? 0 : controlIndex;
  variantResults[safeControlIndex].isControl = true;

  const controlCounts = counts[safeControlIndex];
  variantResults.forEach((variant, i) => {
    if (i === safeControlIndex) return;
    variant.vsControl = twoProportionZTest(controlCounts, counts[i]);
  });

  const srm =
    variantKeys.length >= 2
      ? sampleRatioMismatchTest(
          counts.map((c) => c.exposures),
          variantKeys.map(() => 1)
        )
      : null;

  return { variants: variantResults, srm };
}

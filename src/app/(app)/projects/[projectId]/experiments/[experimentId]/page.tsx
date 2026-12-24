import { requireUserId, assertProjectAccess } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { ExperimentDetailView } from "@/components/experiments/experiment-detail-view";

export default async function ExperimentPage({ params }: { params: Promise<{ experimentId: string }> }) {
  const { experimentId } = await params;
  const userId = await requireUserId();

  const experiment = await prisma.experiment.findUniqueOrThrow({
    where: { id: experimentId },
    include: { flag: true, environment: true },
  });
  await assertProjectAccess(experiment.projectId, userId);

  return <ExperimentDetailView experiment={experiment} />;
}

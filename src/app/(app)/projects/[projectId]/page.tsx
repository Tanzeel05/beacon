import { getProjectDetail } from "@/actions/project.actions";
import { getExperimentsForProject } from "@/actions/experiment.actions";
import { getAuditLog } from "@/actions/flag.actions";
import { ProjectView } from "@/components/project/project-view";

export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const [project, experiments, auditLog] = await Promise.all([
    getProjectDetail(projectId),
    getExperimentsForProject(projectId),
    getAuditLog(projectId),
  ]);

  return <ProjectView project={project} experiments={experiments} auditLog={auditLog} />;
}

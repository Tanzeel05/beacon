"use client";

import { useState } from "react";
import Link from "next/link";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { FlagRow } from "@/components/flags/flag-row";
import { CreateFlagDialog } from "@/components/flags/create-flag-dialog";
import { CreateExperimentDialog } from "@/components/experiments/create-experiment-dialog";
import { ApiKeysPanel } from "@/components/apikeys/api-keys-panel";
import { AuditLogList } from "@/components/audit/audit-log-list";
import type { getProjectDetail } from "@/actions/project.actions";
import type { getExperimentsForProject } from "@/actions/experiment.actions";
import type { getAuditLog } from "@/actions/flag.actions";
import { FlaskConical } from "lucide-react";

type Project = Awaited<ReturnType<typeof getProjectDetail>>;
type Experiments = Awaited<ReturnType<typeof getExperimentsForProject>>;
type AuditLog = Awaited<ReturnType<typeof getAuditLog>>;

export function ProjectView({
  project,
  experiments,
  auditLog,
}: {
  project: Project;
  experiments: Experiments;
  auditLog: AuditLog;
}) {
  const [environmentId, setEnvironmentId] = useState(project.environments[0]?.id ?? "");

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{project.name}</h1>
          <p className="text-sm text-muted-foreground">{project.flags.length} flags · {project.environments.length} environments</p>
        </div>
        <Select value={environmentId} onValueChange={setEnvironmentId}>
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {project.environments.map((env) => (
              <SelectItem key={env.id} value={env.id}>
                {env.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="flags">
        <TabsList>
          <TabsTrigger value="flags">Flags</TabsTrigger>
          <TabsTrigger value="experiments">Experiments</TabsTrigger>
          <TabsTrigger value="keys">API Keys</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="flags">
          <div className="mb-3 flex justify-end">
            <CreateFlagDialog projectId={project.id} />
          </div>
          <div className="rounded-xl border border-border">
            {project.flags.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No flags yet.</p>}
            {project.flags.map((flag) => (
              <FlagRow key={flag.id} projectId={project.id} flag={flag} environmentId={environmentId} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="experiments">
          <div className="mb-3 flex justify-end">
            <CreateExperimentDialog projectId={project.id} flags={project.flags} environments={project.environments} />
          </div>
          <div className="rounded-xl border border-border">
            {experiments.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No experiments yet.</p>}
            {experiments.map((exp) => (
              <Link
                key={exp.id}
                href={`/projects/${project.id}/experiments/${exp.id}`}
                className="flex items-center justify-between gap-4 border-b border-border px-4 py-3 last:border-b-0 hover:bg-secondary/50"
              >
                <div className="flex items-center gap-3">
                  <FlaskConical className="h-4 w-4 text-primary" />
                  <div>
                    <p className="font-medium">{exp.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {exp.flag.name} · {exp.environment.name}
                    </p>
                  </div>
                </div>
                <Badge variant={exp.status === "RUNNING" ? "success" : "outline"}>{exp.status}</Badge>
              </Link>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="keys">
          <ApiKeysPanel environmentId={environmentId} />
        </TabsContent>

        <TabsContent value="audit">
          <AuditLogList entries={auditLog} />
        </TabsContent>
      </Tabs>
    </main>
  );
}

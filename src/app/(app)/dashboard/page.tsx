import Link from "next/link";
import { FlagTriangleRight, ArrowRight } from "lucide-react";
import { getWorkspacesForCurrentUser } from "@/actions/workspace.actions";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function DashboardPage() {
  const workspaces = await getWorkspacesForCurrentUser();
  const projects = workspaces.flatMap((ws) => ws.projects.map((p) => ({ ...p, workspaceName: ws.name })));

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Your projects</h1>
      <p className="mt-1 text-muted-foreground">Each project ships with production, staging, and development environments.</p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {projects.map((project) => (
          <Link key={project.id} href={`/projects/${project.id}`}>
            <Card className="h-full transition-colors hover:border-primary/50">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <FlagTriangleRight className="h-4 w-4 text-primary" /> {project.name}
                  </CardTitle>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </div>
                <CardDescription>{project.workspaceName}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </main>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LayoutDashboard, Plus, Radio, ChevronDown, ChevronRight, FlagTriangleRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { getWorkspacesForCurrentUser } from "@/actions/workspace.actions";
import { CreateProjectDialog } from "@/components/dashboard/create-project-dialog";

type Workspaces = Awaited<ReturnType<typeof getWorkspacesForCurrentUser>>;

export function Sidebar({ workspaces }: { workspaces: Workspaces }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [createFor, setCreateFor] = useState<string | null>(null);

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
      <div className="flex h-14 items-center gap-2 border-b border-sidebar-border px-4 font-semibold">
        <Radio className="h-5 w-5 text-primary" /> Beacon
      </div>

      <nav className="flex-1 overflow-y-auto scrollbar-thin p-3">
        <Link
          href="/dashboard"
          className={cn(
            "mb-3 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium transition-colors hover:bg-secondary",
            pathname === "/dashboard" && "bg-secondary"
          )}
        >
          <LayoutDashboard className="h-4 w-4" /> Dashboard
        </Link>

        {workspaces.map((ws) => {
          const isCollapsed = collapsed[ws.id];
          return (
            <div key={ws.id} className="mb-2">
              <button
                onClick={() => setCollapsed((prev) => ({ ...prev, [ws.id]: !prev[ws.id] }))}
                className="flex w-full items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground"
              >
                {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                <span className="truncate">{ws.name}</span>
              </button>

              {!isCollapsed && (
                <div className="mt-1 flex flex-col gap-0.5 pl-4">
                  {ws.projects.map((project) => {
                    const href = `/projects/${project.id}`;
                    return (
                      <Link
                        key={project.id}
                        href={href}
                        className={cn(
                          "flex items-center gap-2 truncate rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-secondary",
                          pathname === href && "bg-secondary font-medium"
                        )}
                      >
                        <FlagTriangleRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <span className="truncate">{project.name}</span>
                      </Link>
                    );
                  })}
                  <button
                    onClick={() => setCreateFor(ws.id)}
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  >
                    <Plus className="h-3.5 w-3.5" /> New project
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <CreateProjectDialog workspaceId={createFor} onOpenChange={(open) => !open && setCreateFor(null)} />
    </aside>
  );
}

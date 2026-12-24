import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getWorkspacesForCurrentUser } from "@/actions/workspace.actions";
import { Sidebar } from "@/components/nav/sidebar";
import { Topbar } from "@/components/nav/topbar";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const workspaces = await getWorkspacesForCurrentUser();

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar workspaces={workspaces} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar user={session.user} />
        <div className="flex-1 overflow-auto">{children}</div>
      </div>
    </div>
  );
}

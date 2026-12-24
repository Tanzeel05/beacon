import { formatDistanceToNow } from "date-fns";
import { History } from "lucide-react";
import type { getAuditLog } from "@/actions/flag.actions";

export function AuditLogList({ entries }: { entries: Awaited<ReturnType<typeof getAuditLog>> }) {
  if (entries.length === 0) {
    return <p className="p-6 text-center text-sm text-muted-foreground">No activity yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {entries.map((entry) => (
        <div key={entry.id} className="flex items-start gap-3 rounded-lg border border-border p-3">
          <History className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="text-sm">
              <span className="font-medium">{entry.action}</span> {entry.entityType} ({entry.entityId.slice(0, 10)}…)
            </p>
            <p className="text-xs text-muted-foreground">{formatDistanceToNow(entry.createdAt, { addSuffix: true })}</p>
            {Object.keys(entry.diff as object).length > 0 && (
              <pre className="mt-1 overflow-x-auto rounded bg-muted p-2 text-xs">{JSON.stringify(entry.diff, null, 2)}</pre>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

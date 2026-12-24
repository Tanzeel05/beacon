"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setFlagEnabledAction } from "@/actions/flag.actions";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { ChevronRight } from "lucide-react";

type FlagWithStates = {
  id: string;
  key: string;
  name: string;
  type: string;
  states: { environmentId: string; enabled: boolean }[];
};

export function FlagRow({
  projectId,
  flag,
  environmentId,
}: {
  projectId: string;
  flag: FlagWithStates;
  environmentId: string;
}) {
  const state = flag.states.find((s) => s.environmentId === environmentId);
  const [enabled, setEnabled] = useState(state?.enabled ?? false);
  const [isPending, startTransition] = useTransition();

  function onToggle(next: boolean) {
    setEnabled(next);
    startTransition(async () => {
      const result = await setFlagEnabledAction({ flagId: flag.id, environmentId, enabled: next });
      if (result?.error) {
        setEnabled(!next);
        toast.error(result.error);
      }
    });
  }

  return (
    <div data-testid={`flag-row-${flag.key}`} className="flex items-center gap-4 border-b border-border px-4 py-3 last:border-b-0">
      <Switch checked={enabled} onCheckedChange={onToggle} disabled={isPending} aria-label={`Toggle ${flag.name}`} />
      <Link href={`/projects/${projectId}/flags/${flag.id}`} className="flex flex-1 items-center justify-between group">
        <div>
          <p className="font-medium">{flag.name}</p>
          <p className="font-mono text-xs text-muted-foreground">{flag.key}</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline">{flag.type}</Badge>
          <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </div>
      </Link>
    </div>
  );
}

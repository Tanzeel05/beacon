"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RuleBuilder } from "@/components/flags/rule-builder";
import type { getFlagHeader, getFlagDetail } from "@/actions/flag.actions";

export function FlagDetailView({
  header,
  initialDetail,
  initialEnvironmentId,
}: {
  header: Awaited<ReturnType<typeof getFlagHeader>>;
  initialDetail: Awaited<ReturnType<typeof getFlagDetail>>;
  initialEnvironmentId: string;
}) {
  const [environmentId, setEnvironmentId] = useState(initialEnvironmentId);

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <Link href={`/projects/${header.flag.projectId}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to project
      </Link>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{header.flag.name}</h1>
          <p className="font-mono text-sm text-muted-foreground">{header.flag.key}</p>
        </div>
        <Select value={environmentId} onValueChange={setEnvironmentId}>
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {header.environments.map((env) => (
              <SelectItem key={env.id} value={env.id}>
                {env.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <RuleBuilder
        key={environmentId}
        flagId={header.flag.id}
        flagKey={header.flag.key}
        environmentId={environmentId}
        initialDetail={initialDetail}
      />
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ExperimentCharts } from "@/components/experiments/experiment-charts";
import { getExperimentResults, type ExperimentResults } from "@/actions/experiment.actions";
import { getExperimentSummaryAction } from "@/actions/ai.actions";

type Experiment = {
  id: string;
  name: string;
  hypothesis: string | null;
  status: string;
  projectId: string;
  flag: { name: string };
  environment: { name: string };
};

export function ExperimentDetailView({ experiment }: { experiment: Experiment }) {
  const [results, setResults] = useState<ExperimentResults | null>(null);
  const [summary, setSummary] = useState<{ summary: string; source: "ai" | "heuristic" } | null>(null);

  useEffect(() => {
    getExperimentResults(experiment.id).then(setResults);
    getExperimentSummaryAction(experiment.id).then(setSummary);
  }, [experiment.id]);

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Link href={`/projects/${experiment.projectId}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to project
      </Link>

      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{experiment.name}</h1>
          <p className="text-sm text-muted-foreground">
            {experiment.flag.name} · {experiment.environment.name}
          </p>
          {experiment.hypothesis && <p className="mt-2 text-sm text-muted-foreground">{experiment.hypothesis}</p>}
        </div>
        <Badge variant={experiment.status === "RUNNING" ? "success" : "outline"}>{experiment.status}</Badge>
      </div>

      {summary && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" /> Summary
              <Badge variant="outline" className="ml-auto text-xs">
                {summary.source === "ai" ? "AI" : "heuristic"}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{summary.summary}</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Results</CardTitle>
        </CardHeader>
        <CardContent>
          {!results ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-full" />
            </div>
          ) : results.variants.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No exposure events yet. Send them via the SDK&apos;s <code className="font-mono">trackExposure</code> call.
            </p>
          ) : (
            <ExperimentCharts results={results} />
          )}
        </CardContent>
      </Card>
    </main>
  );
}

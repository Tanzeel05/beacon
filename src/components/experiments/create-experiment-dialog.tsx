"use client";

import { useState, useTransition } from "react";
import { createExperimentAction } from "@/actions/experiment.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FlaskConical } from "lucide-react";

type Flag = { id: string; key: string; name: string };
type Environment = { id: string; key: string; name: string };

export function CreateExperimentDialog({
  projectId,
  flags,
  environments,
}: {
  projectId: string;
  flags: Flag[];
  environments: Environment[];
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [hypothesis, setHypothesis] = useState("");
  const [flagId, setFlagId] = useState(flags[0]?.id ?? "");
  const [environmentId, setEnvironmentId] = useState(environments[0]?.id ?? "");
  const [metricName, setMetricName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createExperimentAction({
        projectId,
        flagId,
        environmentId,
        name,
        hypothesis: hypothesis || undefined,
        variantKeys: ["control", "treatment"],
        primaryMetricKey: "conversion",
        primaryMetricName: metricName || "Conversion",
      });
      if (result?.error) {
        setError(result.error);
        return;
      }
      setName("");
      setHypothesis("");
      setMetricName("");
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" disabled={flags.length === 0}>
          <FlaskConical className="h-4 w-4" /> New experiment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New experiment</DialogTitle>
          <DialogDescription>
            Tracks a &quot;control&quot; vs. &quot;treatment&quot; split. Send exposure/metric events via the SDK&apos;s track endpoint.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="exp-name">Name</Label>
            <Input id="exp-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Checkout redesign lift test" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="exp-flag">Flag</Label>
            <Select value={flagId} onValueChange={setFlagId}>
              <SelectTrigger id="exp-flag">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {flags.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="exp-env">Environment</Label>
            <Select value={environmentId} onValueChange={setEnvironmentId}>
              <SelectTrigger id="exp-env">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {environments.map((env) => (
                  <SelectItem key={env.id} value={env.id}>
                    {env.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="exp-metric">Primary metric name</Label>
            <Input id="exp-metric" value={metricName} onChange={(e) => setMetricName(e.target.value)} placeholder="Purchase completed" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="exp-hypothesis">Hypothesis (optional)</Label>
            <Textarea id="exp-hypothesis" value={hypothesis} onChange={(e) => setHypothesis(e.target.value)} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={isPending || !name.trim() || !flagId || !environmentId}>
              {isPending ? "Creating..." : "Create experiment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

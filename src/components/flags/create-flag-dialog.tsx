"use client";

import { useState, useTransition } from "react";
import { createFlagAction } from "@/actions/flag.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus } from "lucide-react";

const TYPES = ["BOOLEAN", "STRING", "NUMBER", "JSON"] as const;

export function CreateFlagDialog({ projectId }: { projectId: string }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<(typeof TYPES)[number]>("BOOLEAN");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createFlagAction({ projectId, key, name, description: description || undefined, type });
      if (result?.error) {
        setError(result.error);
        return;
      }
      setKey("");
      setName("");
      setDescription("");
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-4 w-4" /> New flag
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New feature flag</DialogTitle>
          <DialogDescription>Created disabled in every environment — turn it on when you&apos;re ready.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="flag-key">Key</Label>
            <Input
              id="flag-key"
              autoFocus
              value={key}
              onChange={(e) => setKey(e.target.value.toLowerCase())}
              placeholder="new-checkout-flow"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="flag-name">Name</Label>
            <Input id="flag-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="New checkout flow" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="flag-type">Type</Label>
            <Select value={type} onValueChange={(v) => setType(v as (typeof TYPES)[number])}>
              <SelectTrigger id="flag-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="flag-description">Description (optional)</Label>
            <Textarea id="flag-description" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={isPending || !key.trim() || !name.trim()}>
              {isPending ? "Creating..." : "Create flag"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

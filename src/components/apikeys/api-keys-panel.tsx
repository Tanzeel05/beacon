"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { createApiKeyAction, listApiKeysAction, revokeApiKeyAction } from "@/actions/apikey.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, KeyRound } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

type ApiKey = Awaited<ReturnType<typeof listApiKeysAction>>[number];

export function ApiKeysPanel({ environmentId }: { environmentId: string }) {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function refresh() {
    setKeys(await listApiKeysAction(environmentId));
  }

  useEffect(() => {
    // Refetching keys for the newly selected environment is an async refetch
    // triggered by a prop change, not synchronous derived state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [environmentId]);

  function onCreate(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await createApiKeyAction({ environmentId, name });
      if (result.error !== undefined) {
        toast.error(result.error);
        return;
      }
      setRevealedKey(result.rawKey);
      setName("");
      setOpen(false);
      refresh();
    });
  }

  function onRevoke(id: string) {
    startTransition(async () => {
      await revokeApiKeyAction(id);
      refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Keys authenticate the SDK&apos;s <code className="font-mono">/api/sdk/evaluate</code>,{" "}
          <code className="font-mono">/track</code>, and <code className="font-mono">/stream</code> endpoints for this environment.
        </p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4" /> New key
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>New API key</DialogTitle>
              <DialogDescription>The full key is only ever shown once. Store it somewhere safe.</DialogDescription>
            </DialogHeader>
            <form onSubmit={onCreate} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="key-name">Name</Label>
                <Input id="key-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Production web server" />
              </div>
              <DialogFooter>
                <Button type="submit" disabled={isPending || !name.trim()}>
                  Create key
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {revealedKey && (
        <Card className="border-warning/50 bg-warning/5">
          <CardContent className="pt-6">
            <p className="mb-2 text-sm font-medium">Copy this key now — it won&apos;t be shown again.</p>
            <code className="block overflow-x-auto rounded-md bg-muted p-3 text-sm">{revealedKey}</code>
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setRevealedKey(null)}>
              Dismiss
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="rounded-xl border border-border">
        {keys.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No API keys yet.</p>}
        {keys.map((key) => (
          <div key={key.id} className="flex items-center justify-between gap-4 border-b border-border px-4 py-3 last:border-b-0">
            <div className="flex items-center gap-3">
              <KeyRound className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="font-medium">{key.name}</p>
                <p className="font-mono text-xs text-muted-foreground">
                  {key.prefix}.•••• · created {formatDistanceToNow(key.createdAt, { addSuffix: true })}
                  {key.lastUsedAt && ` · last used ${formatDistanceToNow(key.lastUsedAt, { addSuffix: true })}`}
                </p>
              </div>
            </div>
            {key.revokedAt ? (
              <Badge variant="destructive">Revoked</Badge>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => onRevoke(key.id)} disabled={isPending}>
                Revoke
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { evaluateFlag } from "@/lib/rules/evaluate";
import type { EvalResult, FlagStateInput, TargetingRuleInput } from "@/lib/rules/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FlaskConical } from "lucide-react";

/**
 * Runs the exact same pure `evaluateFlag` function the SDK and server call —
 * against whatever is currently in the editor, including unsaved changes —
 * so what you see here is provably what a real subject would get.
 */
export function TryItPanel({
  flagKey,
  state,
  rules,
  onResult,
}: {
  flagKey: string;
  state: FlagStateInput;
  rules: TargetingRuleInput[];
  onResult: (ruleId: string | undefined) => void;
}) {
  const [subjectKey, setSubjectKey] = useState("user-123");
  const [attributesJson, setAttributesJson] = useState('{\n  "plan": "beta"\n}');
  const [result, setResult] = useState<EvalResult | null>(null);
  const [jsonError, setJsonError] = useState<string | null>(null);

  function run() {
    let attributes: Record<string, string | number | boolean | string[]> | undefined;
    try {
      attributes = attributesJson.trim() ? JSON.parse(attributesJson) : undefined;
      setJsonError(null);
    } catch {
      setJsonError("Attributes must be valid JSON.");
      return;
    }
    const outcome = evaluateFlag(flagKey, state, rules, { subjectKey, attributes });
    setResult(outcome);
    onResult(outcome.ruleId);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-primary" /> Try it
        </CardTitle>
        <CardDescription>Runs locally against the rules above, including unsaved edits.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="try-subject">Subject key</Label>
          <Input id="try-subject" value={subjectKey} onChange={(e) => setSubjectKey(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="try-attrs">Attributes (JSON)</Label>
          <Textarea id="try-attrs" className="font-mono text-xs" rows={4} value={attributesJson} onChange={(e) => setAttributesJson(e.target.value)} />
          {jsonError && <p className="text-xs text-destructive">{jsonError}</p>}
        </div>
        <Button type="button" onClick={run}>
          Evaluate
        </Button>
        {result && (
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
            <p>
              Variant: <Badge>{result.variantKey ?? "null"}</Badge>
            </p>
            <p className="mt-1 text-muted-foreground">Reason: {result.reason}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Trash2 } from "lucide-react";
import type { Condition, ConditionOperator, RolloutSlice } from "@/lib/rules/types";

const OPERATORS: ConditionOperator[] = ["equals", "notEquals", "in", "notIn", "contains", "greaterThan", "lessThan"];
const ARRAY_OPERATORS = new Set<ConditionOperator>(["in", "notIn"]);

function coerceScalar(raw: string): string | number | boolean {
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (raw !== "" && !Number.isNaN(Number(raw))) return Number(raw);
  return raw;
}

function valueToText(value: Condition["value"]): string {
  return Array.isArray(value) ? value.join(", ") : String(value);
}

export type RuleFormData = {
  description: string;
  conditions: Condition[];
  rollout: RolloutSlice[];
};

export function RuleEditorDialog({
  open,
  onOpenChange,
  initial,
  variantKeys,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: RuleFormData;
  variantKeys: string[];
  onSave: (data: RuleFormData) => Promise<{ error?: string } | void>;
}) {
  const [description, setDescription] = useState(initial.description);
  const [conditions, setConditions] = useState<Condition[]>(initial.conditions);
  const [rollout, setRollout] = useState<RolloutSlice[]>(initial.rollout);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    // Resetting the form to match `initial` whenever the dialog (re)opens is
    // a one-time sync with a prop, not derived state — matches the same
    // intentional pattern used in theme-provider.tsx.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (open) {
      setDescription(initial.description);
      setConditions(initial.conditions);
      setRollout(initial.rollout.length > 0 ? initial.rollout : [{ variantKey: variantKeys[0] ?? "true", weight: 100 }]);
      setError(null);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial]);

  function updateCondition(index: number, patch: Partial<Condition>) {
    setConditions((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  function updateRollout(index: number, patch: Partial<RolloutSlice>) {
    setRollout((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  const totalWeight = rollout.reduce((sum, r) => sum + r.weight, 0) || 1;

  async function handleSave() {
    setError(null);
    setIsSaving(true);
    const result = await onSave({ description, conditions, rollout });
    setIsSaving(false);
    if (result && "error" in result && result.error) {
      setError(result.error);
      return;
    }
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Targeting rule</DialogTitle>
          <DialogDescription>Conditions are ANDed. An empty condition list matches everyone.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rule-description">Description</Label>
            <Input id="rule-description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Internal beta testers" />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <Label>Conditions</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConditions((prev) => [...prev, { attribute: "", operator: "equals", value: "" }])}
              >
                <Plus className="h-3.5 w-3.5" /> Condition
              </Button>
            </div>
            <div className="flex flex-col gap-2">
              {conditions.length === 0 && <p className="text-sm text-muted-foreground">Matches everyone.</p>}
              {conditions.map((condition, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    className="w-32"
                    value={condition.attribute}
                    onChange={(e) => updateCondition(i, { attribute: e.target.value })}
                    placeholder="attribute"
                  />
                  <Select
                    value={condition.operator}
                    onValueChange={(v) => updateCondition(i, { operator: v as ConditionOperator })}
                  >
                    <SelectTrigger className="w-36">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {OPERATORS.map((op) => (
                        <SelectItem key={op} value={op}>
                          {op}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    className="flex-1"
                    value={valueToText(condition.value)}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const value = ARRAY_OPERATORS.has(condition.operator)
                        ? raw.split(",").map((s) => s.trim()).filter(Boolean)
                        : coerceScalar(raw);
                      updateCondition(i, { value });
                    }}
                    placeholder={ARRAY_OPERATORS.has(condition.operator) ? "value1, value2" : "value"}
                  />
                  <Button type="button" variant="ghost" size="icon" onClick={() => setConditions((prev) => prev.filter((_, idx) => idx !== i))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <Label>Rollout</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRollout((prev) => [...prev, { variantKey: variantKeys[0] ?? "true", weight: 0 }])}
              >
                <Plus className="h-3.5 w-3.5" /> Slice
              </Button>
            </div>
            <div className="flex flex-col gap-2">
              {rollout.map((slice, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Select value={slice.variantKey} onValueChange={(v) => updateRollout(i, { variantKey: v })}>
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {variantKeys.map((key) => (
                        <SelectItem key={key} value={key}>
                          {key}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="number"
                    min={0}
                    className="w-24"
                    value={slice.weight}
                    onChange={(e) => updateRollout(i, { weight: Number(e.target.value) })}
                  />
                  <span className="text-sm text-muted-foreground">{((slice.weight / totalWeight) * 100).toFixed(0)}%</span>
                  {rollout.length > 1 && (
                    <Button type="button" variant="ghost" size="icon" onClick={() => setRollout((prev) => prev.filter((_, idx) => idx !== i))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button type="button" onClick={handleSave} disabled={isSaving || rollout.length === 0}>
            {isSaving ? "Saving..." : "Save rule"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

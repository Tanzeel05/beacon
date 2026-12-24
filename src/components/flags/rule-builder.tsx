"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Sparkles } from "lucide-react";
import { getFlagDetail, setFlagEnabledAction } from "@/actions/flag.actions";
import { saveTargetingRuleAction, deleteTargetingRuleAction, reorderRulesAction } from "@/actions/rule.actions";
import { parseTargetingRuleAction } from "@/actions/ai.actions";
import { SortableRuleItem } from "@/components/flags/sortable-rule-item";
import { RuleEditorDialog, type RuleFormData } from "@/components/flags/rule-editor-dialog";
import { TryItPanel } from "@/components/flags/try-it-panel";
import type { TargetingRuleInput, Condition, RolloutSlice } from "@/lib/rules/types";

type FlagDetail = Awaited<ReturnType<typeof getFlagDetail>>;

export function RuleBuilder({
  flagId,
  flagKey,
  environmentId,
  initialDetail,
}: {
  flagId: string;
  flagKey: string;
  environmentId: string;
  initialDetail: FlagDetail;
}) {
  const [detail, setDetail] = useState(initialDetail);
  const [enabled, setEnabled] = useState(initialDetail.state?.enabled ?? false);
  const [editing, setEditing] = useState<{ id?: string; data: RuleFormData } | null>(null);
  const [matchedRuleId, setMatchedRuleId] = useState<string | undefined>();
  const [aiPrompt, setAiPrompt] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => {
    getFlagDetail(flagId, environmentId).then((next) => {
      setDetail(next);
      setEnabled(next.state?.enabled ?? false);
    });
  }, [flagId, environmentId]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const variantKeys = useMemo(() => detail.variants.map((v) => v.key), [detail.variants]);

  const rulesAsInput: (TargetingRuleInput & { description?: string | null })[] = useMemo(
    () =>
      detail.rules.map((r) => ({
        id: r.id,
        order: r.order,
        conditions: r.conditions as Condition[],
        rollout: r.rollout as RolloutSlice[],
        description: r.description,
      })),
    [detail.rules]
  );

  function onToggleEnabled(next: boolean) {
    setEnabled(next);
    startTransition(async () => {
      const result = await setFlagEnabledAction({ flagId, environmentId, enabled: next });
      if (result?.error) {
        setEnabled(!next);
        toast.error(result.error);
      }
    });
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = detail.rules.findIndex((r) => r.id === active.id);
    const newIndex = detail.rules.findIndex((r) => r.id === over.id);
    const reordered = arrayMove(detail.rules, oldIndex, newIndex);
    setDetail((prev) => ({ ...prev, rules: reordered }));

    const result = await reorderRulesAction({ flagId, environmentId, orderedRuleIds: reordered.map((r) => r.id) });
    if (result?.error) toast.error(result.error);
  }

  async function handleSaveRule(data: RuleFormData) {
    const result = await saveTargetingRuleAction({
      id: editing?.id,
      flagId,
      environmentId,
      order: editing?.id ? detail.rules.find((r) => r.id === editing.id)?.order ?? detail.rules.length : detail.rules.length,
      description: data.description,
      conditions: data.conditions,
      rollout: data.rollout,
    });
    if (!result.error) {
      const next = await getFlagDetail(flagId, environmentId);
      setDetail(next);
    }
    return result;
  }

  async function handleDeleteRule(ruleId: string) {
    const result = await deleteTargetingRuleAction(ruleId);
    if (result?.error) {
      toast.error(result.error);
      return;
    }
    const next = await getFlagDetail(flagId, environmentId);
    setDetail(next);
  }

  async function handleAiGenerate() {
    if (!aiPrompt.trim()) return;
    setIsAiLoading(true);
    const response = await parseTargetingRuleAction({ flagId, prompt: aiPrompt });
    setIsAiLoading(false);
    if (response.error !== undefined) {
      toast.error(response.error);
      return;
    }
    toast.success(response.result.source === "ai" ? "Generated with AI" : "Generated with the heuristic parser");
    setEditing({ data: { description: response.result.description, conditions: response.result.conditions, rollout: response.result.rollout } });
  }

  if (!detail.state) return null;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <Switch checked={enabled} onCheckedChange={onToggleEnabled} />
            <span className="font-medium">{enabled ? "Enabled" : "Disabled"} in this environment</span>
          </div>
          <Badge variant="outline">off variant: {detail.state.offVariantKey}</Badge>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> Describe a rule in plain English
            </CardTitle>
            <CardDescription>
              e.g. &quot;roll out to 25% of users&quot; or &quot;country in US, CA, UK&quot;. Falls back to a deterministic heuristic parser without an OpenAI key.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Input value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} placeholder="beta users get the new flow, everyone else 20% rollout" />
            <Button onClick={handleAiGenerate} disabled={isAiLoading}>
              {isAiLoading ? "Thinking..." : "Generate"}
            </Button>
          </CardContent>
        </Card>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-medium">Targeting rules (evaluated top to bottom)</h3>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditing({ data: { description: "", conditions: [], rollout: [{ variantKey: variantKeys[0] ?? "true", weight: 100 }] } })}
            >
              <Plus className="h-3.5 w-3.5" /> Add rule
            </Button>
          </div>
          <div className="rounded-xl border border-border">
            {detail.rules.length === 0 && (
              <p className="p-6 text-center text-sm text-muted-foreground">
                No rules yet — everyone falls through to the default variant ({detail.state.defaultVariantKey}).
              </p>
            )}
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={detail.rules.map((r) => r.id)} strategy={verticalListSortingStrategy}>
                {rulesAsInput.map((rule) => (
                  <SortableRuleItem
                    key={rule.id}
                    rule={rule}
                    highlighted={matchedRuleId === rule.id}
                    onEdit={() =>
                      setEditing({
                        id: rule.id,
                        data: { description: rule.description ?? "", conditions: rule.conditions, rollout: rule.rollout },
                      })
                    }
                    onDelete={() => handleDeleteRule(rule.id)}
                  />
                ))}
              </SortableContext>
            </DndContext>
          </div>
        </div>
      </div>

      <TryItPanel
        flagKey={flagKey}
        state={{ enabled, defaultVariantKey: detail.state.defaultVariantKey, offVariantKey: detail.state.offVariantKey }}
        rules={rulesAsInput}
        onResult={setMatchedRuleId}
      />

      {editing && (
        <RuleEditorDialog
          open={true}
          onOpenChange={(open) => !open && setEditing(null)}
          initial={editing.data}
          variantKeys={variantKeys}
          onSave={handleSaveRule}
        />
      )}
    </div>
  );
}

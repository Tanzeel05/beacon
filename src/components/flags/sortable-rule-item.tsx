"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { TargetingRuleInput } from "@/lib/rules/types";

export function SortableRuleItem({
  rule,
  highlighted,
  onEdit,
  onDelete,
}: {
  rule: TargetingRuleInput & { description?: string | null };
  highlighted: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: rule.id });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-3 border-b border-border bg-card px-3 py-3 last:border-b-0 ${
        isDragging ? "z-10 opacity-80 shadow-lg" : ""
      } ${highlighted ? "ring-2 ring-primary ring-inset" : ""}`}
    >
      <button {...attributes} {...listeners} className="cursor-grab text-muted-foreground active:cursor-grabbing" aria-label="Reorder rule">
        <GripVertical className="h-4 w-4" />
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{rule.description || "Untitled rule"}</p>
        <p className="truncate text-xs text-muted-foreground">
          {rule.conditions.length === 0
            ? "Everyone"
            : rule.conditions.map((c) => `${c.attribute} ${c.operator} ${Array.isArray(c.value) ? c.value.join("/") : c.value}`).join(" AND ")}
          {" -> "}
          {rule.rollout.map((r) => `${r.variantKey} (${r.weight})`).join(", ")}
        </p>
      </div>
      {highlighted && <Badge>matched</Badge>}
      <Button variant="ghost" size="icon" onClick={onEdit}>
        <Pencil className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" onClick={onDelete}>
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}

import { getOpenAIClient } from "@/lib/ai/client";
import type { Condition, ConditionOperator, RolloutSlice } from "@/lib/rules/types";

export type ParsedRule = {
  description: string;
  conditions: Condition[];
  rollout: RolloutSlice[];
  source: "ai" | "heuristic";
};

const OPERATORS: ConditionOperator[] = [
  "equals",
  "notEquals",
  "in",
  "notIn",
  "contains",
  "greaterThan",
  "lessThan",
];

/**
 * Heuristic, dependency-free parser used whenever no OPENAI_API_KEY is
 * configured — handles the two most common real-world targeting phrasings
 * directly ("X% rollout" and "<attribute> is/in <value(s)>") so the rule
 * builder's AI assistant still works out of the box without a paid API.
 */
export function parseTargetingRuleHeuristically(prompt: string): ParsedRule {
  const conditions: Condition[] = [];

  const percentMatch = prompt.match(/(\d{1,3})\s*%/);
  const rolloutPercent = percentMatch ? Math.min(100, Math.max(0, parseInt(percentMatch[1], 10))) : 100;

  const inMatch = prompt.match(/\b([a-zA-Z_][a-zA-Z0-9_]*)\s+in\s+([a-zA-Z0-9,\s-]+?)(?:\s+(?:get|gets|should|with)\b|$)/i);
  const eqMatch = prompt.match(/\b([a-zA-Z_][a-zA-Z0-9_]*)\s+(?:is|equals|=)\s+([a-zA-Z0-9_-]+)/i);

  if (inMatch) {
    const values = inMatch[2]
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (values.length > 0) {
      conditions.push({ attribute: inMatch[1].toLowerCase(), operator: "in", value: values });
    }
  } else if (eqMatch) {
    conditions.push({ attribute: eqMatch[1].toLowerCase(), operator: "equals", value: eqMatch[2].toLowerCase() });
  }

  const rollout: RolloutSlice[] =
    rolloutPercent >= 100
      ? [{ variantKey: "true", weight: 100 }]
      : [
          { variantKey: "true", weight: rolloutPercent },
          { variantKey: "false", weight: 100 - rolloutPercent },
        ];

  return { description: prompt.trim().slice(0, 200), conditions, rollout, source: "heuristic" };
}

const SYSTEM_PROMPT = `You convert a short natural-language targeting request into structured JSON for a feature-flag rule engine.
Return strictly valid JSON with keys:
- conditions: array of { attribute: string, operator: one of ${OPERATORS.join(", ")}, value: string | number | boolean | string[] }. Use an empty array to mean "everyone".
- rollout: array of { variantKey: string, weight: number }. Default to variantKey "true"/"false" for boolean flags unless the request names other variants. Weights need not sum to 100.
Only output JSON, no prose.`;

export async function parseTargetingRule(prompt: string): Promise<ParsedRule> {
  const client = getOpenAIClient();
  if (!client) return parseTargetingRuleHeuristically(prompt);

  try {
    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return parseTargetingRuleHeuristically(prompt);

    const data = JSON.parse(raw);
    const conditions: Condition[] = Array.isArray(data.conditions)
      ? data.conditions
          .filter((c: unknown): c is Condition => {
            if (typeof c !== "object" || c === null) return false;
            const candidate = c as Record<string, unknown>;
            return (
              typeof candidate.attribute === "string" &&
              OPERATORS.includes(candidate.operator as ConditionOperator)
            );
          })
      : [];
    const rollout: RolloutSlice[] = Array.isArray(data.rollout)
      ? data.rollout.filter(
          (r: unknown): r is RolloutSlice =>
            typeof r === "object" &&
            r !== null &&
            typeof (r as RolloutSlice).variantKey === "string" &&
            typeof (r as RolloutSlice).weight === "number"
        )
      : [];

    if (rollout.length === 0) rollout.push({ variantKey: "true", weight: 100 });

    return { description: prompt.trim().slice(0, 200), conditions, rollout, source: "ai" };
  } catch (err) {
    console.error("[ai] targeting rule parse failed, falling back to heuristic:", (err as Error).message);
    return parseTargetingRuleHeuristically(prompt);
  }
}

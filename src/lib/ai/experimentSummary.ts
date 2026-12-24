import { getOpenAIClient } from "@/lib/ai/client";
import type { ExperimentResults } from "@/actions/experiment.actions";
import { formatPercent } from "@/lib/utils";

export type ExperimentSummary = { summary: string; source: "ai" | "heuristic" };

/**
 * Deterministic, dependency-free explanation assembled directly from the
 * already-computed stats-engine numbers. This is also the fallback used
 * whenever no OPENAI_API_KEY is configured, so results are always
 * explainable without a paid API — a real AI pass only improves the prose,
 * it never invents numbers that aren't already in `results`.
 */
export function summarizeExperimentHeuristically(results: ExperimentResults): ExperimentSummary {
  if (results.srm?.isMismatched) {
    return {
      source: "heuristic",
      summary: `Sample Ratio Mismatch detected (chi-square p=${results.srm.pValue.toExponential(2)}). Traffic is not splitting the way this experiment was configured — treat any lift/loss below as unreliable until the assignment path is fixed.`,
    };
  }

  const treatments = results.variants.filter((v) => !v.isControl && v.vsControl);
  if (treatments.length === 0) {
    return { source: "heuristic", summary: "Not enough data yet to compare variants." };
  }

  const best = treatments.reduce((a, b) => ((b.vsControl?.diff ?? 0) > (a.vsControl?.diff ?? 0) ? b : a));
  const control = results.variants.find((v) => v.isControl);
  const z = best.vsControl!;

  const direction = z.diff >= 0 ? "up" : "down";
  const verdict = z.significant
    ? "a statistically significant difference"
    : "not yet a statistically significant difference (could still be noise)";

  return {
    source: "heuristic",
    summary: `"${best.variantKey}" converts at ${formatPercent(best.conversionRate)} vs control's ${formatPercent(control?.conversionRate ?? 0)} — ${direction} ${formatPercent(Math.abs(z.diff))} (95% CI [${formatPercent(z.ci95[0])}, ${formatPercent(z.ci95[1])}]), p=${z.pValue.toFixed(3)}. That's ${verdict}.`,
  };
}

const SYSTEM_PROMPT = `You explain A/B test statistics to a non-technical product manager in 2-3 plain-English sentences.
You will be given already-computed numbers (conversion rates, a p-value, a confidence interval, and a sample-ratio-mismatch check). Never invent or alter any number — only explain what the given numbers mean and what action they suggest. If a sample ratio mismatch is flagged, lead with that and say the result should not be trusted until it's fixed.`;

export async function summarizeExperiment(results: ExperimentResults): Promise<ExperimentSummary> {
  const client = getOpenAIClient();
  if (!client) return summarizeExperimentHeuristically(results);

  try {
    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.3,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: JSON.stringify(results) },
      ],
    });

    const text = completion.choices[0]?.message?.content?.trim();
    if (!text) return summarizeExperimentHeuristically(results);
    return { summary: text, source: "ai" };
  } catch (err) {
    console.error("[ai] experiment summary failed, falling back to heuristic:", (err as Error).message);
    return summarizeExperimentHeuristically(results);
  }
}

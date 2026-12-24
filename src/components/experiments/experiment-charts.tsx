"use client";

import { AlertTriangle, CheckCircle2, MinusCircle } from "lucide-react";
import { formatPercent } from "@/lib/utils";
import type { ExperimentResults } from "@/actions/experiment.actions";

/**
 * Local, scoped chart palette per the project's data-viz convention: fixed
 * categorical slots assigned by identity (never cycled), status colors
 * reserved for the SRM alert and always paired with an icon + label rather
 * than relying on hue alone. Dark-mode values follow the app's `.dark`
 * class toggle rather than a prefers-color-scheme query, matching how the
 * rest of the app themes.
 */
const PALETTE_STYLES = `
.viz-root {
  --viz-text-primary: #0b0b0b;
  --viz-text-secondary: #52514e;
  --viz-text-muted: #898781;
  --viz-grid: #e1e0d9;
  --viz-series-control: #2a78d6;
  --viz-series-treatment: #eb6834;
  --viz-status-critical: #d03b3b;
  --viz-status-critical-bg: color-mix(in srgb, #d03b3b 12%, transparent);
  --viz-status-good: #0ca30c;
}
.dark .viz-root {
  --viz-text-primary: #ffffff;
  --viz-text-secondary: #c3c2b7;
  --viz-text-muted: #898781;
  --viz-grid: #2c2c2a;
  --viz-series-control: #3987e5;
  --viz-series-treatment: #d95926;
  --viz-status-critical: #e66767;
  --viz-status-critical-bg: color-mix(in srgb, #e66767 16%, transparent);
  --viz-status-good: #0ca30c;
}
`;

export function ExperimentCharts({ results }: { results: ExperimentResults }) {
  const maxRate = Math.max(0.01, ...results.variants.map((v) => v.conversionRate));

  return (
    <div className="viz-root flex flex-col gap-6">
      <style dangerouslySetInnerHTML={{ __html: PALETTE_STYLES }} />

      {results.srm?.isMismatched && (
        <div
          className="flex items-start gap-3 rounded-lg border p-3 text-sm"
          style={{ borderColor: "var(--viz-status-critical)", background: "var(--viz-status-critical-bg)" }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--viz-status-critical)" }} />
          <div>
            <p className="font-medium" style={{ color: "var(--viz-status-critical)" }}>
              Sample Ratio Mismatch detected
            </p>
            <p style={{ color: "var(--viz-text-secondary)" }}>
              chi-square = {results.srm.chiSquare.toFixed(2)}, p = {results.srm.pValue.toExponential(2)}. Traffic is not
              splitting as configured — the comparisons below are not trustworthy until this is fixed.
            </p>
          </div>
        </div>
      )}

      <div>
        <div className="mb-2 flex items-center gap-4 text-xs" style={{ color: "var(--viz-text-secondary)" }}>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: "var(--viz-series-control)" }} /> Control
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: "var(--viz-series-treatment)" }} /> Treatment
          </span>
        </div>

        <div className="flex flex-col gap-3">
          {results.variants.map((variant) => (
            <div key={variant.variantKey}>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="font-medium" style={{ color: "var(--viz-text-primary)" }}>
                  {variant.variantKey}
                </span>
                <span style={{ color: "var(--viz-text-secondary)" }}>
                  {formatPercent(variant.conversionRate)} ({variant.conversions}/{variant.exposures})
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full" style={{ background: "var(--viz-grid)" }}>
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${(variant.conversionRate / maxRate) * 100}%`,
                    background: variant.isControl ? "var(--viz-series-control)" : "var(--viz-series-treatment)",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {results.variants.some((v) => v.vsControl) && (
        <div>
          <p className="mb-2 text-sm font-medium" style={{ color: "var(--viz-text-primary)" }}>
            Lift vs. control (95% CI)
          </p>
          <div className="flex flex-col gap-4">
            {results.variants
              .filter((v) => v.vsControl)
              .map((variant) => {
                const z = variant.vsControl!;
                const span = Math.max(Math.abs(z.ci95[0]), Math.abs(z.ci95[1]), 0.001) * 1.2;
                const toPct = (value: number) => 50 + (value / span) * 50;
                return (
                  <div key={variant.variantKey}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span style={{ color: "var(--viz-text-primary)" }}>{variant.variantKey}</span>
                      <span className="flex items-center gap-1.5" style={{ color: "var(--viz-text-secondary)" }}>
                        {z.significant ? (
                          <CheckCircle2 className="h-3.5 w-3.5" style={{ color: "var(--viz-status-good)" }} />
                        ) : (
                          <MinusCircle className="h-3.5 w-3.5" style={{ color: "var(--viz-text-muted)" }} />
                        )}
                        {formatPercent(z.diff)} (p={z.pValue.toFixed(3)})
                      </span>
                    </div>
                    <div className="relative h-6 w-full">
                      <div
                        className="absolute top-1/2 h-px w-full -translate-y-1/2"
                        style={{ background: "var(--viz-grid)" }}
                      />
                      <div
                        className="absolute top-1/2 h-4 w-px -translate-y-1/2"
                        style={{ left: "50%", background: "var(--viz-text-muted)" }}
                      />
                      <div
                        className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full"
                        style={{
                          left: `${toPct(z.ci95[0])}%`,
                          width: `${toPct(z.ci95[1]) - toPct(z.ci95[0])}%`,
                          background: "var(--viz-series-treatment)",
                        }}
                      />
                      <div
                        className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
                        style={{ left: `${toPct(z.diff)}%`, background: "var(--viz-series-treatment)" }}
                      />
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}

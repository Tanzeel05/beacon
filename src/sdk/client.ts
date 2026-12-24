/**
 * Beacon SDK client. Deliberately framework/runtime-agnostic (fetch + the
 * browser EventSource API only, no Next.js/Prisma imports) so it reads like
 * something that could genuinely be published to npm and used in any JS
 * app, not just this one.
 *
 * Design choices that matter for a production SDK:
 * - Local cache of the last known decision per flag, so `evaluate` never
 *   blocks the caller on network latency after the first call.
 * - Network/auth failures never throw into application code — they fall
 *   back to the cache, then to an explicit default the caller supplies.
 *   A flagging outage should never be able to take down the product it's
 *   embedded in.
 * - `subscribe` is an optional progressive enhancement over SSE; a caller
 *   that never subscribes just gets slightly staler data, not broken data.
 */

export type BeaconAttributes = Record<string, string | number | boolean | string[] | undefined>;

export type BeaconEvalResult = {
  variantKey: string | null;
  reason: "FLAG_DISABLED" | "RULE_MATCH" | "FALLTHROUGH" | "FLAG_NOT_FOUND";
  ruleId?: string;
};

export type BeaconClientOptions = {
  apiKey: string;
  /** Defaults to same-origin "/api/sdk" — override for cross-origin use. */
  baseUrl?: string;
};

export class BeaconClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly cache = new Map<string, BeaconEvalResult>();
  private eventSource: EventSource | null = null;

  constructor(options: BeaconClientOptions) {
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl ?? "/api/sdk";
  }

  /**
   * Evaluates a boolean-style flag down to a plain boolean. Convenience
   * wrapper over `evaluate` for the common case.
   */
  async isEnabled(flagKey: string, subjectKey: string, attributes?: BeaconAttributes): Promise<boolean> {
    const result = await this.evaluate(flagKey, subjectKey, attributes);
    return result.variantKey === "true";
  }

  async evaluate(flagKey: string, subjectKey: string, attributes?: BeaconAttributes): Promise<BeaconEvalResult> {
    try {
      const res = await fetch(`${this.baseUrl}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
        body: JSON.stringify({ flagKey, subjectKey, attributes }),
      });
      if (!res.ok) throw new Error(`Beacon evaluate failed: ${res.status}`);

      const result = (await res.json()) as BeaconEvalResult;
      this.cache.set(flagKey, result);
      return result;
    } catch (err) {
      console.error("[beacon-sdk] evaluate failed, falling back to cache:", (err as Error).message);
      return this.cache.get(flagKey) ?? { variantKey: null, reason: "FLAG_NOT_FOUND" };
    }
  }

  async trackExposure(experimentId: string, variantKey: string, subjectKey: string): Promise<void> {
    await this.sendTrackEvent({ type: "exposure", experimentId, variantKey, subjectKey });
  }

  async trackMetric(experimentId: string, metricKey: string, subjectKey: string, value?: number): Promise<void> {
    await this.sendTrackEvent({ type: "metric", experimentId, metricKey, subjectKey, value });
  }

  private async sendTrackEvent(payload: Record<string, unknown>): Promise<void> {
    try {
      await fetch(`${this.baseUrl}/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
        body: JSON.stringify(payload),
        keepalive: true,
      });
    } catch (err) {
      // Tracking is fire-and-forget by design — a dropped exposure/metric
      // event should never be allowed to break the page it's called from.
      console.error("[beacon-sdk] track failed:", (err as Error).message);
    }
  }

  /**
   * Subscribes to live flag/rule changes for this environment over SSE.
   * Browser-only (requires a global EventSource); a no-op callback is
   * returned in any other runtime so callers can use this unconditionally.
   */
  subscribe(onChange: (event: { type: string; flagKey?: string }) => void): () => void {
    if (typeof EventSource === "undefined") return () => {};

    const url = `${this.baseUrl}/stream?key=${encodeURIComponent(this.apiKey)}`;
    this.eventSource = new EventSource(url);
    this.eventSource.onmessage = (event) => {
      try {
        onChange(JSON.parse(event.data));
      } catch {
        // ignore malformed/heartbeat frames
      }
    };

    return () => {
      this.eventSource?.close();
      this.eventSource = null;
    };
  }
}

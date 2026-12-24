import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authenticateApiKey, extractBearerToken } from "@/lib/apiKeyAuth";
import { checkRateLimit } from "@/lib/redis";
import { evaluateFlag } from "@/lib/rules/evaluate";
import type { Condition, RolloutSlice } from "@/lib/rules/types";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  flagKey: z.string().min(1),
  subjectKey: z.string().min(1),
  attributes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.string())])).optional(),
});

export async function POST(req: NextRequest) {
  const environment = await authenticateApiKey(extractBearerToken(req.headers.get("authorization")));
  if (!environment) {
    return NextResponse.json({ error: "Invalid or revoked API key" }, { status: 401 });
  }

  const { allowed } = await checkRateLimit(`evaluate:${environment.id}`, 1200, 60);
  if (!allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, { status: 400 });
  }

  const flag = await prisma.featureFlag.findUnique({
    where: { projectId_key: { projectId: environment.projectId, key: parsed.data.flagKey } },
  });
  if (!flag) {
    return NextResponse.json({ variantKey: null, reason: "FLAG_NOT_FOUND" });
  }

  const [state, rules] = await Promise.all([
    prisma.flagState.findUnique({ where: { flagId_environmentId: { flagId: flag.id, environmentId: environment.id } } }),
    prisma.targetingRule.findMany({ where: { flagId: flag.id, environmentId: environment.id }, orderBy: { order: "asc" } }),
  ]);

  if (!state) {
    return NextResponse.json({ variantKey: null, reason: "FLAG_NOT_FOUND" });
  }

  const result = evaluateFlag(
    flag.key,
    state,
    rules.map((r) => ({
      id: r.id,
      order: r.order,
      conditions: r.conditions as Condition[],
      rollout: r.rollout as RolloutSlice[],
    })),
    { subjectKey: parsed.data.subjectKey, attributes: parsed.data.attributes }
  );

  return NextResponse.json(result);
}

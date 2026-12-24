import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authenticateApiKey, extractBearerToken } from "@/lib/apiKeyAuth";
import { checkRateLimit } from "@/lib/redis";

export const dynamic = "force-dynamic";

const bodySchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("exposure"),
    experimentId: z.string().min(1),
    variantKey: z.string().min(1),
    subjectKey: z.string().min(1),
  }),
  z.object({
    type: z.literal("metric"),
    experimentId: z.string().min(1),
    metricKey: z.string().min(1),
    subjectKey: z.string().min(1),
    value: z.number().optional(),
  }),
]);

export async function POST(req: NextRequest) {
  const environment = await authenticateApiKey(extractBearerToken(req.headers.get("authorization")));
  if (!environment) {
    return NextResponse.json({ error: "Invalid or revoked API key" }, { status: 401 });
  }

  const { allowed } = await checkRateLimit(`track:${environment.id}`, 2400, 60);
  if (!allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, { status: 400 });
  }

  const experiment = await prisma.experiment.findUnique({ where: { id: parsed.data.experimentId } });
  if (!experiment || experiment.environmentId !== environment.id) {
    return NextResponse.json({ error: "Unknown experiment for this environment" }, { status: 404 });
  }

  if (parsed.data.type === "exposure") {
    // Upsert so a re-exposed subject (e.g. repeat page view) never gets
    // double-counted — that's what would otherwise silently bias the SRM
    // check and the conversion-rate denominator.
    await prisma.exposureEvent.upsert({
      where: { experimentId_subjectKey: { experimentId: experiment.id, subjectKey: parsed.data.subjectKey } },
      create: { experimentId: experiment.id, variantKey: parsed.data.variantKey, subjectKey: parsed.data.subjectKey },
      update: {},
    });
    return NextResponse.json({ ok: true });
  }

  const metric = await prisma.experimentMetric.findUnique({
    where: { experimentId_key: { experimentId: experiment.id, key: parsed.data.metricKey } },
  });
  if (!metric) {
    return NextResponse.json({ error: "Unknown metric for this experiment" }, { status: 404 });
  }

  await prisma.metricEvent.create({
    data: {
      experimentId: experiment.id,
      metricId: metric.id,
      subjectKey: parsed.data.subjectKey,
      value: parsed.data.value ?? 1,
    },
  });
  return NextResponse.json({ ok: true });
}

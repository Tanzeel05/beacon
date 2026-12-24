import { NextRequest } from "next/server";
import { authenticateApiKey, extractBearerToken } from "@/lib/apiKeyAuth";
import { createSubscriber, environmentChannel } from "@/lib/redis";

export const dynamic = "force-dynamic";

/**
 * Server-Sent Events stream of flag/rule changes for one environment, so SDK
 * consumers (and the dashboard's live preview) learn about a rollout change
 * within milliseconds instead of polling. Falls back gracefully: a client
 * that never connects just re-evaluates on its own cadence instead.
 */
export async function GET(req: NextRequest) {
  const token = extractBearerToken(req.headers.get("authorization")) ?? req.nextUrl.searchParams.get("key");
  const environment = await authenticateApiKey(token);
  if (!environment) {
    return new Response("Unauthorized", { status: 401 });
  }

  const subscriber = createSubscriber();
  const channel = environmentChannel(environment.id);
  let heartbeat: ReturnType<typeof setInterval>;

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      subscriber.on("message", (_channel, message) => {
        controller.enqueue(encoder.encode(`data: ${message}\n\n`));
      });
      await subscriber.subscribe(channel).catch((err) => {
        console.error("[sse] subscribe failed:", (err as Error).message);
      });
      controller.enqueue(encoder.encode(`: connected\n\n`));
      heartbeat = setInterval(() => {
        controller.enqueue(encoder.encode(`: ping\n\n`));
      }, 15_000);
    },
    cancel() {
      clearInterval(heartbeat);
      subscriber.disconnect();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

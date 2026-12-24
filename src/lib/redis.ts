import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

declare global {
  var __redisPub: Redis | undefined;
  var __redisCache: Redis | undefined;
}

function createClient() {
  const client = new Redis(REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 1000)),
  });
  client.on("error", (err) => {
    console.error("[redis] connection error:", err.message);
  });
  return client;
}

/** Shared connection used for publishing flag-change events and caching. */
export const redis = globalThis.__redisPub ?? createClient();
if (process.env.NODE_ENV !== "production") {
  globalThis.__redisPub = redis;
}

export function environmentChannel(environmentId: string) {
  return `env:${environmentId}:flags`;
}

/** Publish a flag/rule mutation event. Never throws — real-time is a progressive enhancement. */
export async function publishFlagChange(
  environmentId: string,
  event: { type: string; flagKey?: string; [key: string]: unknown }
) {
  try {
    if (redis.status !== "ready") await redis.connect().catch(() => {});
    await redis.publish(environmentChannel(environmentId), JSON.stringify(event));
  } catch (err) {
    console.error("[redis] publish failed:", (err as Error).message);
  }
}

/** Creates a dedicated subscriber connection. Caller is responsible for disconnecting it. */
export function createSubscriber() {
  return createClient();
}

/**
 * Fixed-window token-bucket rate limiter backed by a single Redis INCR +
 * EXPIRE. Good enough for protecting the public SDK endpoints from abuse
 * without needing a dedicated limiter library; fails open (allows the
 * request) if Redis is unreachable, since availability of flag evaluation
 * matters more than strict enforcement.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number }> {
  try {
    if (redis.status !== "ready") await redis.connect().catch(() => {});
    const bucketKey = `ratelimit:${key}:${Math.floor(Date.now() / 1000 / windowSeconds)}`;
    const count = await redis.incr(bucketKey);
    if (count === 1) await redis.expire(bucketKey, windowSeconds);
    return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
  } catch (err) {
    console.error("[redis] rate limit check failed, failing open:", (err as Error).message);
    return { allowed: true, remaining: limit };
  }
}

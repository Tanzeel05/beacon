import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

/**
 * Resolves a raw SDK key ("<prefix>.<secret>") to its environment. The
 * prefix is stored in plaintext purely as a lookup index (like Stripe's key
 * prefixes); the secret half is never stored anywhere — only its bcrypt
 * hash — so a compromised database doesn't leak usable keys.
 */
export async function authenticateApiKey(rawKey: string | null) {
  if (!rawKey) return null;
  const [prefix] = rawKey.split(".");
  if (!prefix) return null;

  const candidate = await prisma.apiKey.findFirst({ where: { prefix, revokedAt: null } });
  if (!candidate) return null;

  const valid = await bcrypt.compare(rawKey, candidate.hashedKey);
  if (!valid) return null;

  prisma.apiKey.update({ where: { id: candidate.id }, data: { lastUsedAt: new Date() } }).catch(() => {});

  return prisma.environment.findUnique({ where: { id: candidate.environmentId } });
}

export function extractBearerToken(authorizationHeader: string | null): string | null {
  if (!authorizationHeader) return null;
  const match = authorizationHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

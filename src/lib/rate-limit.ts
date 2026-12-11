import "server-only";
import { createHash } from "crypto";
import { firestore } from "@/lib/firebase/admin";

/**
 * Distributed fixed-window rate limiter.
 *
 * Authoritative state lives in Firestore (`rateLimits/{hash}_{window}`), so
 * limits hold across restarts, serverless cold starts and multiple instances.
 * A small in-memory tier in front sheds floods cheaply (no Firestore I/O) and
 * is also the fallback if Firestore is unreachable (fail-soft per instance,
 * logged). Blocked requests cost one read and no write.
 *
 * Infrastructure dependency: enable a Firestore TTL policy on
 * `rateLimits.expiresAt` so expired windows are deleted automatically.
 */
export type RateResult = { ok: boolean; remaining: number; retryAfter: number };

const memory = new Map<string, { count: number; reset: number }>();

function memoryHit(key: string, limit: number, windowMs: number, now: number): RateResult {
  if (memory.size > 5000) {
    for (const [k, v] of memory) if (v.reset < now) memory.delete(k);
  }
  const e = memory.get(key);
  if (!e || e.reset < now) {
    memory.set(key, { count: 1, reset: now + windowMs });
    return { ok: limit >= 1, remaining: Math.max(0, limit - 1), retryAfter: 0 };
  }
  e.count += 1;
  if (e.count > limit) {
    return { ok: false, remaining: 0, retryAfter: Math.ceil((e.reset - now) / 1000) };
  }
  return { ok: true, remaining: limit - e.count, retryAfter: 0 };
}

export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateResult> {
  const now = Date.now();

  // Tier 1: per-instance burst shedding (4x the real limit — never stricter).
  const shed = memoryHit(`shed:${key}`, limit * 4, windowMs, now);
  if (!shed.ok) return shed;

  // Tier 2: authoritative, shared across instances.
  const windowIndex = Math.floor(now / windowMs);
  const resetAt = (windowIndex + 1) * windowMs;
  const id = `${createHash("sha256").update(key).digest("hex").slice(0, 40)}_${windowIndex}`;
  try {
    const db = firestore();
    const ref = db.collection("rateLimits").doc(id);
    return await db.runTransaction(async (tx) => {
      const count = ((await tx.get(ref)).data()?.count as number | undefined) ?? 0;
      if (count >= limit) {
        return { ok: false, remaining: 0, retryAfter: Math.max(1, Math.ceil((resetAt - now) / 1000)) };
      }
      tx.set(ref, { count: count + 1, resetAt: new Date(resetAt), expiresAt: new Date(resetAt + windowMs) });
      return { ok: true, remaining: limit - count - 1, retryAfter: 0 };
    });
  } catch (err) {
    console.error("[pg-ratelimit] Firestore unavailable, using per-instance fallback", (err as Error).message);
    return memoryHit(`fallback:${key}`, limit, windowMs, now);
  }
}

/** Standard 429 body/headers for a failed check. */
export function tooMany(r: RateResult, message = "Too many requests. Please slow down.") {
  return Response.json(
    { ok: false, message },
    { status: 429, headers: { "Retry-After": String(r.retryAfter || 1) } },
  );
}

/** Central policy table so limits are reviewable in one place. */
export const LIMITS = {
  login: { limit: 10, windowMs: 10 * 60_000 },
  apply: { limit: 3, windowMs: 10 * 60_000 },
  verify: { limit: 30, windowMs: 10 * 60_000 },
  upload: { limit: 20, windowMs: 10 * 60_000 },
  adminWrite: { limit: 300, windowMs: 10 * 60_000 },
} as const;

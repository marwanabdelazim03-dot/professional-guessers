import "server-only";
import { createHash } from "crypto";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { firestore } from "@/lib/firebase/admin";
import { LIMITS, rateLimit, tooMany } from "@/lib/rate-limit";
import { clientIp, isSameOrigin } from "@/lib/security";

/**
 * Authorisation boundary — the ONLY way to be an administrator:
 * a valid Firebase session cookie (verified server-side, revocation checked)
 * for an account whose server-stored role is ADMIN and whose Google email is
 * verified. Roles are assigned only from the server-side allowlist (or by an
 * existing admin through /api/users) and are never taken from the browser.
 * There are no passcodes, development bypasses or environment overrides.
 */
export async function isAdmin(): Promise<boolean> {
  const user = await currentUser();
  return Boolean(user && user.role === "ADMIN" && user.emailVerified);
}

/**
 * Guard for every admin endpoint. Returns a response when denied, else null.
 *   403 cross-site request (CSRF) · 401 not signed in · 403 not an admin
 *   429 per-admin rate limit exceeded
 * Successful calls are written to the `auditLogs` collection.
 */
export async function requireAdmin(action = "admin"): Promise<NextResponse | null> {
  const h = await headers();
  if (!isSameOrigin(h)) {
    return NextResponse.json({ ok: false, message: "Cross-site request refused." }, { status: 403 });
  }
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ ok: false, message: "Sign in required." }, { status: 401 });
  }
  if (user.role !== "ADMIN" || !user.emailVerified) {
    return NextResponse.json({ ok: false, message: "Administrator access required." }, { status: 403 });
  }
  const rl = await rateLimit(`admin:${user.id}`, LIMITS.adminWrite.limit, LIMITS.adminWrite.windowMs);
  if (!rl.ok) return tooMany(rl) as NextResponse;

  try {
    await firestore().collection("auditLogs").add({
      at: new Date(),
      action,
      actorUid: user.id,
      actorEmail: user.email,
      ipHash: createHash("sha256").update(clientIp(h)).digest("hex").slice(0, 16),
    });
  } catch (err) {
    // Auditing must not take the console down, but the failure is visible in logs.
    console.error("[pg-audit] could not write audit log", (err as Error).message);
  }
  return null;
}

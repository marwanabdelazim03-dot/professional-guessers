import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";

/**
 * Authorisation boundary. Two independent paths grant admin:
 *   1. An authenticated account whose server-side role is ADMIN
 *      (assigned only from pg_admin_allowlist after Google verifies the email).
 *   2. The legacy shared passcode session (PG_ADMIN_PASSCODE).
 *
 * Development convenience: when PG_DEV_ADMIN=1 the console is open without
 * credentials. This flag MUST NOT be set on a public deployment.
 *
 * Env:
 *   PG_ADMIN_PASSCODE   legacy passcode login
 *   PG_SESSION_SECRET   HMAC key for the passcode cookie
 *   PG_DEV_ADMIN        "1" enables credential-free dev access (never in prod)
 *   PG_ADMIN_RATE_LIMIT / PG_ADMIN_MFA / PG_ADMIN_AUDIT  hardening hooks
 */
export const ADMIN_COOKIE = "pg_admin_session";
const SECRET = process.env.PG_SESSION_SECRET || "pg-guessers-local-secret";
const SESSION_MAX_AGE = 60 * 60 * 8;

export function sessionToken(passcode: string) {
  return createHmac("sha256", SECRET).update(passcode).digest("hex");
}

export function devAdminEnabled() {
  return process.env.PG_DEV_ADMIN === "1";
}

export function adminSecurityDescriptor() {
  return {
    passcodeRequired: Boolean(process.env.PG_ADMIN_PASSCODE),
    rolesConfigured: true,
    sessionMaxAge: SESSION_MAX_AGE,
    devAdmin: devAdminEnabled(),
    rateLimitEnabled: process.env.PG_ADMIN_RATE_LIMIT === "1",
    mfaEnabled: process.env.PG_ADMIN_MFA === "1",
  };
}

export function noteAdminAttempt(scope: string) {
  if (process.env.PG_ADMIN_AUDIT === "1") {
    console.info(`[pg-admin] ${scope} ${new Date().toISOString()}`);
  }
}

function passcodeSessionValid(value: string | undefined, expected: string) {
  if (!value) return false;
  try {
    const a = Buffer.from(sessionToken(expected));
    const b = Buffer.from(value);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/** Server-side admin check. Never trusts anything sent by the browser. */
export async function isAdmin(): Promise<boolean> {
  // 1. Authenticated account with a server-assigned ADMIN role.
  const user = await currentUser();
  if (user && user.role === "ADMIN" && user.emailVerified) return true;

  // 2. Legacy passcode session.
  const passcode = process.env.PG_ADMIN_PASSCODE;
  if (passcode) {
    const jar = await cookies();
    if (passcodeSessionValid(jar.get(ADMIN_COOKIE)?.value, passcode)) return true;
    return false;
  }

  // 3. Explicit development mode only.
  return devAdminEnabled();
}

/** Guard for every admin mutation. Returns a 401 response when denied. */
export async function requireAdmin(scope = "admin") {
  noteAdminAttempt(scope);
  if (await isAdmin()) return null;
  return NextResponse.json(
    { ok: false, message: "Admin authorisation required." },
    { status: 401 },
  );
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  };
}

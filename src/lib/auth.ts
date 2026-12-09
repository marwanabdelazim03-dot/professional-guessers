import { createHash, randomBytes } from "crypto";
import { cookies } from "next/headers";
import { and, eq, gt, sql } from "drizzle-orm";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { db } from "@/db";
import {
  adminAllowlist,
  oauthStates,
  sessions,
  users,
  type User,
} from "@/db/schema";

export const SESSION_COOKIE = "pg_session";
const SESSION_DAYS = 14;
const STATE_TTL_MS = 10 * 60 * 1000;

/* ------------------------------------------------------------------ */
/*  Google OAuth configuration (server-side only)                      */
/* ------------------------------------------------------------------ */
export function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID ?? "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";
  const origin =
    process.env.PG_PUBLIC_ORIGIN ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "";
  return {
    clientId,
    clientSecret,
    origin: origin.replace(/\/$/, ""),
    configured: Boolean(clientId && clientSecret),
  };
}

export function googleAuthStatus() {
  const { clientId, configured, origin } = googleConfig();
  return {
    configured,
    clientIdPresent: Boolean(clientId),
    originPresent: Boolean(origin),
    // Never expose the secret; only whether it exists.
    clientSecretPresent: Boolean(process.env.GOOGLE_CLIENT_SECRET),
  };
}

export function redirectUri(origin: string) {
  return `${origin}/api/auth/google/callback`;
}

const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const GOOGLE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);

const b64url = (buf: Buffer) =>
  buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function randomToken(bytes = 32) {
  return b64url(randomBytes(bytes));
}

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function challengeFrom(verifier: string) {
  return b64url(createHash("sha256").update(verifier).digest());
}

/* ------------------------------------------------------------------ */
/*  OAuth state (single use, PKCE)                                     */
/* ------------------------------------------------------------------ */
export async function beginGoogleAuth(origin: string, redirectTo = "/account") {
  const { clientId } = googleConfig();
  const state = randomToken(24);
  const nonce = randomToken(24);
  const codeVerifier = randomToken(48);

  await db.insert(oauthStates).values({
    state,
    codeVerifier,
    nonce,
    redirectTo: redirectTo.slice(0, 200),
    expiresAt: new Date(Date.now() + STATE_TTL_MS),
  });

  // Opportunistic cleanup of expired states.
  await db.delete(oauthStates).where(sql`${oauthStates.expiresAt} < now()`);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: challengeFrom(codeVerifier),
    code_challenge_method: "S256",
    access_type: "online",
    prompt: "select_account",
  });
  return `${GOOGLE_AUTH}?${params.toString()}`;
}

export type GoogleIdentity = {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
  picture: string | null;
};

export async function exchangeGoogleCode(
  code: string,
  state: string,
  origin: string,
): Promise<{ identity: GoogleIdentity; redirectTo: string }> {
  const { clientId, clientSecret } = googleConfig();

  const rows = await db
    .select()
    .from(oauthStates)
    .where(and(eq(oauthStates.state, state), gt(oauthStates.expiresAt, new Date())));
  const record = rows[0];
  if (!record) throw new Error("Invalid or expired sign-in state.");
  // Single use: consume immediately.
  await db.delete(oauthStates).where(eq(oauthStates.state, state));

  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri(origin),
    grant_type: "authorization_code",
    code_verifier: record.codeVerifier,
  });

  const tokenRes = await fetch(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!tokenRes.ok) throw new Error("Google token exchange failed.");
  const tokens = (await tokenRes.json()) as { id_token?: string };
  if (!tokens.id_token) throw new Error("Google did not return an id_token.");

  // Verify signature, issuer, audience and nonce — never trust raw claims.
  const { payload } = await jwtVerify(tokens.id_token, GOOGLE_JWKS, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: clientId,
  });
  if (payload.nonce !== record.nonce) throw new Error("Nonce mismatch.");

  const email = typeof payload.email === "string" ? payload.email.toLowerCase() : "";
  if (!email) throw new Error("Google account has no email address.");

  return {
    identity: {
      sub: String(payload.sub),
      email,
      emailVerified: payload.email_verified === true,
      name: typeof payload.name === "string" ? payload.name : null,
      picture: typeof payload.picture === "string" ? payload.picture : null,
    },
    redirectTo: record.redirectTo || "/account",
  };
}

/* ------------------------------------------------------------------ */
/*  Account upsert + server-side role assignment                       */
/* ------------------------------------------------------------------ */
export async function upsertGoogleUser(identity: GoogleIdentity): Promise<User> {
  const email = identity.email.toLowerCase();

  // Link by Google subject first, then by verified email — never duplicate.
  let existing = await db.select().from(users).where(eq(users.googleSub, identity.sub));
  if (!existing.length) {
    existing = await db.select().from(users).where(eq(users.email, email));
  }

  // Roles come from the server-side allowlist, and only for verified emails.
  const allow = identity.emailVerified
    ? await db.select().from(adminAllowlist).where(eq(adminAllowlist.email, email))
    : [];
  const bootstrapRole = allow[0]?.role ?? null;

  if (existing.length) {
    const current = existing[0];
    // Never downgrade an existing admin; never let a client set the role.
    const role =
      current.role === "ADMIN" ? "ADMIN" : bootstrapRole ?? current.role;
    const updated = await db
      .update(users)
      .set({
        googleSub: identity.sub,
        emailVerified: current.emailVerified || identity.emailVerified,
        displayName: current.displayName ?? identity.name,
        avatarUrl: current.avatarUrl ?? identity.picture,
        role,
        lastLoginAt: new Date(),
      })
      .where(eq(users.id, current.id))
      .returning();
    return updated[0];
  }

  const inserted = await db
    .insert(users)
    .values({
      email,
      emailVerified: identity.emailVerified,
      displayName: identity.name,
      avatarUrl: identity.picture,
      googleSub: identity.sub,
      role: bootstrapRole ?? "USER",
      lastLoginAt: new Date(),
    })
    .returning();
  return inserted[0];
}

/* ------------------------------------------------------------------ */
/*  Sessions                                                           */
/* ------------------------------------------------------------------ */
export async function createSession(userId: number) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5);
  await db.insert(sessions).values({ tokenHash: sha256(token), userId, expiresAt });
  await db.delete(sessions).where(sql`${sessions.expiresAt} < now()`);
  return { token, expiresAt };
}

export async function destroySession(token: string | undefined) {
  if (!token) return;
  await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
}

export async function currentUser(): Promise<User | null> {
  try {
    const jar = await cookies();
    const token = jar.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const rows = await db
      .select({ user: users })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(
        and(
          eq(sessions.tokenHash, sha256(token)),
          gt(sessions.expiresAt, new Date()),
        ),
      );
    return rows[0]?.user ?? null;
  } catch {
    return null;
  }
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  };
}

export function publicUser(user: User | null) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    role: user.role,
    emailVerified: user.emailVerified,
    handle: user.handle,
  };
}

/** Origin for OAuth redirects: configured value, else the request origin. */
export function resolveOrigin(req: Request) {
  const configured = googleConfig().origin;
  if (configured) return configured;
  const url = new URL(req.url);
  const forwardedHost = req.headers.get("x-forwarded-host");
  const forwardedProto = req.headers.get("x-forwarded-proto") ?? "https";
  if (forwardedHost) return `${forwardedProto}://${forwardedHost}`;
  return url.origin;
}

import "server-only";
import { cookies } from "next/headers";
import type { DecodedIdToken } from "firebase-admin/auth";
import { adminAuth, firebaseAdminStatus } from "@/lib/firebase/admin";
import { firebaseClientStatus } from "@/lib/firebase/client-config";
import { firestore } from "@/lib/firebase/admin";
import { C, revive } from "@/lib/firebase/store";
import type { User } from "@/lib/models";

/** `__Host-` prefix (production): Secure, Path=/, no Domain — cannot be set by sibling subdomains. */
export const SESSION_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-pg_session" : "pg_session";
const SESSION_DAYS = 7; // Firebase allows up to 14; shorter limits stolen-cookie exposure.
const RECENT_SIGNIN_MS = 5 * 60 * 1000;

/** Presence-only status of the Firebase auth configuration (never values). */
export function firebaseAuthStatus() {
  const admin = firebaseAdminStatus();
  const client = firebaseClientStatus();
  return {
    configured: admin.configured && client.configured,
    admin,
    client,
  };
}

const usersCol = () => firestore().collection(C.users);

/**
 * Create/refresh the platform account for a verified Firebase identity.
 * - Roles come only from the server-side allowlist (verified emails only).
 * - Accounts migrated from PostgreSQL (`legacy-<id>` docs) are adopted by
 *   verified email so roles/handles/history carry over without duplicates.
 */
export async function upsertFirebaseUser(decoded: DecodedIdToken): Promise<User> {
  const email = (decoded.email ?? "").toLowerCase();
  if (!email) throw new Error("Google account has no email address.");
  const verified = decoded.email_verified === true;
  const ref = usersCol().doc(decoded.uid);
  const allowSnap = verified
    ? await firestore().collection(C.adminAllowlist).doc(email).get()
    : null;
  const bootstrapRole = allowSnap?.exists ? ((allowSnap.data()?.role as string) ?? "ADMIN") : null;

  const user = await firestore().runTransaction(async (tx) => {
    const [cur, legacy] = await Promise.all([
      tx.get(ref),
      verified
        ? tx.get(usersCol().where("email", "==", email).limit(5))
        : Promise.resolve(null),
    ]);
    const legacyDocs = (legacy?.docs ?? []).filter((d) => d.id !== decoded.uid);
    const base: Partial<User> | undefined = cur.exists
      ? revive<User>(cur.data())
      : legacyDocs[0]
        ? revive<User>(legacyDocs[0].data())
        : undefined;

    // Never downgrade an existing admin; never let a client set the role.
    const role = base?.role === "ADMIN" ? "ADMIN" : (bootstrapRole ?? base?.role ?? "USER");
    const record: User = {
      id: decoded.uid,
      email,
      emailVerified: (base?.emailVerified ?? false) || verified,
      displayName: base?.displayName ?? decoded.name ?? null,
      avatarUrl: base?.avatarUrl ?? decoded.picture ?? null,
      googleSub: base?.googleSub ?? decoded.firebase?.identities?.["google.com"]?.[0] ?? null,
      role,
      handle: base?.handle ?? null,
      createdAt: base?.createdAt ?? new Date(),
      lastLoginAt: new Date(),
    };
    tx.set(ref, record);
    legacyDocs.forEach((d) => tx.delete(d.ref));
    return record;
  });

  // Mirror the role into a custom claim (used by Firestore/Storage rules).
  if (decoded.role !== user.role) {
    await adminAuth().setCustomUserClaims(decoded.uid, { role: user.role });
  }
  return user;
}

/** Exchange a fresh Firebase ID token for a server-side session cookie. */
export async function createSessionFromIdToken(idToken: string) {
  const auth = adminAuth();
  const decoded = await auth.verifyIdToken(idToken, true);
  if (Date.now() / 1000 - decoded.auth_time > RECENT_SIGNIN_MS / 1000) {
    throw new Error("Recent sign-in required.");
  }
  const user = await upsertFirebaseUser(decoded);
  const expiresIn = SESSION_DAYS * 864e5;
  const cookie = await auth.createSessionCookie(idToken, { expiresIn });
  return { user, cookie, expiresAt: new Date(Date.now() + expiresIn) };
}

export async function destroySession(cookie: string | undefined) {
  if (!cookie) return;
  try {
    const decoded = await adminAuth().verifySessionCookie(cookie);
    await adminAuth().revokeRefreshTokens(decoded.sub);
  } catch {
    /* already invalid — nothing to revoke */
  }
}

export async function currentUser(): Promise<User | null> {
  try {
    const jar = await cookies();
    const cookie = jar.get(SESSION_COOKIE)?.value;
    if (!cookie) return null;
    const decoded = await adminAuth().verifySessionCookie(cookie, true);
    const snap = await usersCol().doc(decoded.uid).get();
    return snap.exists ? revive<User>(snap.data()) : null;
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

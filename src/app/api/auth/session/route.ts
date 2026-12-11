import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  createSessionFromIdToken,
  currentUser,
  destroySession,
  firebaseAuthStatus,
  publicUser,
  sessionCookieOptions,
  SESSION_COOKIE,
} from "@/lib/auth";
import { isAdmin, ADMIN_COOKIE } from "@/lib/admin";
import { clientKey, rateLimit } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  return NextResponse.json({
    ok: true,
    user: publicUser(user),
    isAdmin: await isAdmin(),
    google: { configured: firebaseAuthStatus().configured },
  });
}

/** Sign in: verify a Firebase ID token and set the server session cookie. */
export async function POST(req: Request) {
  const limit = rateLimit(`session:${clientKey(req)}`, 20, 10 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { ok: false, message: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }
  if (!firebaseAuthStatus().configured) {
    return NextResponse.json(
      { ok: false, message: "google_not_configured" },
      { status: 503 },
    );
  }
  const body = await req.json().catch(() => ({}));
  const idToken = typeof body?.idToken === "string" ? body.idToken : "";
  if (!idToken) {
    return NextResponse.json({ ok: false, message: "invalid_response" }, { status: 400 });
  }
  try {
    const { user, cookie, expiresAt } = await createSessionFromIdToken(idToken);
    const res = NextResponse.json({ ok: true, user: publicUser(user) });
    res.cookies.set(SESSION_COOKIE, cookie, sessionCookieOptions(expiresAt));
    return res;
  } catch (err) {
    console.error("[pg-auth] session login failed", err);
    return NextResponse.json({ ok: false, message: "verification_failed" }, { status: 401 });
  }
}

/** Sign out of both the account session and any legacy passcode session. */
export async function DELETE() {
  const jar = await cookies();
  await destroySession(jar.get(SESSION_COOKIE)?.value);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  res.cookies.set(ADMIN_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}

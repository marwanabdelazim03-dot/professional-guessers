import { NextResponse } from "next/server";
import {
  createSession,
  exchangeGoogleCode,
  resolveOrigin,
  sessionCookieOptions,
  SESSION_COOKIE,
  upsertGoogleUser,
} from "@/lib/auth";
import { rateLimit, clientKey } from "@/lib/validation";

export const dynamic = "force-dynamic";

function fail(origin: string, reason: string) {
  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(reason)}`);
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = resolveOrigin(req);

  // User cancelled, or Google returned an error.
  const oauthError = url.searchParams.get("error");
  if (oauthError) {
    return fail(origin, oauthError === "access_denied" ? "cancelled" : "google_error");
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) return fail(origin, "invalid_response");

  const limit = rateLimit(`oauth-cb:${clientKey(req)}`, 30, 10 * 60 * 1000);
  if (!limit.ok) return fail(origin, "rate_limited");

  try {
    const { identity, redirectTo } = await exchangeGoogleCode(code, state, origin);
    const user = await upsertGoogleUser(identity);
    const { token, expiresAt } = await createSession(user.id);

    const safeRedirect =
      redirectTo.startsWith("/") && !redirectTo.startsWith("//") ? redirectTo : "/account";
    const res = NextResponse.redirect(`${origin}${safeRedirect}`);
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
    return res;
  } catch (err) {
    console.error("[pg-auth] google callback failed", err);
    return fail(origin, "verification_failed");
  }
}

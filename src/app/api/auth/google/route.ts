import { NextResponse } from "next/server";
import {
  beginGoogleAuth,
  googleConfig,
  resolveOrigin,
} from "@/lib/auth";
import { rateLimit, clientKey } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = resolveOrigin(req);

  if (!googleConfig().configured) {
    return NextResponse.redirect(
      `${origin}/login?error=google_not_configured`,
    );
  }

  const limit = rateLimit(`oauth:${clientKey(req)}`, 20, 10 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.redirect(`${origin}/login?error=rate_limited`);
  }

  const raw = url.searchParams.get("redirect") ?? "/account";
  const redirectTo = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/account";

  const authorizeUrl = await beginGoogleAuth(origin, redirectTo);
  return NextResponse.redirect(authorizeUrl);
}

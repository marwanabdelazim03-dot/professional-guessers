import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  currentUser,
  destroySession,
  googleAuthStatus,
  publicUser,
  SESSION_COOKIE,
} from "@/lib/auth";
import { isAdmin, ADMIN_COOKIE } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  return NextResponse.json({
    ok: true,
    user: publicUser(user),
    isAdmin: await isAdmin(),
    google: googleAuthStatus(),
  });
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

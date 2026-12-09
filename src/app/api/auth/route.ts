import { NextResponse } from "next/server";
import {
  isAdmin,
  ADMIN_COOKIE,
  sessionToken,
  sessionCookieOptions,
  noteAdminAttempt,
} from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  noteAdminAttempt("auth.login");
  const body = await req.json().catch(() => ({}));
  const passcode = typeof body?.passcode === "string" ? body.passcode : "";
  const expected = process.env.PG_ADMIN_PASSCODE;

  if (!expected) {
    return NextResponse.json({ ok: true, open: true });
  }
  if (!passcode || passcode !== expected) {
    return NextResponse.json(
      { ok: false, message: "Incorrect passcode." },
      { status: 401 },
    );
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, sessionToken(expected), sessionCookieOptions());
  return res;
}

export async function GET() {
  return NextResponse.json({ ok: await isAdmin() });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}

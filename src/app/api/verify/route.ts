import { NextResponse } from "next/server";
import { getMemberByCode, getMemberByHandle } from "@/lib/members";
import { publicMember } from "@/lib/public";
import { LIMITS, rateLimit, tooMany } from "@/lib/rate-limit";
import { clientIp, isSameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isSameOrigin(req.headers)) {
    return NextResponse.json({ ok: false, message: "Cross-site request refused." }, { status: 403 });
  }
  const limit = await rateLimit(`verify:${clientIp(req.headers)}`, LIMITS.verify.limit, LIMITS.verify.windowMs);
  if (!limit.ok) return tooMany(limit, "Too many lookups. Try again shortly.");

  const body = await req.json().catch(() => ({}));
  const raw = typeof body?.code === "string" ? body.code : "";
  const code = raw.trim();

  if (!code) {
    return NextResponse.json(
      { ok: false, message: "No code supplied." },
      { status: 400 },
    );
  }

  let member = await getMemberByCode(code);
  if (!member && !code.includes("-")) member = await getMemberByHandle(code);

  // Hidden/unlisted members are not part of the public registry.
  if (member && !member.visible) member = null;

  if (!member) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "This code is not in the Professional Guessers registry. Check the digits and try again.",
      },
      { status: 404 },
    );
  }

  return NextResponse.json({
    ok: true,
    member: publicMember(member),
    checkedAt: new Date().toISOString(),
  });
}

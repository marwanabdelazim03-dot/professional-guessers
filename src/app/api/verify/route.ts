import { NextResponse } from "next/server";
import { getMemberByCode, getMemberByHandle } from "@/lib/members";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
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
    member,
    checkedAt: new Date().toISOString(),
  });
}

import { NextResponse } from "next/server";
import { generateCode } from "@/db/seed";
import { createMember, DuplicateError, getMemberByCode, listMembers } from "@/lib/members";
import { requireAdmin } from "@/lib/admin";
import { publicMember } from "@/lib/public";
import { safeUrl } from "@/lib/url";
import { MEMBER_DEFAULTS } from "@/lib/firebase/defaults";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const q = url.searchParams.get("q") ?? undefined;
  const rows = await listMembers({
    status: status === "active" || status === "retired" ? status : undefined,
    query: q,
  });
  return NextResponse.json({ ok: true, members: rows.map(publicMember) });
}

async function uniqueCode(): Promise<string> {
  for (let i = 0; i < 12; i++) {
    const code = generateCode();
    if (!(await getMemberByCode(code))) return code;
  }
  throw new Error("Could not allocate a unique code");
}

export async function POST(req: Request) {
  const denied = await requireAdmin("members.create");
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const handle = String(body?.handle ?? "").trim().slice(0, 40);
  const realName = String(body?.realName ?? "").trim().slice(0, 120);
  const role = String(body?.role ?? "MISC").trim().slice(0, 60);

  if (!handle || !realName) {
    return NextResponse.json(
      { ok: false, message: "Handle and display name are required." },
      { status: 400 },
    );
  }

  const code = await uniqueCode();
  const status = body?.status === "retired" ? "retired" : "active";
  const joinedAt = body?.joinedAt ? new Date(body.joinedAt) : new Date();

  try {
    const member = await createMember({
      ...MEMBER_DEFAULTS,
      code,
      handle,
      realName,
      role,
      rank: String(body?.rank ?? "OPERATOR"),
      status,
      affiliation: body?.affiliation ? String(body.affiliation).slice(0, 160) : null,
      quote: body?.quote ? String(body.quote).slice(0, 400) : null,
      bio: body?.bio ? String(body.bio).slice(0, 4000) : null,
      specialties: Array.isArray(body?.specialties)
        ? body.specialties.map((s: unknown) => String(s))
        : [],
      avatarUrl: safeUrl(body?.avatarUrl),
      accent: /^#[0-9a-fA-F]{6}$/.test(String(body?.accent)) ? String(body.accent) : "#FF3434",
      flagsCaptured: Number(body?.flagsCaptured) || 0,
      solvedFlags: Math.max(0, Number(body?.solvedFlags) || 0),
      totalPoints: Math.max(0, Number(body?.totalPoints) || 0),
      ctfsPlayed: Number(body?.ctfsPlayed) || 0,
      firstBloods: Number(body?.firstBloods) || 0,
      joinedAt: Number.isNaN(joinedAt.getTime()) ? new Date() : joinedAt,
      retiredAt: status === "retired" ? new Date() : null,
    });
    return NextResponse.json({ ok: true, member });
  } catch (err) {
    if (err instanceof DuplicateError) {
      return NextResponse.json(
        { ok: false, message: "That handle is already on the roster." },
        { status: 409 },
      );
    }
    console.error("[pg-admin] member create failed", err);
    return NextResponse.json(
      { ok: false, message: "Could not create the member." },
      { status: 500 },
    );
  }
}

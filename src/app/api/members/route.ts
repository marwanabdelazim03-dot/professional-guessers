import { NextResponse } from "next/server";
import { db } from "@/db";
import { members } from "@/db/schema";
import { eq } from "drizzle-orm";
import { generateCode, ensureSeeded } from "@/db/seed";
import { listMembers, toView } from "@/lib/members";
import { requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const q = url.searchParams.get("q") ?? undefined;
  const rows = await listMembers({
    status: status === "active" || status === "retired" ? status : undefined,
    query: q,
  });
  return NextResponse.json({ ok: true, members: rows });
}

async function uniqueCode(): Promise<string> {
  for (let i = 0; i < 12; i++) {
    const code = generateCode();
    const existing = await db
      .select({ id: members.id })
      .from(members)
      .where(eq(members.code, code));
    if (existing.length === 0) return code;
  }
  throw new Error("Could not allocate a unique code");
}

export async function POST(req: Request) {
  const denied = await requireAdmin("members.create");
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const handle = String(body?.handle ?? "").trim();
  const realName = String(body?.realName ?? "").trim();
  const role = String(body?.role ?? "MISC").trim();

  if (!handle || !realName) {
    return NextResponse.json(
      { ok: false, message: "Handle and display name are required." },
      { status: 400 },
    );
  }

  await ensureSeeded();

  const code = await uniqueCode();
  const status = body?.status === "retired" ? "retired" : "active";
  const joinedAt = body?.joinedAt ? new Date(body.joinedAt) : new Date();

  try {
    const inserted = await db
      .insert(members)
      .values({
        code,
        handle,
        realName,
        role,
        rank: String(body?.rank ?? "OPERATOR"),
        status,
        affiliation: body?.affiliation ? String(body.affiliation) : null,
        quote: body?.quote ? String(body.quote) : null,
        bio: body?.bio ? String(body.bio) : null,
        specialties: Array.isArray(body?.specialties)
          ? body.specialties.map((s: unknown) => String(s))
          : [],
        avatarUrl: body?.avatarUrl ? String(body.avatarUrl) : null,
        accent: String(body?.accent ?? "#FF3434"),
        flagsCaptured: Number(body?.flagsCaptured) || 0,
        solvedFlags: Math.max(0, Number(body?.solvedFlags) || 0),
        totalPoints: Math.max(0, Number(body?.totalPoints) || 0),
        ctfsPlayed: Number(body?.ctfsPlayed) || 0,
        firstBloods: Number(body?.firstBloods) || 0,
        joinedAt: Number.isNaN(joinedAt.getTime()) ? new Date() : joinedAt,
        retiredAt: status === "retired" ? new Date() : null,
      })
      .returning();

    return NextResponse.json({ ok: true, member: toView(inserted[0]) });
  } catch (err) {
    const message =
      err instanceof Error && /unique|duplicate/i.test(err.message)
        ? "That handle is already on the roster."
        : "Could not create the member.";
    return NextResponse.json({ ok: false, message }, { status: 409 });
  }
}

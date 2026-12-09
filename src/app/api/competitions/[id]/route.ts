import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  competitionChallenges,
  competitionResults,
  competitions,
} from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { getCompetition } from "@/lib/competitions";
import {
  competitionPayload,
  replaceChallenges,
  replaceResults,
} from "@/lib/competition-write";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function resolveId(raw: string) {
  const decoded = decodeURIComponent(raw);
  const numericId = Number(decoded);
  if (Number.isInteger(numericId)) return numericId;
  const found = await getCompetition(decoded);
  return found?.id ?? null;
}

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const competition = await getCompetition(decodeURIComponent(id));
  if (!competition) {
    return NextResponse.json(
      { ok: false, message: "Competition not found." },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true, competition });
}

export async function PATCH(req: Request, ctx: Ctx) {
  const denied = await requireAdmin("competitions.update");
  if (denied) return denied;
  const { id } = await ctx.params;
  const competitionId = await resolveId(id);
  if (competitionId == null) {
    return NextResponse.json(
      { ok: false, message: "Competition not found." },
      { status: 404 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const patch = competitionPayload(body, true);

  let updated;
  if (Object.keys(patch).length > 0) {
    updated = await db
      .update(competitions)
      .set(patch as never)
      .where(eq(competitions.id, competitionId))
      .returning();
  } else {
    updated = await db
      .select()
      .from(competitions)
      .where(eq(competitions.id, competitionId));
  }
  if (!updated.length) {
    return NextResponse.json(
      { ok: false, message: "Competition not found." },
      { status: 404 },
    );
  }

  if (Array.isArray(body.results)) await replaceResults(competitionId, body.results);
  if (Array.isArray(body.challenges)) {
    await replaceChallenges(competitionId, body.challenges);
  }

  return NextResponse.json({ ok: true, competition: updated[0] });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const denied = await requireAdmin("competitions.delete");
  if (denied) return denied;
  const { id } = await ctx.params;
  const competitionId = await resolveId(id);
  if (competitionId == null) {
    return NextResponse.json(
      { ok: false, message: "Competition not found." },
      { status: 404 },
    );
  }
  await db
    .delete(competitionResults)
    .where(eq(competitionResults.competitionId, competitionId));
  await db
    .delete(competitionChallenges)
    .where(eq(competitionChallenges.competitionId, competitionId));
  const removed = await db
    .delete(competitions)
    .where(eq(competitions.id, competitionId))
    .returning({ id: competitions.id });
  if (!removed.length) {
    return NextResponse.json(
      { ok: false, message: "Competition not found." },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { isAdmin, requireAdmin } from "@/lib/admin";
import { publicCompetition } from "@/lib/public";
import { deleteCompetition, getCompetition, updateCompetition } from "@/lib/competitions";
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
  const admin = competition && !competition.visible ? await isAdmin() : false;
  if (!competition || (!competition.visible && !admin)) {
    return NextResponse.json(
      { ok: false, message: "Competition not found." },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true, competition: admin ? competition : publicCompetition(competition) });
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

  const updated = await updateCompetition(competitionId, patch);
  if (!updated) {
    return NextResponse.json(
      { ok: false, message: "Competition not found." },
      { status: 404 },
    );
  }

  if (Array.isArray(body.results)) await replaceResults(competitionId, body.results);
  if (Array.isArray(body.challenges)) {
    await replaceChallenges(competitionId, body.challenges);
  }

  return NextResponse.json({ ok: true, competition: updated });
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
  if (!(await deleteCompetition(competitionId))) {
    return NextResponse.json(
      { ok: false, message: "Competition not found." },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true });
}

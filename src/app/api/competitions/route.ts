import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { createCompetition, listCompetitionViews } from "@/lib/competitions";
import {
  competitionPayload,
  replaceChallenges,
  replaceResults,
} from "@/lib/competition-write";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const publicOnly = new URL(req.url).searchParams.get("scope") !== "all";
  return NextResponse.json({
    ok: true,
    competitions: await listCompetitionViews({ publicOnly }),
  });
}

export async function POST(req: Request) {
  const denied = await requireAdmin("competitions.create");
  if (denied) return denied;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const data = competitionPayload(body);
  if (!data.name) {
    return NextResponse.json(
      { ok: false, message: "Competition name is required." },
      { status: 400 },
    );
  }

  const created = await createCompetition(data);
  const id = created.id;

  if (Array.isArray(body.results)) await replaceResults(id, body.results);
  if (Array.isArray(body.challenges)) await replaceChallenges(id, body.challenges);

  return NextResponse.json({ ok: true, competition: created }, { status: 201 });
}

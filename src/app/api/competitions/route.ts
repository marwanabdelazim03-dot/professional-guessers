import { NextResponse } from "next/server";
import { publicCompetition } from "@/lib/public";
import { requireAdmin } from "@/lib/admin";
import { createCompetition, listCompetitionViews } from "@/lib/competitions";
import {
  competitionPayload,
  replaceChallenges,
  replaceResults,
} from "@/lib/competition-write";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  // `scope=all` (hidden/unpublished records) is an admin-only view, enforced here.
  if (new URL(req.url).searchParams.get("scope") === "all") {
    const denied = await requireAdmin("competitions.listAll");
    if (denied) return denied;
    return NextResponse.json({ ok: true, competitions: await listCompetitionViews() });
  }
  const rows = await listCompetitionViews({ publicOnly: true });
  return NextResponse.json({ ok: true, competitions: rows.map(publicCompetition) });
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

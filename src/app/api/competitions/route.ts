import { NextResponse } from "next/server";
import { db } from "@/db";
import { competitions } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { ensureSeeded } from "@/db/seed";
import { listCompetitionViews } from "@/lib/competitions";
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
  await ensureSeeded();

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const data = competitionPayload(body);
  if (!data.name) {
    return NextResponse.json(
      { ok: false, message: "Competition name is required." },
      { status: 400 },
    );
  }

  const inserted = await db
    .insert(competitions)
    .values(data as never)
    .returning();
  const id = inserted[0].id;

  if (Array.isArray(body.results)) await replaceResults(id, body.results);
  if (Array.isArray(body.challenges)) await replaceChallenges(id, body.challenges);

  return NextResponse.json({ ok: true, competition: inserted[0] }, { status: 201 });
}

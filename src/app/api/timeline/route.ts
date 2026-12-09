import { NextResponse } from "next/server";
import { db } from "@/db";
import { timelineEntries } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { getAllTimeline } from "@/lib/members";
import { ensureSeeded } from "@/db/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ ok: true, entries: await getAllTimeline() });
}

export async function POST(req: Request) {
  const denied = await requireAdmin("timeline.create");
  if (denied) return denied;
  await ensureSeeded();

  const body = await req.json().catch(() => ({}));
  const year = String(body?.year ?? "").trim();
  const title = String(body?.title ?? "").trim();
  if (!year || !title) {
    return NextResponse.json(
      { ok: false, message: "Year and title are required." },
      { status: 400 },
    );
  }

  const inserted = await db
    .insert(timelineEntries)
    .values({
      year,
      title,
      description: String(body?.description ?? ""),
      codeSnippet: body?.codeSnippet ? String(body.codeSnippet) : null,
      sortOrder: Number(body?.sortOrder) || 0,
      status: body?.status === "draft" ? "draft" : "published",
      visible: body?.visible !== false,
    })
    .returning();

  return NextResponse.json({ ok: true, entry: inserted[0] }, { status: 201 });
}

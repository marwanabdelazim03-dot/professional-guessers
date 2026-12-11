import { NextResponse } from "next/server";
import { isAdmin, requireAdmin } from "@/lib/admin";
import { createTimelineEntry, getAllTimeline, getTimeline } from "@/lib/members";

export const dynamic = "force-dynamic";

export async function GET() {
  // Drafts and hidden entries are admin-only; the public sees published ones.
  if (await isAdmin()) {
    return NextResponse.json({ ok: true, entries: await getAllTimeline() });
  }
  const entries = (await getTimeline()).map((e) => ({
    id: e.id,
    year: e.year,
    title: e.title,
    description: e.description,
    codeSnippet: e.codeSnippet,
    sortOrder: e.sortOrder,
  }));
  return NextResponse.json({ ok: true, entries });
}

export async function POST(req: Request) {
  const denied = await requireAdmin("timeline.create");
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const year = String(body?.year ?? "").trim();
  const title = String(body?.title ?? "").trim();
  if (!year || !title) {
    return NextResponse.json(
      { ok: false, message: "Year and title are required." },
      { status: 400 },
    );
  }

  const entry = await createTimelineEntry({
    year,
    title,
    description: String(body?.description ?? ""),
    codeSnippet: body?.codeSnippet ? String(body.codeSnippet) : null,
    sortOrder: Number(body?.sortOrder) || 0,
    status: body?.status === "draft" ? "draft" : "published",
    visible: body?.visible !== false,
  });
  return NextResponse.json({ ok: true, entry }, { status: 201 });
}

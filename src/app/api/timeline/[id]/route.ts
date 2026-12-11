import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { deleteTimelineEntry, updateTimelineEntry } from "@/lib/members";
import type { TimelineEntry } from "@/lib/models";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const denied = await requireAdmin("timeline.update");
  if (denied) return denied;
  const { id } = await ctx.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return NextResponse.json({ ok: false, message: "Invalid entry." }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));
  const patch: Record<string, unknown> = {};
  for (const field of ["year", "title", "description", "codeSnippet", "status"] as const) {
    if (field in body) patch[field] = String(body[field] ?? "");
  }
  if ("sortOrder" in body) patch.sortOrder = Number(body.sortOrder) || 0;
  if ("visible" in body) patch.visible = Boolean(body.visible);

  const entry = await updateTimelineEntry(numericId, patch as Partial<TimelineEntry>);
  if (!entry) {
    return NextResponse.json({ ok: false, message: "Entry not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, entry });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const denied = await requireAdmin("timeline.delete");
  if (denied) return denied;
  const { id } = await ctx.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return NextResponse.json({ ok: false, message: "Invalid entry." }, { status: 400 });
  }
  if (!(await deleteTimelineEntry(numericId))) {
    return NextResponse.json({ ok: false, message: "Entry not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

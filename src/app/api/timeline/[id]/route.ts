import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { timelineEntries } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";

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
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  for (const field of [
    "year",
    "title",
    "description",
    "codeSnippet",
    "status",
  ] as const) {
    if (field in body) patch[field] = String(body[field] ?? "");
  }
  if ("sortOrder" in body) patch.sortOrder = Number(body.sortOrder) || 0;
  if ("visible" in body) patch.visible = Boolean(body.visible);

  const updated = await db
    .update(timelineEntries)
    .set(patch)
    .where(eq(timelineEntries.id, numericId))
    .returning();

  if (!updated.length) {
    return NextResponse.json(
      { ok: false, message: "Entry not found." },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true, entry: updated[0] });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const denied = await requireAdmin("timeline.delete");
  if (denied) return denied;
  const { id } = await ctx.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return NextResponse.json({ ok: false, message: "Invalid entry." }, { status: 400 });
  }
  const removed = await db
    .delete(timelineEntries)
    .where(eq(timelineEntries.id, numericId))
    .returning();
  if (!removed.length) {
    return NextResponse.json(
      { ok: false, message: "Entry not found." },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true });
}

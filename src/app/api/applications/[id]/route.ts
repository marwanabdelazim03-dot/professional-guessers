import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { applications } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { clean } from "@/lib/validation";

export const dynamic = "force-dynamic";

const STATUSES = ["PENDING", "UNDER REVIEW", "ACCEPTED", "REJECTED"];

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const denied = await requireAdmin("applications.update");
  if (denied) return denied;
  const { id } = await ctx.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return NextResponse.json({ ok: false, message: "Invalid application." }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if ("status" in body) {
    const status = String(body.status ?? "").toUpperCase();
    if (!STATUSES.includes(status)) {
      return NextResponse.json({ ok: false, message: "Unknown status." }, { status: 400 });
    }
    patch.status = status;
  }
  if ("adminNotes" in body) patch.adminNotes = clean(body.adminNotes, 4000);

  const updated = await db
    .update(applications)
    .set(patch)
    .where(eq(applications.id, numericId))
    .returning();
  if (!updated.length) {
    return NextResponse.json({ ok: false, message: "Application not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, application: updated[0] });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const denied = await requireAdmin("applications.delete");
  if (denied) return denied;
  const { id } = await ctx.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return NextResponse.json({ ok: false, message: "Invalid application." }, { status: 400 });
  }
  const removed = await db
    .delete(applications)
    .where(eq(applications.id, numericId))
    .returning({ id: applications.id });
  if (!removed.length) {
    return NextResponse.json({ ok: false, message: "Application not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

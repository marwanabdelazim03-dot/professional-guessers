import { NextResponse } from "next/server";
import { deleteApplication, updateApplication } from "@/lib/applications";
import type { Application } from "@/lib/models";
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
  const patch: Record<string, unknown> = {};
  if ("status" in body) {
    const status = String(body.status ?? "").toUpperCase();
    if (!STATUSES.includes(status)) {
      return NextResponse.json({ ok: false, message: "Unknown status." }, { status: 400 });
    }
    patch.status = status;
  }
  if ("adminNotes" in body) patch.adminNotes = clean(body.adminNotes, 4000);

  const application = await updateApplication(numericId, patch as Partial<Application>);
  if (!application) {
    return NextResponse.json({ ok: false, message: "Application not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, application });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const denied = await requireAdmin("applications.delete");
  if (denied) return denied;
  const { id } = await ctx.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return NextResponse.json({ ok: false, message: "Invalid application." }, { status: 400 });
  }
  if (!(await deleteApplication(numericId))) {
    return NextResponse.json({ ok: false, message: "Application not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

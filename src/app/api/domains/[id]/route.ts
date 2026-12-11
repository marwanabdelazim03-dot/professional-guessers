import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { deleteDomain, updateDomain } from "@/lib/domains";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const denied = await requireAdmin("domains.update");
  if (denied) return denied;
  const { id } = await ctx.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return NextResponse.json({ ok: false, message: "Invalid domain." }, { status: 400 });
  }
  const body = await req.json().catch(() => ({}));
  const patch: Record<string, unknown> = {};
  if ("label" in body) patch.label = String(body.label ?? "");
  if ("description" in body) patch.description = body.description ? String(body.description) : null;
  if ("sortOrder" in body) patch.sortOrder = Number(body.sortOrder) || 0;
  if ("visible" in body) patch.visible = Boolean(body.visible);

  const domain = await updateDomain(numericId, patch);
  if (!domain) {
    return NextResponse.json({ ok: false, message: "Domain not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, domain });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const denied = await requireAdmin("domains.delete");
  if (denied) return denied;
  const { id } = await ctx.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) {
    return NextResponse.json({ ok: false, message: "Invalid domain." }, { status: 400 });
  }
  if (!(await deleteDomain(numericId))) {
    return NextResponse.json({ ok: false, message: "Domain not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

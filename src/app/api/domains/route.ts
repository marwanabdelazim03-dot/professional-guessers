import { NextResponse } from "next/server";
import { db } from "@/db";
import { domains } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { listDomains, memberCountByDomain, slugify } from "@/lib/domains";
import { ensureSeeded } from "@/db/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeeded();
  const [rows, counts] = await Promise.all([listDomains(), memberCountByDomain()]);
  return NextResponse.json({
    ok: true,
    domains: rows.map((d) => ({ ...d, memberCount: counts[d.id] ?? 0 })),
  });
}

export async function POST(req: Request) {
  const denied = await requireAdmin("domains.create");
  if (denied) return denied;
  await ensureSeeded();

  const body = await req.json().catch(() => ({}));
  const label = String(body?.label ?? "").trim();
  if (!label) {
    return NextResponse.json(
      { ok: false, message: "Domain label is required." },
      { status: 400 },
    );
  }
  const slug = slugify(String(body?.slug ?? label)) || slugify(label);
  const existing = await db.select({ id: domains.id }).from(domains);
  const order = Number(body?.sortOrder);

  try {
    const inserted = await db
      .insert(domains)
      .values({
        slug,
        label,
        description: body?.description ? String(body.description) : null,
        sortOrder: Number.isFinite(order) ? order : existing.length + 1,
        visible: body?.visible !== false,
      })
      .returning();
    return NextResponse.json({ ok: true, domain: inserted[0] }, { status: 201 });
  } catch {
    return NextResponse.json(
      { ok: false, message: "That domain slug already exists." },
      { status: 409 },
    );
  }
}

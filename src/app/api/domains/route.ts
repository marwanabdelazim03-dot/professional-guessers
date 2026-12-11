import { NextResponse } from "next/server";
import { isAdmin, requireAdmin } from "@/lib/admin";
import {
  createDomain,
  DuplicateSlug,
  listDomains,
  memberCountByDomain,
  slugify,
} from "@/lib/domains";

export const dynamic = "force-dynamic";

export async function GET() {
  // Unlisted domains and exact member counts are admin-only.
  const admin = await isAdmin();
  const opts = { publicOnly: !admin };
  const [rows, counts] = await Promise.all([listDomains(opts), memberCountByDomain(opts)]);
  return NextResponse.json({
    ok: true,
    domains: rows.map((d) => {
      const withCount = { ...d, memberCount: counts[d.id] ?? 0 };
      if (admin) return withCount;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { visible, createdAt, ...pub } = withCount;
      return pub;
    }),
  });
}

export async function POST(req: Request) {
  const denied = await requireAdmin("domains.create");
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const label = String(body?.label ?? "").trim();
  if (!label) {
    return NextResponse.json(
      { ok: false, message: "Domain label is required." },
      { status: 400 },
    );
  }
  const slug = slugify(String(body?.slug ?? label)) || slugify(label);
  const order = Number(body?.sortOrder);
  const existing = await listDomains();

  try {
    const domain = await createDomain({
      slug,
      label,
      description: body?.description ? String(body.description) : null,
      sortOrder: Number.isFinite(order) ? order : existing.length + 1,
      visible: body?.visible !== false,
    });
    return NextResponse.json({ ok: true, domain }, { status: 201 });
  } catch (err) {
    if (err instanceof DuplicateSlug) {
      return NextResponse.json(
        { ok: false, message: "That domain slug already exists." },
        { status: 409 },
      );
    }
    throw err;
  }
}

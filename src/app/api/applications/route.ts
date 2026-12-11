import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { createApplication, listApplications } from "@/lib/applications";
import { LIMITS, rateLimit, tooMany } from "@/lib/rate-limit";
import { clientIp, isSameOrigin } from "@/lib/security";
import { validateApplication } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Applications are private: only admins may list them (paginated). */
export async function GET(req: Request) {
  const denied = await requireAdmin("applications.list");
  if (denied) return denied;
  const url = new URL(req.url);
  const { rows, nextCursor } = await listApplications({
    cursor: url.searchParams.get("cursor"),
  });
  return NextResponse.json({ ok: true, applications: rows, nextCursor });
}

export async function POST(req: Request) {
  if (!isSameOrigin(req.headers)) {
    return NextResponse.json({ ok: false, message: "Cross-site request refused." }, { status: 403 });
  }
  const limit = await rateLimit(`apply:${clientIp(req.headers)}`, LIMITS.apply.limit, LIMITS.apply.windowMs);
  if (!limit.ok) {
    return tooMany(limit, `Too many submissions. Try again in ${limit.retryAfter}s.`);
  }

  const body = await req.json().catch(() => ({}));
  const raw = (body ?? {}) as Record<string, unknown>;

  // Honeypot: real applicants never fill this hidden field.
  if (typeof raw.website === "string" && raw.website.trim().length > 0) {
    return NextResponse.json({ ok: true, id: 0 });
  }

  const { data, errors } = validateApplication(raw);
  if (Object.keys(errors).length > 0) {
    return NextResponse.json(
      { ok: false, message: "Some fields need attention.", errors },
      { status: 422 },
    );
  }

  const created = await createApplication(data);
  return NextResponse.json(
    { ok: true, id: created.id, submittedAt: created.createdAt },
    { status: 201 },
  );
}

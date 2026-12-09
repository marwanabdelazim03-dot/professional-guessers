import { NextResponse } from "next/server";
import { asc, desc } from "drizzle-orm";
import { db } from "@/db";
import { applications } from "@/db/schema";
import { isAdmin } from "@/lib/admin";
import {
  clientKey,
  rateLimit,
  validateApplication,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Applications are private: only admins may list them. */
export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json(
      { ok: false, message: "Admin authorisation required." },
      { status: 401 },
    );
  }
  const rows = await db
    .select()
    .from(applications)
    .orderBy(asc(applications.status), desc(applications.createdAt));
  return NextResponse.json({ ok: true, applications: rows });
}

export async function POST(req: Request) {
  const ip = clientKey(req);
  const limit = rateLimit(`apply:${ip}`, 3, 10 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      {
        ok: false,
        message: `Too many submissions. Try again in ${limit.retryAfter}s.`,
      },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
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

  const [inserted] = await db
    .insert(applications)
    .values({ ...data, status: "PENDING" })
    .returning({ id: applications.id, createdAt: applications.createdAt });

  return NextResponse.json(
    { ok: true, id: inserted.id, submittedAt: inserted.createdAt },
    { status: 201 },
  );
}

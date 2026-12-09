import { NextResponse } from "next/server";
import { eq, ne, and } from "drizzle-orm";
import { db } from "@/db";
import { adminAllowlist, users } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { currentUser } from "@/lib/auth";
import { clean } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Admin-only user directory. */
export async function GET() {
  const denied = await requireAdmin("users.list");
  if (denied) return denied;
  const [rows, allow] = await Promise.all([
    db.select().from(users),
    db.select().from(adminAllowlist),
  ]);
  return NextResponse.json({
    ok: true,
    users: rows.map((u) => ({
      id: u.id,
      email: u.email,
      displayName: u.displayName,
      role: u.role,
      emailVerified: u.emailVerified,
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt,
    })),
    allowlist: allow,
  });
}

/**
 * Role changes are admin-only. Bootstrap-allowlisted accounts cannot be
 * demoted, and nobody can change their own role through this endpoint.
 */
export async function PATCH(req: Request) {
  const denied = await requireAdmin("users.role");
  if (denied) return denied;

  const actor = await currentUser();
  const body = await req.json().catch(() => ({}));
  const id = Number(body?.id);
  const role = String(body?.role ?? "").toUpperCase();
  if (!Number.isInteger(id) || !["USER", "ADMIN"].includes(role)) {
    return NextResponse.json(
      { ok: false, message: "Invalid user or role." },
      { status: 400 },
    );
  }
  if (actor && actor.id === id) {
    return NextResponse.json(
      { ok: false, message: "You cannot change your own role." },
      { status: 403 },
    );
  }

  const target = await db.select().from(users).where(eq(users.id, id));
  if (!target.length) {
    return NextResponse.json({ ok: false, message: "User not found." }, { status: 404 });
  }
  const protectedAccount = await db
    .select()
    .from(adminAllowlist)
    .where(eq(adminAllowlist.email, target[0].email));
  if (protectedAccount.length && role !== "ADMIN") {
    return NextResponse.json(
      { ok: false, message: "Bootstrap administrators cannot be demoted." },
      { status: 403 },
    );
  }
  if (role === "ADMIN" && !target[0].emailVerified) {
    return NextResponse.json(
      { ok: false, message: "Only verified emails can be administrators." },
      { status: 400 },
    );
  }

  const updated = await db
    .update(users)
    .set({ role })
    .where(eq(users.id, id))
    .returning({ id: users.id, role: users.role });
  return NextResponse.json({ ok: true, user: updated[0] });
}

export async function DELETE(req: Request) {
  const denied = await requireAdmin("users.delete");
  if (denied) return denied;
  const actor = await currentUser();
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id)) {
    return NextResponse.json({ ok: false, message: "Invalid user." }, { status: 400 });
  }
  if (actor && actor.id === id) {
    return NextResponse.json(
      { ok: false, message: "You cannot delete your own account here." },
      { status: 403 },
    );
  }
  const target = await db.select().from(users).where(eq(users.id, id));
  if (!target.length) {
    return NextResponse.json({ ok: false, message: "User not found." }, { status: 404 });
  }
  const protectedAccount = await db
    .select()
    .from(adminAllowlist)
    .where(eq(adminAllowlist.email, target[0].email));
  if (protectedAccount.length) {
    return NextResponse.json(
      { ok: false, message: "Bootstrap administrators cannot be removed." },
      { status: 403 },
    );
  }
  await db.delete(users).where(and(eq(users.id, id), ne(users.role, "ADMIN")));
  return NextResponse.json({ ok: true });
}

/** Manage the bootstrap allowlist (admin only). */
export async function POST(req: Request) {
  const denied = await requireAdmin("users.allowlist");
  if (denied) return denied;
  const body = await req.json().catch(() => ({}));
  const email = clean(body?.email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) {
    return NextResponse.json({ ok: false, message: "Invalid email." }, { status: 400 });
  }
  await db
    .insert(adminAllowlist)
    .values({ email, role: "ADMIN", note: clean(body?.note, 200) || null })
    .onConflictDoNothing();
  return NextResponse.json({ ok: true });
}

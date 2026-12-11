import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { currentUser } from "@/lib/auth";
import { clean } from "@/lib/validation";
import {
  addAllowlist,
  deleteUser,
  getUser,
  isAllowlisted,
  listAllowlist,
  listUsers,
  setUserRole,
} from "@/lib/users";

export const dynamic = "force-dynamic";

/** Admin-only user directory. */
export async function GET() {
  const denied = await requireAdmin("users.list");
  if (denied) return denied;
  const [rows, allow] = await Promise.all([listUsers(), listAllowlist()]);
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
  const id = typeof body?.id === "string" ? body.id : "";
  const role = String(body?.role ?? "").toUpperCase();
  if (!id || !["USER", "ADMIN"].includes(role)) {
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

  const target = await getUser(id);
  if (!target) {
    return NextResponse.json({ ok: false, message: "User not found." }, { status: 404 });
  }
  if ((await isAllowlisted(target.email)) && role !== "ADMIN") {
    return NextResponse.json(
      { ok: false, message: "Bootstrap administrators cannot be demoted." },
      { status: 403 },
    );
  }
  if (role === "ADMIN" && !target.emailVerified) {
    return NextResponse.json(
      { ok: false, message: "Only verified emails can be administrators." },
      { status: 400 },
    );
  }

  await setUserRole(id, role as "USER" | "ADMIN");
  return NextResponse.json({ ok: true, user: { id, role } });
}

export async function DELETE(req: Request) {
  const denied = await requireAdmin("users.delete");
  if (denied) return denied;
  const actor = await currentUser();
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!id) {
    return NextResponse.json({ ok: false, message: "Invalid user." }, { status: 400 });
  }
  if (actor && actor.id === id) {
    return NextResponse.json(
      { ok: false, message: "You cannot delete your own account here." },
      { status: 403 },
    );
  }
  const target = await getUser(id);
  if (!target) {
    return NextResponse.json({ ok: false, message: "User not found." }, { status: 404 });
  }
  if (await isAllowlisted(target.email)) {
    return NextResponse.json(
      { ok: false, message: "Bootstrap administrators cannot be removed." },
      { status: 403 },
    );
  }
  if (target.role === "ADMIN") {
    return NextResponse.json(
      { ok: false, message: "Demote an administrator before removing the account." },
      { status: 403 },
    );
  }
  await deleteUser(id);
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
  await addAllowlist(email, clean(body?.note, 200) || null);
  return NextResponse.json({ ok: true });
}

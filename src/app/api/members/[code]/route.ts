import { NextResponse } from "next/server";
import { db } from "@/db";
import { members } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getMemberByCode, getMemberProfile, toView } from "@/lib/members";
import { requireAdmin } from "@/lib/admin";
import { db as database } from "@/db";
import {
  memberAchievements,
  memberLinks,
  members as membersTable,
} from "@/db/schema";
import { setMemberDomains } from "@/lib/domains";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { code } = await ctx.params;
  const member = await getMemberProfile(decodeURIComponent(code));
  if (!member) {
    return NextResponse.json(
      { ok: false, message: "Unknown credential." },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true, member });
}

export async function PATCH(req: Request, ctx: Ctx) {
  const denied = await requireAdmin("members.update");
  if (denied) return denied;
  const { code } = await ctx.params;
  const existing = await getMemberByCode(decodeURIComponent(code));
  if (!existing) {
    return NextResponse.json(
      { ok: false, message: "Unknown credential." },
      { status: 404 },
    );
  }

  const body = await req.json().catch(() => ({}));
  const patch: Record<string, unknown> = {};

  if (typeof body.status === "string") {
    patch.status = body.status === "retired" ? "retired" : "active";
  }
  if ("rank" in body) patch.rank = String(body.rank ?? "OPERATOR");
  if ("retiredAt" in body) {
    patch.retiredAt = body.retiredAt ? new Date(body.retiredAt) : null;
  }
  if ("realName" in body) patch.realName = String(body.realName ?? "");
  if ("role" in body) patch.role = String(body.role ?? "");
  if ("affiliation" in body) {
    patch.affiliation = body.affiliation ? String(body.affiliation) : null;
  }
  if ("quote" in body) patch.quote = body.quote ? String(body.quote) : null;
  if ("bio" in body) patch.bio = body.bio ? String(body.bio) : null;
  if ("location" in body) patch.location = body.location ? String(body.location) : null;
  if ("linkedin" in body) patch.linkedin = body.linkedin ? String(body.linkedin) : null;
  if ("github" in body) patch.github = body.github ? String(body.github) : null;
  if ("writeupsUrl" in body) {
    patch.writeupsUrl = body.writeupsUrl ? String(body.writeupsUrl) : null;
  }
  if ("avatarUrl" in body) {
    patch.avatarUrl = body.avatarUrl ? String(body.avatarUrl) : null;
  }
  if ("accent" in body) patch.accent = String(body.accent ?? "#FF3434");
  if ("solvedFlags" in body) {
    patch.solvedFlags = Math.max(0, Number(body.solvedFlags) || 0);
  }
  if ("totalPoints" in body) {
    patch.totalPoints = Math.max(0, Number(body.totalPoints) || 0);
  }
  if ("solvedFlagsDelta" in body) {
    patch.solvedFlags = Math.max(
      0,
      (existing.solvedFlags ?? 0) + (Number(body.solvedFlagsDelta) || 0),
    );
  }
  if ("totalPointsDelta" in body) {
    patch.totalPoints = Math.max(
      0,
      (existing.totalPoints ?? 0) + (Number(body.totalPointsDelta) || 0),
    );
  }
  if (Array.isArray(body.specialties)) {
    patch.specialties = body.specialties.map((s: unknown) => String(s));
  }

  let updated;
  try {
    // Relations-only requests have an empty patch; never issue an empty UPDATE.
    if (Object.keys(patch).length === 0) {
      updated = await db
        .select()
        .from(members)
        .where(eq(members.code, existing.code));
    } else {
      updated = await db
        .update(members)
        .set(patch)
        .where(eq(members.code, existing.code))
        .returning();
    }
  } catch (err) {
    console.error("[pg-admin] member update failed", err);
    return NextResponse.json(
      { ok: false, message: "Could not update the member record." },
      { status: 500 },
    );
  }

  try {
  // Domains: array of slugs replaces the member's assignment.
  if (Array.isArray(body.domains)) {
    await setMemberDomains(
      existing.id,
      body.domains.filter((d: unknown): d is string => typeof d === "string"),
    );
  }

  // Links: full replacement of the member's link set.
  if (Array.isArray(body.links)) {
    await database.delete(memberLinks).where(eq(memberLinks.memberId, existing.id));
    let order = 1;
    for (const link of body.links.slice(0, 20)) {
      const label = String(link?.label ?? "").trim();
      const url = String(link?.url ?? "").trim();
      if (!label || !url) continue;
      await database.insert(memberLinks).values({
        memberId: existing.id,
        label: label.slice(0, 80),
        url: url.slice(0, 600),
        category: String(link?.category ?? "OTHER").toUpperCase().slice(0, 24),
        sortOrder: order++,
      });
    }
  }

  // Achievements: full replacement.
  if (Array.isArray(body.achievements)) {
    await database
      .delete(memberAchievements)
      .where(eq(memberAchievements.memberId, existing.id));
    let order = 1;
    for (const item of body.achievements.slice(0, 30)) {
      const title = String(item?.title ?? "").trim();
      if (!title) continue;
      await database.insert(memberAchievements).values({
        memberId: existing.id,
        title: title.slice(0, 160),
        detail: item?.detail ? String(item.detail).slice(0, 1000) : null,
        year: item?.year ? String(item.year).slice(0, 12) : null,
        kind: String(item?.kind ?? "CTF").toUpperCase().slice(0, 24),
        evidenceUrl: item?.evidenceUrl ? String(item.evidenceUrl).slice(0, 600) : null,
        sortOrder: order++,
      });
    }
  }

  const member = await database
    .select()
    .from(membersTable)
    .where(eq(membersTable.id, existing.id));

  return NextResponse.json({ ok: true, member: toView(member[0]) });
  } catch (err) {
    console.error("[pg-admin] member relations update failed", err);
    return NextResponse.json(
      {
        ok: false,
        message: "Could not save member relations.",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const denied = await requireAdmin("members.update");
  if (denied) return denied;
  const { code } = await ctx.params;
  const removed = await db
    .delete(members)
    .where(eq(members.code, decodeURIComponent(code)))
    .returning();

  if (removed.length === 0) {
    return NextResponse.json(
      { ok: false, message: "Unknown credential." },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import {
  deleteMember,
  getMemberByCode,
  getMemberProfile,
  replaceAchievements,
  replaceLinks,
  updateMember,
} from "@/lib/members";
import { requireAdmin } from "@/lib/admin";
import { setMemberDomains } from "@/lib/domains";
import type { Member } from "@/lib/models";
import { safeUrl } from "@/lib/url";
import { publicMember } from "@/lib/public";
import { isAdmin } from "@/lib/admin";

const HEX = /^#[0-9a-fA-F]{6}$/;

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { code } = await ctx.params;
  const member = await getMemberProfile(decodeURIComponent(code));
  // Hidden members are indistinguishable from non-existent ones for the public.
  const admin = member && !member.visible ? await isAdmin() : false;
  if (!member || (!member.visible && !admin)) {
    return NextResponse.json(
      { ok: false, message: "Unknown credential." },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true, member: admin ? member : publicMember(member) });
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
  const invalid: string[] = [];

  const text = (key: string, max: number, fallback: string | null = null) => {
    if (!(key in body)) return;
    const v = body[key] == null ? "" : String(body[key]).trim().slice(0, max);
    patch[key] = v || fallback;
  };
  const url = (key: string) => {
    if (!(key in body)) return;
    if (!body[key]) {
      patch[key] = null;
      return;
    }
    const u = safeUrl(body[key]);
    if (u) patch[key] = u;
    else invalid.push(key);
  };
  const count = (key: string, from: string) => {
    if (from in body) patch[key] = Math.min(1_000_000, Math.max(0, Number(body[from]) || 0));
  };

  if (typeof body.status === "string") {
    patch.status = body.status === "retired" ? "retired" : "active";
  }
  text("rank", 40, "OPERATOR");
  if ("retiredAt" in body) {
    const d = body.retiredAt ? new Date(body.retiredAt) : null;
    patch.retiredAt = d && !Number.isNaN(d.getTime()) ? d : null;
  }
  text("realName", 120, existing.realName);
  text("role", 60, existing.role);
  text("affiliation", 160);
  text("quote", 400);
  text("bio", 4000);
  text("location", 120);
  url("linkedin");
  url("github");
  url("writeupsUrl");
  url("avatarUrl");
  if ("accent" in body) {
    patch.accent = HEX.test(String(body.accent)) ? String(body.accent) : "#FF3434";
  }
  count("solvedFlags", "solvedFlags");
  count("totalPoints", "totalPoints");
  if ("solvedFlagsDelta" in body) {
    patch.solvedFlags = Math.max(0, (existing.solvedFlags ?? 0) + (Number(body.solvedFlagsDelta) || 0));
  }
  if ("totalPointsDelta" in body) {
    patch.totalPoints = Math.max(0, (existing.totalPoints ?? 0) + (Number(body.totalPointsDelta) || 0));
  }
  if (Array.isArray(body.specialties)) {
    patch.specialties = body.specialties.slice(0, 20).map((s: unknown) => String(s).slice(0, 40));
  }
  if (invalid.length) {
    return NextResponse.json(
      { ok: false, message: `Invalid URL (only http/https links are allowed): ${invalid.join(", ")}.` },
      { status: 422 },
    );
  }

  try {
    const member = await updateMember(existing.code, patch as Partial<Member>);
    if (!member) {
      return NextResponse.json(
        { ok: false, message: "Unknown credential." },
        { status: 404 },
      );
    }

    // Domains: array of slugs replaces the member's assignment.
    if (Array.isArray(body.domains)) {
      await setMemberDomains(
        existing.code,
        body.domains.filter((d: unknown): d is string => typeof d === "string"),
      );
    }

    // Links: full replacement of the member's link set (one batched commit).
    if (Array.isArray(body.links)) {
      const rows = [];
      let order = 1;
      for (const link of body.links.slice(0, 20)) {
        const label = String(link?.label ?? "").trim();
        const url = safeUrl(link?.url);
        if (!label || !url) continue;
        rows.push({
          label: label.slice(0, 80),
          url: url.slice(0, 600),
          category: String(link?.category ?? "OTHER").toUpperCase().slice(0, 24),
          sortOrder: order++,
        });
      }
      await replaceLinks(existing, rows);
    }

    // Achievements: full replacement.
    if (Array.isArray(body.achievements)) {
      const rows = [];
      let order = 1;
      for (const item of body.achievements.slice(0, 30)) {
        const title = String(item?.title ?? "").trim();
        if (!title) continue;
        rows.push({
          title: title.slice(0, 160),
          detail: item?.detail ? String(item.detail).slice(0, 1000) : null,
          year: item?.year ? String(item.year).slice(0, 12) : null,
          kind: String(item?.kind ?? "CTF").toUpperCase().slice(0, 24),
          evidenceUrl: safeUrl(item?.evidenceUrl),
          sortOrder: order++,
        });
      }
      await replaceAchievements(existing, rows);
    }

    const fresh = (await getMemberByCode(existing.code)) ?? member;
    return NextResponse.json({ ok: true, member: fresh });
  } catch (err) {
    console.error("[pg-admin] member update failed", err);
    return NextResponse.json(
      { ok: false, message: "Could not update the member record." },
      { status: 500 },
    );
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const denied = await requireAdmin("members.update");
  if (denied) return denied;
  const { code } = await ctx.params;
  const removed = await deleteMember(decodeURIComponent(code).trim().toUpperCase());
  if (!removed) {
    return NextResponse.json(
      { ok: false, message: "Unknown credential." },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true });
}

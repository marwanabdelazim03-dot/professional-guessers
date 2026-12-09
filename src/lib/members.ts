import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  domains,
  memberAchievements,
  memberDomains,
  memberLinks,
  members,
  timelineEntries,
  type Member,
  type MemberAchievement,
  type MemberLink,
  type TimelineEntry,
} from "@/db/schema";
import { ensureSeeded, seedMemberRelations } from "@/db/seed";

export type MemberView = Omit<Member, "joinedAt" | "retiredAt" | "createdAt"> & {
  joinedAt: string;
  retiredAt: string | null;
  createdAt: string;
};

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export function toView(m: Member): MemberView {
  return {
    ...m,
    joinedAt: iso(m.joinedAt) ?? new Date().toISOString(),
    retiredAt: iso(m.retiredAt),
    createdAt: iso(m.createdAt) ?? new Date().toISOString(),
  };
}

export async function listMembers(opts?: {
  status?: "active" | "retired";
  query?: string;
  includeHidden?: boolean;
}): Promise<MemberView[]> {
  await ensureSeeded();
  const conds: (SQL | undefined)[] = [];
  if (!opts?.includeHidden) conds.push(eq(members.visible, true));
  if (opts?.status) conds.push(eq(members.status, opts.status));
  if (opts?.query) {
    const like = `%${opts.query}%`;
    conds.push(
      or(
        ilike(members.handle, like),
        ilike(members.realName, like),
        ilike(members.role, like),
        ilike(members.code, like),
      ),
    );
  }
  const rows = await db
    .select()
    .from(members)
    .where(and(...conds))
    .orderBy(asc(members.status), desc(members.flagsCaptured));
  return rows.map(toView);
}

export type MemberWithDomains = MemberView & {
  domains: { id: number; slug: string; label: string }[];
};

/** Roster with domain tags attached, ready for cards and filters. */
export async function listMemberCards(opts?: {
  status?: "active" | "retired";
  query?: string;
  includeHidden?: boolean;
}): Promise<MemberWithDomains[]> {
  await ensureSeeded();
  await seedMemberRelations();
  const rows = await listMembers(opts);
  if (!rows.length) return [];
  const tags = await db
    .select({
      memberId: memberDomains.memberId,
      id: domains.id,
      slug: domains.slug,
      label: domains.label,
    })
    .from(memberDomains)
    .innerJoin(domains, eq(domains.id, memberDomains.domainId));

  const grouped = new Map<number, { id: number; slug: string; label: string }[]>();
  for (const t of tags) {
    const arr = grouped.get(t.memberId) ?? [];
    arr.push({ id: t.id, slug: t.slug, label: t.label });
    grouped.set(t.memberId, arr);
  }
  return rows.map((m) => ({ ...m, domains: grouped.get(m.id) ?? [] }));
}

export type MemberProfile = MemberWithDomains & {
  links: MemberLink[];
  achievements: MemberAchievement[];
};

export async function getMemberProfile(
  code: string,
): Promise<MemberProfile | null> {
  const member = await getMemberByCode(code);
  if (!member) return null;
  await seedMemberRelations();

  const [tagRows, linkRows, achRows] = await Promise.all([
    db
      .select({ id: domains.id, slug: domains.slug, label: domains.label })
      .from(memberDomains)
      .innerJoin(domains, eq(domains.id, memberDomains.domainId))
      .where(eq(memberDomains.memberId, member.id)),
    db
      .select()
      .from(memberLinks)
      .where(eq(memberLinks.memberId, member.id))
      .orderBy(asc(memberLinks.sortOrder), asc(memberLinks.id)),
    db
      .select()
      .from(memberAchievements)
      .where(eq(memberAchievements.memberId, member.id))
      .orderBy(asc(memberAchievements.sortOrder), asc(memberAchievements.id)),
  ]);

  return { ...member, domains: tagRows, links: linkRows, achievements: achRows };
}

export async function getMemberByCode(
  rawCode: string,
): Promise<MemberView | null> {
  await ensureSeeded();
  const code = rawCode.trim().toUpperCase();
  const rows = await db.select().from(members).where(eq(members.code, code));
  return rows.length ? toView(rows[0]) : null;
}

export async function getMemberByHandle(
  handle: string,
): Promise<MemberView | null> {
  await ensureSeeded();
  const rows = await db
    .select()
    .from(members)
    .where(eq(members.handle, handle.trim()));
  return rows.length ? toView(rows[0]) : null;
}

/** Only published + visible entries, in editor-controlled order. */
export async function getTimeline(): Promise<TimelineEntry[]> {
  await ensureSeeded();
  return db
    .select()
    .from(timelineEntries)
    .where(
      sql`${timelineEntries.visible} = true and ${timelineEntries.status} = 'published'`,
    )
    .orderBy(asc(timelineEntries.sortOrder), asc(timelineEntries.id));
}

export async function getAllTimeline(): Promise<TimelineEntry[]> {
  await ensureSeeded();
  return db
    .select()
    .from(timelineEntries)
    .orderBy(asc(timelineEntries.sortOrder), asc(timelineEntries.id));
}

/** Evidence counts per member, used by the credibility section. */
export async function memberEvidence(): Promise<
  Record<number, { achievements: number; links: number }>
> {
  await ensureSeeded();
  const [ach, links] = await Promise.all([
    db
      .select({
        memberId: memberAchievements.memberId,
        count: sql<number>`count(*)::int`,
      })
      .from(memberAchievements)
      .groupBy(memberAchievements.memberId),
    db
      .select({ memberId: memberLinks.memberId, count: sql<number>`count(*)::int` })
      .from(memberLinks)
      .groupBy(memberLinks.memberId),
  ]);
  const out: Record<number, { achievements: number; links: number }> = {};
  for (const r of ach) {
    out[r.memberId] = { achievements: r.count, links: out[r.memberId]?.links ?? 0 };
  }
  for (const r of links) {
    out[r.memberId] = {
      achievements: out[r.memberId]?.achievements ?? 0,
      links: r.count,
    };
  }
  return out;
}

/** Official core competitive team. */
export async function coreTeam(): Promise<MemberWithDomains[]> {
  const rows = await listMemberCards();
  return rows.filter((m) => m.coreTeam);
}

export async function rosterStats() {
  await ensureSeeded();
  const rows = await db
    .select({
      status: members.status,
      count: sql<number>`count(*)::int`,
      flags: sql<number>`coalesce(sum(${members.flagsCaptured}),0)::int`,
      ctfs: sql<number>`coalesce(max(${members.ctfsPlayed}),0)::int`,
      bloods: sql<number>`coalesce(sum(${members.firstBloods}),0)::int`,
    })
    .from(members)
    .where(eq(members.visible, true))
    .groupBy(members.status);

  const active = rows.find((r) => r.status === "active");
  const retired = rows.find((r) => r.status === "retired");
  return {
    activeCount: active?.count ?? 0,
    retiredCount: retired?.count ?? 0,
    flags: (active?.flags ?? 0) + (retired?.flags ?? 0),
    ctfs: active?.ctfs ?? 0,
    firstBloods: (active?.bloods ?? 0) + (retired?.bloods ?? 0),
  };
}

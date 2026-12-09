import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  competitions,
  domains,
  memberDomains,
  members,
  type Domain,
} from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

export async function listDomains(): Promise<Domain[]> {
  await ensureSeeded();
  return db
    .select()
    .from(domains)
    .orderBy(asc(domains.sortOrder), asc(domains.label));
}

export async function domainMapForMembers(): Promise<
  Record<number, { id: number; slug: string; label: string }[]>
> {
  await ensureSeeded();
  const rows = await db
    .select({
      memberId: memberDomains.memberId,
      id: domains.id,
      slug: domains.slug,
      label: domains.label,
    })
    .from(memberDomains)
    .innerJoin(domains, eq(domains.id, memberDomains.domainId));

  const out: Record<number, { id: number; slug: string; label: string }[]> = {};
  for (const r of rows) {
    (out[r.memberId] ??= []).push({ id: r.id, slug: r.slug, label: r.label });
  }
  return out;
}

export async function setMemberDomains(memberId: number, slugs: string[]) {
  await db.delete(memberDomains).where(eq(memberDomains.memberId, memberId));
  if (!slugs.length) return;
  const all = await listDomains();
  const ids = all.filter((d) => slugs.includes(d.slug)).map((d) => d.id);
  for (const domainId of ids) {
    await db.insert(memberDomains).values({ memberId, domainId });
  }
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

export async function memberCountByDomain(): Promise<Record<number, number>> {
  await ensureSeeded();
  const rows = await db
    .select({
      domainId: memberDomains.domainId,
      count: sql<number>`count(*)::int`,
    })
    .from(memberDomains)
    .groupBy(memberDomains.domainId);
  return Object.fromEntries(rows.map((r) => [r.domainId, r.count]));
}

export async function listCompetitions(publicOnly = false) {
  await ensureSeeded();
  const rows = await db
    .select()
    .from(competitions)
    .orderBy(asc(competitions.sortOrder), asc(competitions.id));
  return publicOnly ? rows.filter((r) => r.visible) : rows;
}

/** Aggregate verifiable evidence for the credibility section. */
export async function evidenceTotals() {
  await ensureSeeded();
  const [roster] = await db
    .select({
      solved: sql<number>`coalesce(sum(${members.solvedFlags}),0)::int`,
      ctfs: sql<number>`coalesce(sum(${members.ctfsPlayed}),0)::int`,
      bloods: sql<number>`coalesce(sum(${members.firstBloods}),0)::int`,
    })
    .from(members)
    .where(eq(members.visible, true));
  const [comp] = await db
    .select({
      events: sql<number>`count(*)::int`,
      podium: sql<number>`count(*) filter (where ${competitions.placement} in ('01','02','03','1','2','3'))::int`,
    })
    .from(competitions)
    .where(eq(competitions.visible, true));
  return {
    solved: roster?.solved ?? 0,
    ctfs: roster?.ctfs ?? 0,
    bloods: roster?.bloods ?? 0,
    events: comp?.events ?? 0,
    podium: comp?.podium ?? 0,
  };
}

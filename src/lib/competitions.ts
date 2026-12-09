import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  competitionChallenges,
  competitionResults,
  competitions,
  members,
  type Competition,
  type CompetitionChallenge,
  type CompetitionResult,
} from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

export type CompetitionView = Competition & {
  results: CompetitionResult[];
  challenges: CompetitionChallenge[];
};

const numeric = (v: string | null | undefined) => {
  if (!v) return null;
  const n = Number(String(v).replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : null;
};

export function solveRate(c: Competition): number | null {
  if (c.solvedCount == null || !c.totalChallenges) return null;
  return Math.round((c.solvedCount / c.totalChallenges) * 10000) / 100;
}

export function percentile(c: Competition): number | null {
  const rank = numeric(c.placement);
  if (!rank || !c.participatingTeams) return null;
  return Math.round((rank / c.participatingTeams) * 1000) / 10;
}

/**
 * Individual contribution is only meaningful when both scores use the same
 * unit. TRP and points are never mixed.
 */
export function contributionPercent(
  c: Competition,
  r: CompetitionResult,
): number | null {
  const team = numeric(c.teamScore);
  const individual = numeric(r.score);
  if (team == null || individual == null || team <= 0) return null;
  if (!c.scoreUnit) return null;
  return Math.round((individual / team) * 1000) / 10;
}

export async function listCompetitionViews(opts?: {
  publicOnly?: boolean;
}): Promise<CompetitionView[]> {
  await ensureSeeded();
  const rows = await db
    .select()
    .from(competitions)
    .orderBy(asc(competitions.sortOrder), asc(competitions.id));
  const visible = opts?.publicOnly ? rows.filter((r) => r.visible) : rows;
  if (!visible.length) return [];

  const [results, challenges] = await Promise.all([
    db
      .select()
      .from(competitionResults)
      .orderBy(asc(competitionResults.sortOrder), asc(competitionResults.id)),
    db
      .select()
      .from(competitionChallenges)
      .orderBy(asc(competitionChallenges.sortOrder), asc(competitionChallenges.id)),
  ]);

  return visible.map((c) => ({
    ...c,
    results: results.filter((r) => r.competitionId === c.id),
    challenges: challenges.filter((ch) => ch.competitionId === c.id),
  }));
}

export async function getCompetition(
  slugOrId: string,
): Promise<CompetitionView | null> {
  const all = await listCompetitionViews();
  const bySlug = all.find((c) => c.slug === slugOrId);
  if (bySlug) return bySlug;
  const id = Number(slugOrId);
  return Number.isInteger(id) ? all.find((c) => c.id === id) ?? null : null;
}

/**
 * Dashboard totals. Score sums are grouped by unit and explicitly labelled as
 * raw arithmetic sums — never a standardised competitive score.
 */
export async function teamDashboard() {
  const all = await listCompetitionViews({ publicOnly: true });
  const coreCount = await db
    .select({ id: members.id })
    .from(members)
    .where(eq(members.coreTeam, true));

  const byUnit = new Map<string, { total: number; events: number }>();
  let solved = 0;
  let verified = 0;
  let qualifications = 0;
  let bestRank: { value: number; name: string } | null = null;

  for (const c of all) {
    const score = numeric(c.teamScore);
    if (score != null) {
      const unit = c.scoreUnit || "points";
      const entry = byUnit.get(unit) ?? { total: 0, events: 0 };
      entry.total += score;
      entry.events += 1;
      byUnit.set(unit, entry);
    }
    if (c.solvedCount != null) solved += c.solvedCount;
    if (c.verification === "VERIFIED") verified += 1;
    if (c.qualification && /qualified for/i.test(c.qualification)) qualifications += 1;
    const rank = numeric(c.placement);
    if (rank != null && (!bestRank || rank < bestRank.value)) {
      bestRank = { value: rank, name: c.name };
    }
  }

  return {
    competitions: all.length,
    verified,
    unverified: all.filter((c) => c.verification !== "VERIFIED").length,
    solved,
    qualifications,
    bestRank,
    coreMembers: coreCount.length,
    scoreSums: [...byUnit.entries()].map(([unit, v]) => ({
      unit,
      total: v.total,
      events: v.events,
    })),
  };
}

/** Per-player aggregates across competitions, keeping units separate. */
export async function playerPerformance() {
  const all = await listCompetitionViews({ publicOnly: true });
  const map = new Map<
    string,
    {
      handle: string;
      memberId: number | null;
      entries: {
        competition: string;
        slug: string | null;
        score: string | null;
        unit: string;
        solved: number | null;
        rank: string | null;
        verified: boolean;
        contribution: number | null;
        note: string | null;
      }[];
      totalSolved: number;
      recordedScores: number;
    }
  >();

  for (const c of all) {
    for (const r of c.results) {
      const entry = map.get(r.handle) ?? {
        handle: r.handle,
        memberId: r.memberId,
        entries: [],
        totalSolved: 0,
        recordedScores: 0,
      };
      entry.entries.push({
        competition: c.name,
        slug: c.slug,
        score: r.score,
        unit: c.scoreUnit || "points",
        solved: r.solved,
        rank: r.individualRank,
        verified: r.verified,
        contribution: contributionPercent(c, r),
        note: r.note,
      });
      if (r.solved != null) entry.totalSolved += r.solved;
      if (r.score != null) entry.recordedScores += 1;
      map.set(r.handle, entry);
    }
  }

  return [...map.values()].sort((a, b) => b.totalSolved - a.totalSolved);
}

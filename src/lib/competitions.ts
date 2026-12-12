import "server-only";
import { reader, writes } from "@/lib/cache";
import { firestore } from "@/lib/firebase/admin";
import { C, MAX_LIST, allocateId, deleteCollection, revive } from "@/lib/firebase/store";
import type {
  Competition,
  CompetitionChallenge,
  CompetitionResult,
} from "@/lib/models";
import { ensureSeeded } from "@/db/seed";
import { safeUrl } from "@/lib/url";

/** Defence in depth: drop non-http(s) links that may exist in legacy data. */
const cleanComp = <T extends Competition>(c: T): T => ({
  ...c,
  resultsUrl: safeUrl(c.resultsUrl),
  logoUrl: safeUrl(c.logoUrl),
  certificateUrl: safeUrl(c.certificateUrl),
});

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

const compCol = () => firestore().collection(C.competitions);
const bySortThenId = <T extends { sortOrder: number; id: number }>(a: T, b: T) =>
  a.sortOrder - b.sortOrder || a.id - b.id;

/**
 * Competitions with results and challenges attached. Uses two collection-group
 * queries (results, challenges) instead of one query per competition.
 */
async function listCompetitionViews_impl(opts?: {
  publicOnly?: boolean;
  /** false = competition fields only (results/challenges left empty) — skips ~all the reads. */
  withChildren?: boolean;
}): Promise<CompetitionView[]> {
  await ensureSeeded();
  const db = firestore();
  let q: FirebaseFirestore.Query = compCol();
  if (opts?.publicOnly) q = q.where("visible", "==", true);
  const compSnap = await q.orderBy("sortOrder").limit(MAX_LIST).get();
  const rows = compSnap.docs.map((d) => cleanComp(revive<Competition>(d.data()))).sort(bySortThenId);
  if (!rows.length) return [];
  if (opts?.withChildren === false) return rows.map((c) => ({ ...c, results: [], challenges: [] }));

  const [resSnap, chSnap] = await Promise.all([
    db.collectionGroup("results").orderBy("sortOrder").limit(MAX_LIST * 10).get(),
    db.collectionGroup("challenges").orderBy("sortOrder").limit(MAX_LIST * 10).get(),
  ]);
  const results = resSnap.docs.map((d) => revive<CompetitionResult>(d.data())).sort(bySortThenId);
  const challenges = chSnap.docs
    .map((d) => revive<CompetitionChallenge>(d.data()))
    .map((c) => ({ ...c, writeupUrl: safeUrl(c.writeupUrl) }))
    .sort(bySortThenId);

  return rows.map((c) => ({
    ...c,
    results: results.filter((r) => r.competitionId === c.id),
    challenges: challenges.filter((ch) => ch.competitionId === c.id),
  }));
}

async function attach(c: Competition): Promise<CompetitionView> {
  const ref = compCol().doc(String(c.id));
  const [r, ch] = await Promise.all([
    ref.collection("results").orderBy("sortOrder").limit(MAX_LIST).get(),
    ref.collection("challenges").orderBy("sortOrder").limit(MAX_LIST).get(),
  ]);
  return {
    ...c,
    results: r.docs.map((d) => revive<CompetitionResult>(d.data())).sort(bySortThenId),
    challenges: ch.docs.map((d) => revive<CompetitionChallenge>(d.data())).sort(bySortThenId),
  };
}

/** Lookup by slug or numeric id (hidden records stay reachable by direct URL). */
async function getCompetition_impl(slugOrId: string): Promise<CompetitionView | null> {
  await ensureSeeded();
  const key = slugOrId.trim();
  const bySlug = await compCol().where("slug", "==", key).limit(1).get();
  if (!bySlug.empty) return attach(cleanComp(revive<Competition>(bySlug.docs[0].data())));
  if (/^\d+$/.test(key)) {
    const snap = await compCol().doc(key).get();
    if (snap.exists) return attach(cleanComp(revive<Competition>(snap.data())));
  }
  return null;
}

export async function getCompetitionById(id: number): Promise<Competition | null> {
  const snap = await compCol().doc(String(id)).get();
  return snap.exists ? revive<Competition>(snap.data()) : null;
}

async function createCompetition_impl(data: Record<string, unknown>): Promise<Competition> {
  const id = await allocateId("competitions", compCol());
  const record = { ...data, id, createdAt: new Date() } as unknown as Competition;
  await compCol().doc(String(id)).create(record);
  return record;
}

async function updateCompetition_impl(
  id: number,
  patch: Record<string, unknown>,
): Promise<Competition | null> {
  const ref = compCol().doc(String(id));
  if (!(await ref.get()).exists) return null;
  if (Object.keys(patch).length) await ref.update(patch);
  return revive<Competition>((await ref.get()).data());
}

async function deleteCompetition_impl(id: number): Promise<boolean> {
  const ref = compCol().doc(String(id));
  if (!(await ref.get()).exists) return false;
  await Promise.all([
    deleteCollection(ref.collection("results")),
    deleteCollection(ref.collection("challenges")),
  ]);
  await ref.delete();
  return true;
}

/**
 * Dashboard totals. Score sums are grouped by unit and explicitly labelled as
 * raw arithmetic sums — never a standardised competitive score.
 */
async function teamDashboard_impl() {
  // Competition-level fields only: no need to read every result/challenge document.
  const all = await listCompetitionViews({ publicOnly: true, withChildren: false });
  const coreCount = (
    await firestore().collection(C.members).where("coreTeam", "==", true).count().get()
  ).data().count;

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
    coreMembers: coreCount,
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

/* ---- caching layer (see lib/cache.ts) ---- */
export const createCompetition = writes(createCompetition_impl);
export const updateCompetition = writes(updateCompetition_impl);
export const deleteCompetition = writes(deleteCompetition_impl);
export const listCompetitionViews = reader("listCompetitionViews", listCompetitionViews_impl, { cache: (o?: { publicOnly?: boolean; withChildren?: boolean }) => Boolean(o?.publicOnly) });
export const getCompetition = reader("getCompetition", getCompetition_impl, { cacheResult: (r) => r !== null });
export const teamDashboard = reader("teamDashboard", teamDashboard_impl);

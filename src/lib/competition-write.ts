import "server-only";
import { reader, writes } from "@/lib/cache";
import { firestore } from "@/lib/firebase/admin";
import { C, MAX_LIST, nextIds } from "@/lib/firebase/store";
import { listCompetitions, slugify } from "@/lib/domains";
import { clean } from "@/lib/validation";
import { safeUrl } from "@/lib/url";

const VERIFICATION = ["VERIFIED", "UNVERIFIED", "PARTICIPATION"];

export function competitionPayload(body: Record<string, unknown>, partial = false) {
  const out: Record<string, unknown> = {};
  const put = (key: string, value: unknown) => {
    if (!partial || key in body) out[key] = value;
  };
  const intOrNull = (v: unknown) => {
    if (v === "" || v == null) return null;
    const n = Number(v);
    return Number.isFinite(n) ? Math.round(n) : null;
  };
  const textOrNull = (v: unknown, max = 600) => {
    const s = clean(v, max);
    return s || null;
  };

  if (!partial || "name" in body) out.name = clean(body.name, 160);
  if (!partial || "slug" in body) {
    out.slug = slugify(String(body.slug ?? body.name ?? "")) || null;
  }
  put("organizer", textOrNull(body.organizer, 160));
  put("year", clean(body.year, 12));
  put("competitionType", textOrNull(body.competitionType, 80));
  put("eventDate", textOrNull(body.eventDate, 40));
  put("durationHours", intOrNull(body.durationHours));
  put("registrationPlatform", textOrNull(body.registrationPlatform, 80));
  put("placement", clean(body.placement, 32));
  put("participatingTeams", intOrNull(body.participatingTeams));
  put("teamScore", textOrNull(body.teamScore, 40));
  put("scoreUnit", clean(body.scoreUnit, 24) || "points");
  put("achievement", textOrNull(body.achievement, 1000));
  put("solvedCount", intOrNull(body.solvedCount));
  put("totalChallenges", intOrNull(body.totalChallenges));
  put("qualification", textOrNull(body.qualification, 1000));
  put("finalsLocation", textOrNull(body.finalsLocation, 160));
  put("finalsInstitution", textOrNull(body.finalsInstitution, 200));
  put("finalsAttended", textOrNull(body.finalsAttended, 24));
  put("resultsUrl", safeUrl(body.resultsUrl));
  put("logoUrl", safeUrl(body.logoUrl));
  put("certificateUrl", safeUrl(body.certificateUrl));
  put("verificationNote", textOrNull(body.verificationNote, 2000));
  put("notes", textOrNull(body.notes, 4000));
  put("sortOrder", intOrNull(body.sortOrder) ?? 0);
  if (!partial || "visible" in body) out.visible = body.visible !== false;
  if (!partial || "verification" in body) {
    const v = String(body.verification ?? "UNVERIFIED").toUpperCase();
    out.verification = VERIFICATION.includes(v) ? v : "UNVERIFIED";
  }
  if (!partial || "historicalPlacements" in body) {
    out.historicalPlacements = Array.isArray(body.historicalPlacements)
      ? body.historicalPlacements.slice(0, 20).map((h) => ({
          label: clean((h as Record<string, unknown>)?.label, 120),
          value: clean((h as Record<string, unknown>)?.value, 60),
        }))
      : [];
  }
  if (!partial || "channels" in body) {
    out.channels = Array.isArray(body.channels)
      ? body.channels.slice(0, 30).map((c) => ({
          name: clean((c as Record<string, unknown>)?.name, 60),
          completion: clean((c as Record<string, unknown>)?.completion, 20) || null,
        }))
      : [];
  }
  return out;
}

async function replaceSub(
  competitionId: number,
  sub: "results" | "challenges",
  docs: Record<string, unknown>[],
) {
  const db = firestore();
  const col = db.collection(C.competitions).doc(String(competitionId)).collection(sub);
  const ids = await nextIds(sub, docs.length);
  const old = await col.limit(MAX_LIST).get();
  const batch = db.batch();
  old.docs.forEach((d) => batch.delete(d.ref));
  docs.forEach((d, i) =>
    batch.set(col.doc(String(ids[i])), { ...d, id: ids[i], competitionId }),
  );
  await batch.commit();
}

/** Replace the per-player results of a competition (one batched commit). */
async function replaceResults_impl(competitionId: number, rows: unknown[]) {
  const roster = await firestore().collection(C.members).select("handle", "id").limit(MAX_LIST).get();
  const idByHandle = new Map(roster.docs.map((d) => [d.data().handle as string, d.data().id as number]));
  const docs: Record<string, unknown>[] = [];
  let order = 1;
  for (const raw of rows.slice(0, 40)) {
    const r = (raw ?? {}) as Record<string, unknown>;
    const handle = clean(r.handle, 80);
    if (!handle) continue;
    const solved = Number(r.solved);
    docs.push({
      handle,
      memberId: idByHandle.get(handle) ?? null,
      score: clean(r.score, 40) || null,
      solved: Number.isFinite(solved) && r.solved !== "" && r.solved != null ? Math.round(solved) : null,
      individualRank: clean(r.individualRank, 32) || null,
      verified: r.verified === true,
      note: clean(r.note, 600) || null,
      sortOrder: order++,
    });
  }
  await replaceSub(competitionId, "results", docs);
}

/** Replace the challenge-level records of a competition. */
async function replaceChallenges_impl(competitionId: number, rows: unknown[]) {
  const docs: Record<string, unknown>[] = [];
  let order = 1;
  for (const raw of rows.slice(0, 200)) {
    const c = (raw ?? {}) as Record<string, unknown>;
    const name = clean(c.name, 160);
    if (!name) continue;
    docs.push({
      name,
      category: clean(c.category, 60) || null,
      points: clean(c.points, 24) || null,
      solverHandle: clean(c.solverHandle, 80) || null,
      writeupUrl: safeUrl(c.writeupUrl),
      sortOrder: order++,
    });
  }
  await replaceSub(competitionId, "challenges", docs);
}

export const competitionsOrdered = () => listCompetitions(false);

/* ---- caching layer (see lib/cache.ts) ---- */
export const replaceResults = writes(replaceResults_impl);
export const replaceChallenges = writes(replaceChallenges_impl);

import "server-only";
import { reader, writes } from "@/lib/cache";
import type { Query } from "firebase-admin/firestore";
import { firestore } from "@/lib/firebase/admin";
import { C, MAX_LIST, allocateId, fromSnap, nextIds, deleteCollection, revive } from "@/lib/firebase/store";
import type {
  Domain,
  Member,
  MemberAchievement,
  MemberLink,
  TimelineEntry,
} from "@/lib/models";
import { ensureSeeded } from "@/db/seed";
import { safeUrl } from "@/lib/url";

export type MemberView = Omit<Member, "joinedAt" | "retiredAt" | "createdAt"> & {
  joinedAt: string;
  retiredAt: string | null;
  createdAt: string;
};

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export function toView(m: Member): MemberView {
  return {
    ...m,
    // Defence in depth: legacy rows may hold non-http(s) links.
    linkedin: safeUrl(m.linkedin),
    github: safeUrl(m.github),
    writeupsUrl: safeUrl(m.writeupsUrl),
    avatarUrl: safeUrl(m.avatarUrl),
    domainSlugs: m.domainSlugs ?? [],
    joinedAt: iso(m.joinedAt) ?? new Date().toISOString(),
    retiredAt: iso(m.retiredAt),
    createdAt: iso(m.createdAt) ?? new Date().toISOString(),
  };
}

const membersCol = () => firestore().collection(C.members);
const validCode = (code: string) => code.length > 0 && code.length <= 64 && !code.includes("/");

/** Roster as raw model rows (bounded). Text search is applied in memory:
 *  Firestore has no ILIKE, and the roster is capped at MAX_LIST documents. */
async function loadMembers(opts?: {
  status?: "active" | "retired";
  includeHidden?: boolean;
}): Promise<Member[]> {
  await ensureSeeded();
  let q: Query = membersCol();
  if (!opts?.includeHidden) q = q.where("visible", "==", true);
  if (opts?.status) {
    q = q.where("status", "==", opts.status).orderBy("flagsCaptured", "desc");
  } else {
    q = q.orderBy("status").orderBy("flagsCaptured", "desc");
  }
  const snap = await q.limit(MAX_LIST).get();
  let rows = snap.docs.map((d) => revive<Member>(d.data()));
  return rows;
}

async function listMembers_impl(opts?: {
  status?: "active" | "retired";
  includeHidden?: boolean;
}): Promise<MemberView[]> {
  return (await loadMembers(opts)).map(toView);
}

export type MemberWithDomains = MemberView & {
  domains: { id: number; slug: string; label: string }[];
};

async function domainIndex(): Promise<Map<string, Domain>> {
  const snap = await firestore().collection(C.domains).limit(MAX_LIST).get();
  return new Map(snap.docs.map((d) => [d.data().slug as string, revive<Domain>(d.data())]));
}

function tagsFor(m: Pick<Member, "domainSlugs">, idx: Map<string, Domain>, includeHidden = false) {
  return (m.domainSlugs ?? [])
    .map((s) => idx.get(s))
    .filter((d): d is Domain => Boolean(d))
    // Unlisted domains are admin-only; the admin editor needs them to avoid dropping assignments.
    .filter((d) => includeHidden || d.visible !== false)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((d) => ({ id: d.id, slug: d.slug, label: d.label }));
}

/** Roster with domain tags attached (two reads total — no N+1). */
async function listMemberCards_impl(opts?: {
  status?: "active" | "retired";
  includeHidden?: boolean;
}): Promise<MemberWithDomains[]> {
  const [rows, idx] = await Promise.all([loadMembers(opts), domainIndex()]);
  return rows.map((m) => ({ ...toView(m), domains: tagsFor(m, idx, Boolean(opts?.includeHidden)) }));
}

export type MemberProfile = MemberWithDomains & {
  links: MemberLink[];
  achievements: MemberAchievement[];
};

async function getMemberProfile_impl(code: string): Promise<MemberProfile | null> {
  const member = await getMemberByCode(code);
  if (!member) return null;
  const ref = membersCol().doc(member.code);
  const [idx, linkSnap, achSnap] = await Promise.all([
    domainIndex(),
    ref.collection("links").orderBy("sortOrder").limit(MAX_LIST).get(),
    ref.collection("achievements").orderBy("sortOrder").limit(MAX_LIST).get(),
  ]);
  const byOrderThenId = <T extends { sortOrder: number; id: number }>(a: T, b: T) =>
    a.sortOrder - b.sortOrder || a.id - b.id;
  return {
    ...member,
    domains: tagsFor(member, idx),
    links: linkSnap.docs
      .map((d) => revive<MemberLink>(d.data()))
      .filter((l) => safeUrl(l.url))
      .sort(byOrderThenId),
    achievements: achSnap.docs
      .map((d) => revive<MemberAchievement>(d.data()))
      .sort(byOrderThenId),
  };
}

export async function getMemberByCode(rawCode: string): Promise<MemberView | null> {
  await ensureSeeded();
  const code = rawCode.trim().toUpperCase();
  if (!validCode(code)) return null;
  const m = fromSnap<Member>(await membersCol().doc(code).get());
  return m ? toView(m) : null;
}

export async function getMemberByHandle(handle: string): Promise<MemberView | null> {
  await ensureSeeded();
  const snap = await membersCol().where("handle", "==", handle.trim()).limit(1).get();
  return snap.empty ? null : toView(revive<Member>(snap.docs[0].data()));
}

/* ------------------------------ writes ------------------------------ */

export class DuplicateError extends Error {}

/** Create a member; code and handle must both be unused. */
async function createMember_impl(
  data: Omit<Member, "id" | "createdAt">,
): Promise<MemberView> {
  await ensureSeeded();
  const db = firestore();
  const id = await allocateId("members", membersCol());
  const record: Member = { ...data, id, createdAt: new Date() };
  const ref = membersCol().doc(record.code);
  await db.runTransaction(async (tx) => {
    const dup = await tx.get(membersCol().where("handle", "==", record.handle).limit(1));
    if (!dup.empty) throw new DuplicateError("handle");
    tx.create(ref, record); // fails if the code already exists
  });
  return toView(record);
}

async function updateMember_impl(
  code: string,
  patch: Partial<Member>,
): Promise<MemberView | null> {
  const ref = membersCol().doc(code);
  if (Object.keys(patch).length) {
    try {
      await ref.update(patch as Record<string, unknown>);
    } catch (err) {
      if ((err as { code?: number }).code === 5) return null; // NOT_FOUND
      throw err;
    }
  }
  const m = fromSnap<Member>(await ref.get());
  return m ? toView(m) : null;
}

async function deleteMember_impl(code: string): Promise<boolean> {
  const ref = membersCol().doc(code);
  const snap = await ref.get();
  if (!snap.exists) return false;
  await Promise.all([
    deleteCollection(ref.collection("links")),
    deleteCollection(ref.collection("achievements")),
  ]);
  await ref.delete();
  return true;
}

type Sub = "links" | "achievements";

/** Replace a member's subcollection atomically-ish (single batched commit). */
async function replaceSub<T extends { sortOrder: number }>(
  member: Pick<Member, "code" | "id">,
  sub: Sub,
  rows: Omit<T, "id" | "memberId">[],
) {
  const db = firestore();
  const col = membersCol().doc(member.code).collection(sub);
  const ids = await nextIds(sub, rows.length);
  const old = await col.limit(MAX_LIST).get();
  const batch = db.batch();
  old.docs.forEach((d) => batch.delete(d.ref));
  rows.forEach((r, i) =>
    batch.set(col.doc(String(ids[i])), { ...r, id: ids[i], memberId: member.id }),
  );
  await batch.commit();
}

export const replaceLinks = writes((
  member: Pick<Member, "code" | "id">,
  rows: Omit<MemberLink, "id" | "memberId">[],
) => replaceSub<MemberLink>(member, "links", rows));

export const replaceAchievements = writes((
  member: Pick<Member, "code" | "id">,
  rows: Omit<MemberAchievement, "id" | "memberId">[],
) => replaceSub<MemberAchievement>(member, "achievements", rows));

/* ------------------------------ timeline ------------------------------ */

const timelineCol = () => firestore().collection(C.timeline);
const byOrder = (a: TimelineEntry, b: TimelineEntry) => a.sortOrder - b.sortOrder || a.id - b.id;

/** Only published + visible entries, in editor-controlled order. */
async function getTimeline_impl(): Promise<TimelineEntry[]> {
  await ensureSeeded();
  const snap = await timelineCol()
    .where("visible", "==", true)
    .where("status", "==", "published")
    .orderBy("sortOrder")
    .limit(MAX_LIST)
    .get();
  return snap.docs.map((d) => revive<TimelineEntry>(d.data())).sort(byOrder);
}

export async function getAllTimeline(): Promise<TimelineEntry[]> {
  await ensureSeeded();
  const snap = await timelineCol().orderBy("sortOrder").limit(MAX_LIST).get();
  return snap.docs.map((d) => revive<TimelineEntry>(d.data())).sort(byOrder);
}

async function createTimelineEntry_impl(
  data: Omit<TimelineEntry, "id" | "createdAt" | "updatedAt">,
): Promise<TimelineEntry> {
  const id = await allocateId("timeline", timelineCol());
  const now = new Date();
  const entry: TimelineEntry = { ...data, id, createdAt: now, updatedAt: now };
  await timelineCol().doc(String(id)).create(entry);
  return entry;
}

async function updateTimelineEntry_impl(
  id: number,
  patch: Partial<TimelineEntry>,
): Promise<TimelineEntry | null> {
  const ref = timelineCol().doc(String(id));
  if (!(await ref.get()).exists) return null;
  await ref.update({ ...patch, updatedAt: new Date() });
  return fromSnap<TimelineEntry>(await ref.get());
}

async function deleteTimelineEntry_impl(id: number): Promise<boolean> {
  const ref = timelineCol().doc(String(id));
  if (!(await ref.get()).exists) return false;
  await ref.delete();
  return true;
}

/* ------------------------------ aggregates ------------------------------ */

/** Evidence counts per member, used by the credibility section. */
async function memberEvidence_impl(): Promise<
  Record<number, { achievements: number; links: number }>
> {
  await ensureSeeded();
  const db = firestore();
  const [ach, links] = await Promise.all([
    db.collectionGroup("achievements").select("memberId").limit(5000).get(),
    db.collectionGroup("links").select("memberId").limit(5000).get(),
  ]);
  const out: Record<number, { achievements: number; links: number }> = {};
  for (const d of ach.docs) {
    const id = d.data().memberId as number;
    (out[id] ??= { achievements: 0, links: 0 }).achievements += 1;
  }
  for (const d of links.docs) {
    const id = d.data().memberId as number;
    (out[id] ??= { achievements: 0, links: 0 }).links += 1;
  }
  return out;
}

/** Official core competitive team. */
async function coreTeam_impl(): Promise<MemberWithDomains[]> {
  const rows = await listMemberCards();
  return rows.filter((m) => m.coreTeam);
}

async function rosterStats_impl() {
  await ensureSeeded();
  const snap = await membersCol()
    .where("visible", "==", true)
    .select("status", "flagsCaptured", "ctfsPlayed", "firstBloods")
    .limit(MAX_LIST)
    .get();
  let activeCount = 0;
  let retiredCount = 0;
  let flags = 0;
  let ctfs = 0;
  let firstBloods = 0;
  for (const d of snap.docs) {
    const m = d.data();
    if (m.status === "active") {
      activeCount += 1;
      ctfs = Math.max(ctfs, (m.ctfsPlayed as number) ?? 0); // original: max over active rows
    } else if (m.status === "retired") retiredCount += 1;
    flags += (m.flagsCaptured as number) ?? 0;
    firstBloods += (m.firstBloods as number) ?? 0;
  }
  return { activeCount, retiredCount, flags, ctfs, firstBloods };
}

/* ---- caching layer (see lib/cache.ts) ---- */
export const createMember = writes(createMember_impl);
export const updateMember = writes(updateMember_impl);
export const deleteMember = writes(deleteMember_impl);
export const createTimelineEntry = writes(createTimelineEntry_impl);
export const updateTimelineEntry = writes(updateTimelineEntry_impl);
export const deleteTimelineEntry = writes(deleteTimelineEntry_impl);
type RosterOpts = { status?: "active" | "retired"; query?: string; includeHidden?: boolean };

/** Free-text search runs in memory AFTER the (cached) roster read, so arbitrary `q` values can
 *  neither multiply Firestore reads nor flood the cache. */
function matchesQuery(m: { handle: string; realName: string; role: string; code: string }, query?: string) {
  const needle = query?.trim().toLowerCase();
  if (!needle) return true;
  return [m.handle, m.realName, m.role, m.code].some((f) => f?.toLowerCase().includes(needle));
}

const listMembersBase = reader("listMembers", listMembers_impl, { cache: (o?: { includeHidden?: boolean }) => !o?.includeHidden });
export async function listMembers(opts?: RosterOpts): Promise<MemberView[]> {
  const { query, ...rest } = opts ?? {};
  return (await listMembersBase(rest)).filter((m) => matchesQuery(m, query));
}
const listMemberCardsBase = reader("listMemberCards", listMemberCards_impl, { cache: (o?: { includeHidden?: boolean }) => !o?.includeHidden });
export async function listMemberCards(opts?: RosterOpts): Promise<MemberWithDomains[]> {
  const { query, ...rest } = opts ?? {};
  return (await listMemberCardsBase(rest)).filter((m) => matchesQuery(m, query));
}
export const getMemberProfile = reader("getMemberProfile", getMemberProfile_impl, { cacheResult: (r) => r !== null });
export const getTimeline = reader("getTimeline", getTimeline_impl);
export const memberEvidence = reader("memberEvidence", memberEvidence_impl);
export const coreTeam = reader("coreTeam", coreTeam_impl);
export const rosterStats = reader("rosterStats", rosterStats_impl);

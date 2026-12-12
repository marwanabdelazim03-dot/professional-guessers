import "server-only";
import { reader, writes } from "@/lib/cache";
import { firestore } from "@/lib/firebase/admin";
import { C, MAX_LIST, allocateId, revive } from "@/lib/firebase/store";
import type { Competition, Domain, Member } from "@/lib/models";
import { ensureSeeded } from "@/db/seed";
import { FieldValue } from "firebase-admin/firestore";

const domainsCol = () => firestore().collection(C.domains);

export function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

/** `publicOnly` hides unlisted domains (everything the public site renders). */
async function listDomains_impl(opts?: { publicOnly?: boolean }): Promise<Domain[]> {
  await ensureSeeded();
  const snap = await domainsCol().orderBy("sortOrder").limit(MAX_LIST).get();
  return snap.docs
    .map((d) => revive<Domain>(d.data()))
    .filter((d) => !opts?.publicOnly || d.visible !== false)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label));
}

export class DuplicateSlug extends Error {}

async function createDomain_impl(
  data: Omit<Domain, "id" | "createdAt">,
): Promise<Domain> {
  const id = await allocateId("domains", domainsCol());
  const record: Domain = { ...data, id, createdAt: new Date() };
  const db = firestore();
  await db.runTransaction(async (tx) => {
    const dup = await tx.get(domainsCol().where("slug", "==", record.slug).limit(1));
    if (!dup.empty) throw new DuplicateSlug(record.slug);
    tx.create(domainsCol().doc(String(id)), record);
  });
  return record;
}

async function updateDomain_impl(id: number, patch: Partial<Domain>): Promise<Domain | null> {
  const ref = domainsCol().doc(String(id));
  if (!(await ref.get()).exists) return null;
  if (Object.keys(patch).length) await ref.update(patch);
  return revive<Domain>((await ref.get()).data());
}

/** Delete a domain and remove its slug from every member (batched). */
async function deleteDomain_impl(id: number): Promise<boolean> {
  const ref = domainsCol().doc(String(id));
  const snap = await ref.get();
  if (!snap.exists) return false;
  const slug = snap.data()?.slug as string;
  const db = firestore();
  for (;;) {
    const holders = await db
      .collection(C.members)
      .where("domainSlugs", "array-contains", slug)
      .limit(400)
      .get();
    if (holders.empty) break;
    const batch = db.batch();
    holders.docs.forEach((d) =>
      batch.update(d.ref, { domainSlugs: FieldValue.arrayRemove(slug) }),
    );
    await batch.commit();
  }
  await ref.delete();
  return true;
}

/** Replace a member's domain assignment (unknown slugs are ignored). */
async function setMemberDomains_impl(memberCode: string, slugs: string[]) {
  const known = new Set((await listDomains()).map((d) => d.slug));
  const clean = [...new Set(slugs)].filter((s) => known.has(s));
  await firestore().collection(C.members).doc(memberCode).update({ domainSlugs: clean });
}

async function memberCountByDomain_impl(opts?: { publicOnly?: boolean }): Promise<Record<number, number>> {
  await ensureSeeded();
  const [domains, members] = await Promise.all([
    listDomains(opts),
    firestore().collection(C.members).select("domainSlugs", "visible").limit(MAX_LIST).get(),
  ]);
  const bySlug = new Map<string, number>();
  for (const m of members.docs) {
    // Public counts must not reveal how many unlisted members exist.
    if (opts?.publicOnly && m.data().visible !== true) continue;
    for (const s of (m.data().domainSlugs as string[] | undefined) ?? []) {
      bySlug.set(s, (bySlug.get(s) ?? 0) + 1);
    }
  }
  return Object.fromEntries(domains.map((d) => [d.id, bySlug.get(d.slug) ?? 0]));
}

async function listCompetitions_impl(publicOnly = false): Promise<Competition[]> {
  await ensureSeeded();
  let q: FirebaseFirestore.Query = firestore().collection(C.competitions);
  if (publicOnly) q = q.where("visible", "==", true);
  const snap = await q.orderBy("sortOrder").limit(MAX_LIST).get();
  return snap.docs
    .map((d) => revive<Competition>(d.data()))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
}

/** Aggregate verifiable evidence for the credibility section. */
async function evidenceTotals_impl() {
  await ensureSeeded();
  const db = firestore();
  const [roster, comps] = await Promise.all([
    db
      .collection(C.members)
      .where("visible", "==", true)
      .select("solvedFlags", "ctfsPlayed", "firstBloods")
      .limit(MAX_LIST)
      .get(),
    db.collection(C.competitions).where("visible", "==", true).select("placement").limit(MAX_LIST).get(),
  ]);
  let solved = 0;
  let ctfs = 0;
  let bloods = 0;
  for (const d of roster.docs as FirebaseFirestore.QueryDocumentSnapshot<Partial<Member>>[]) {
    solved += d.data().solvedFlags ?? 0;
    ctfs += d.data().ctfsPlayed ?? 0;
    bloods += d.data().firstBloods ?? 0;
  }
  const podiumSet = new Set(["01", "02", "03", "1", "2", "3"]);
  const podium = comps.docs.filter((d) => podiumSet.has(String(d.data().placement))).length;
  return { solved, ctfs, bloods, events: comps.size, podium };
}

/* ---- caching layer (see lib/cache.ts) ---- */
export const createDomain = writes(createDomain_impl);
export const updateDomain = writes(updateDomain_impl);
export const deleteDomain = writes(deleteDomain_impl);
export const setMemberDomains = writes(setMemberDomains_impl);
export const listDomains = reader("listDomains", listDomains_impl, { cache: (o?: { publicOnly?: boolean }) => Boolean(o?.publicOnly) });
export const memberCountByDomain = reader("memberCountByDomain", memberCountByDomain_impl, { cache: (o?: { publicOnly?: boolean }) => Boolean(o?.publicOnly) });
export const listCompetitions = reader("listCompetitions", listCompetitions_impl, { cache: (publicOnly?: boolean) => Boolean(publicOnly) });
export const evidenceTotals = reader("evidenceTotals", evidenceTotals_impl);

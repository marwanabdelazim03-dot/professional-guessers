import "server-only";
import {
  FieldValue,
  Timestamp,
  type DocumentSnapshot,
  type Firestore,
} from "firebase-admin/firestore";
import { firestore } from "./admin";

/** Firestore collection names (single source of truth). */
export const C = {
  members: "members",
  domains: "domains",
  competitions: "competitions",
  users: "users",
  applications: "applications",
  timeline: "timeline",
  siteSettings: "siteSettings",
  adminAllowlist: "adminAllowlist",
  counters: "counters",
  meta: "meta",
} as const;

/** Hard ceiling for list reads — Firestore reads are billed per document. */
export const MAX_LIST = 500;

/** Convert Timestamps (recursively) to JS Dates so views keep their shape. */
export function revive<T>(value: unknown): T {
  if (value instanceof Timestamp) return value.toDate() as unknown as T;
  if (value instanceof Date) return value as unknown as T;
  if (Array.isArray(value)) return value.map((v) => revive(v)) as unknown as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = revive(v);
    return out as T;
  }
  return value as T;
}

export function fromSnap<T>(snap: DocumentSnapshot): T | null {
  if (!snap.exists) return null;
  return revive<T>(snap.data());
}

/**
 * Atomically allocate the next numeric id for a collection. Numeric ids keep
 * the existing admin UI/URLs working and let migrated records keep their
 * original PostgreSQL ids.
 */
export async function nextId(name: string, db: Firestore = firestore()): Promise<number> {
  const ref = db.collection(C.counters).doc(name);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const next = (snap.exists ? (snap.data()?.next as number) : 1) || 1;
    tx.set(ref, { next: next + 1 });
    return next;
  });
}

/** Raise a counter so the next id is at least `next` (never lowers it). */
export async function raiseCounter(name: string, next: number): Promise<void> {
  const db = firestore();
  const ref = db.collection(C.counters).doc(name);
  await db.runTransaction(async (tx) => {
    const cur = ((await tx.get(ref)).data()?.next as number | undefined) ?? 1;
    tx.set(ref, { next: Math.max(cur, next) });
  });
}

/**
 * Allocate a numeric id that is guaranteed not to collide with an existing document, even if the
 * counter has fallen behind the data (restore from backup, partial migration, manual edits).
 * A collision resyncs the counter to max(existing id)+1 instead of overwriting someone's record.
 */
export async function allocateId(
  counter: string,
  col: FirebaseFirestore.CollectionReference,
): Promise<number> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const id = await nextId(counter);
    const taken = await col.where("id", "==", id).limit(1).get();
    if (taken.empty) return id;
    const top = await col.orderBy("id", "desc").limit(1).get();
    const max = top.empty ? 0 : Number(top.docs[0].data().id) || 0;
    await raiseCounter(counter, max + 1);
  }
  throw new Error(`Could not allocate a unique id for ${counter}`);
}

/** Reserve a block of ids in one transaction (for bulk inserts). */
export async function nextIds(name: string, count: number): Promise<number[]> {
  if (count <= 0) return [];
  const db = firestore();
  const ref = db.collection(C.counters).doc(name);
  const start = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const next = (snap.exists ? (snap.data()?.next as number) : 1) || 1;
    tx.set(ref, { next: next + count });
    return next;
  });
  return Array.from({ length: count }, (_, i) => start + i);
}

/** Delete every document of a (sub)collection in batches of 400. */
export async function deleteCollection(
  ref: FirebaseFirestore.CollectionReference,
): Promise<number> {
  const db = firestore();
  let removed = 0;
  for (;;) {
    const snap = await ref.limit(400).get();
    if (snap.empty) return removed;
    const batch = db.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    removed += snap.size;
  }
}

export const now = () => new Date();
export { FieldValue, Timestamp };

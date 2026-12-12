import "server-only";
import { firestore } from "@/lib/firebase/admin";
import { C, nextId } from "@/lib/firebase/store";
import { COMPETITION_DEFAULTS, MEMBER_DEFAULTS } from "@/lib/firebase/defaults";
import { SITE_SETTINGS_DEFAULTS } from "@/lib/site";
import type { Competition, Member } from "@/lib/models";
import {
  ADMIN_EMAILS,
  CORE_TEAM,
  DEFAULT_COMPETITIONS,
  DEFAULT_DOMAINS,
  DEFAULT_TIMELINE,
  REAL_COMPETITIONS,
  TEAM_SETTINGS,
} from "./seed-data";

/**
 * Idempotent Firestore bootstrap for a brand-new project. It runs once:
 * `meta/seed` marks completion, and the PostgreSQL migration script writes the
 * same marker so migrated data is never mixed with sample seeds.
 * Existing documents are never overwritten (create-if-missing only).
 */
const SEED_VERSION = 1;
let inFlight: Promise<void> | null = null;
let done = false;

export function ensureSeeded(): Promise<void> {
  if (done) return Promise.resolve();
  // Production never writes to the database as a side effect of a public
  // request. Bootstrap explicitly with `npm run seed` (or opt in: PG_AUTO_SEED=1).
  if (process.env.NODE_ENV === "production" && process.env.PG_AUTO_SEED !== "1") {
    return Promise.resolve();
  }
  return runSeed();
}

/** Explicit, idempotent bootstrap (used by `npm run seed`). */
export function runSeed(): Promise<void> {
  if (!inFlight) {
    inFlight = run()
      .then(() => {
        done = true;
      })
      .catch((err) => {
        inFlight = null;
        throw err;
      });
  }
  return inFlight;
}

/** Test hook: forget the per-process "already seeded" memo. */
export function _resetSeedMemo(): void {
  inFlight = null;
  done = false;
}

/** Kept for call-site compatibility: relations are seeded inside run(). */
export async function seedMemberRelations(): Promise<void> {
  await ensureSeeded();
}

/** Create a document only when it does not exist yet. Returns true if created. */
async function createIfMissing(ref: FirebaseFirestore.DocumentReference, data: object) {
  try {
    await ref.create(data);
    return true;
  } catch (err) {
    if ((err as { code?: number }).code === 6) return false; // ALREADY_EXISTS
    throw err;
  }
}

async function run() {
  const db = firestore();
  const metaRef = db.collection(C.meta).doc("seed");
  if ((await metaRef.get()).exists) return;

  const col = (name: string) => db.collection(name);

  // Settings, one section at a time.
  for (const [key, value] of Object.entries(SITE_SETTINGS_DEFAULTS)) {
    await createIfMissing(col(C.siteSettings).doc(key), { key, value, updatedAt: new Date() });
  }
  await createIfMissing(col(C.siteSettings).doc("team"), {
    key: "team",
    value: TEAM_SETTINGS,
    updatedAt: new Date(),
  });

  // Domains (slug is the natural key).
  const ALL_DOMAINS = [
    ...DEFAULT_DOMAINS,
    { slug: "network", label: "Network Security", sortOrder: 9, description: "Traffic analysis, protocol abuse and network defence." },
  ];
  const existingDomains = await col(C.domains).select("slug").get();
  const haveSlugs = new Set(existingDomains.docs.map((d) => d.data().slug as string));
  for (const d of ALL_DOMAINS) {
    if (haveSlugs.has(d.slug)) continue;
    const id = await nextId("domains");
    await col(C.domains).doc(String(id)).create({ ...d, id, visible: true, createdAt: new Date() });
  }

  // Admin bootstrap allowlist (server-side only).
  for (const a of ADMIN_EMAILS) {
    await createIfMissing(col(C.adminAllowlist).doc(a.email), {
      email: a.email,
      role: "ADMIN",
      note: a.note,
      createdAt: new Date(),
    });
  }

  const handleToId = new Map<string, number>();

  // Official core team.
  for (const c of CORE_TEAM) {
    const id = await nextId("members");
    const m: Member = {
      ...MEMBER_DEFAULTS,
      id,
      code: c.code,
      handle: c.handle,
      realName: c.realName,
      role: c.role,
      rank: c.rank,
      coreTeam: true,
      position: c.position,
      affiliation: c.affiliation,
      location: c.location,
      bio: c.bio,
      accent: "#FF2D2D",
      specialties: [],
      status: "active",
      joinedAt: new Date("2026-01-01"),
      createdAt: new Date(),
      domainSlugs: c.domains,
    };
    if (await createIfMissing(col(C.members).doc(m.code), m)) {
      handleToId.set(m.handle, id);
    }
  }

  // Official competition history (idempotent by slug).
  const existingSlugs = new Set(
    (await col(C.competitions).select("slug").get()).docs.map((d) => d.data().slug as string),
  );
  const existingMemberIds = new Map(
    (await col(C.members).select("handle", "id").get()).docs.map((d) => [
      d.data().handle as string,
      d.data().id as number,
    ]),
  );
  for (const comp of REAL_COMPETITIONS) {
    const { results, ...record } = comp as typeof comp & {
      results: { handle: string; score: string | null; solved: number | null; verified: boolean; note?: string }[];
    };
    if (existingSlugs.has(record.slug)) continue;
    const id = await nextId("competitions");
    await col(C.competitions).doc(String(id)).create({
      ...COMPETITION_DEFAULTS,
      ...(record as object),
      id,
      visible: true,
      createdAt: new Date(),
    } as Competition);
    let order = 1;
    for (const r of results ?? []) {
      const rid = await nextId("results");
      await col(C.competitions).doc(String(id)).collection("results").doc(String(rid)).set({
        id: rid,
        competitionId: id,
        handle: r.handle,
        memberId: handleToId.get(r.handle) ?? existingMemberIds.get(r.handle) ?? null,
        score: r.score,
        solved: r.solved,
        individualRank: null,
        verified: r.verified,
        note: r.note ?? null,
        sortOrder: order++,
      });
    }
  }

  // Sample competitions only when there are none at all (hidden, as before).
  const anyComp = await col(C.competitions).limit(1).get();
  if (anyComp.empty) {
    for (const c of DEFAULT_COMPETITIONS) {
      const id = await nextId("competitions");
      await col(C.competitions).doc(String(id)).create({
        ...COMPETITION_DEFAULTS,
        ...c,
        id,
        visible: false,
        createdAt: new Date(),
      });
    }
  }

  // Timeline.
  const anyTimeline = await col(C.timeline).limit(1).get();
  if (anyTimeline.empty) {
    for (const item of DEFAULT_TIMELINE) {
      const id = await nextId("timeline");
      const now = new Date();
      await col(C.timeline).doc(String(id)).create({
        ...item,
        id,
        codeSnippet: (item as { codeSnippet?: string | null }).codeSnippet ?? null,
        status: "published",
        visible: true,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  await metaRef.set({ version: SEED_VERSION, source: "seed", at: new Date() });
}

/** Deterministic unambiguous code for new members. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateCode(): string {
  const block = (len: number) =>
    Array.from({ length: len }, () =>
      ALPHABET[Math.floor(Math.random() * ALPHABET.length)],
    ).join("");
  // PG-XXXX-XXXX-XX — same shape as the issued roster codes.
  return `PG-${block(4)}-${block(4)}-${block(2)}`;
}

/** Fresh-project bootstrap (`npm run seed`). MOCKED Firestore. */
import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { setupEnv, resetFake, fake } from "./helpers/env";

/* eslint-disable @typescript-eslint/no-explicit-any */
let seed: any;
before(async () => {
  process.env.PG_ADMIN_EMAILS = "admin1@example.com,admin2@example.com";
  await setupEnv();
  seed = await import("../src/db/seed");
});
beforeEach(() => {
  resetFake();
  seed._resetSeedMemo();
});
const top = (col: string) => fake.db.list(`${col}/`).filter((p: string) => p.split("/").length === 2);

test("fresh project: seeds core team, domains, competitions + results, timeline, settings, admin allowlist, counters", async () => {
  await seed.runSeed();
  assert.ok(top("members").length >= 4, "core team members");
  assert.equal(top("domains").length, 9, "8 default domains + network");
  assert.equal(top("competitions").length, 6, "the 6 official competitions");
  assert.equal(fake.db.list("competitions/").filter((p: string) => p.includes("/results/")).length, 8, "results subcollection");
  assert.equal(top("timeline").length, 6);
  assert.equal(top("members").length, 4);
  assert.ok(fake.db.has("siteSettings/team"));
  const allow = top("adminAllowlist");
  assert.ok(allow.length >= 2, "bootstrap admins");
  assert.ok(allow.includes("adminAllowlist/admin1@example.com"));
  assert.ok(allow.includes("adminAllowlist/admin2@example.com"));
  assert.equal((fake.db.get("meta/seed") as any).version, 1);
  for (const c of ["members", "domains", "competitions"]) assert.ok((fake.db.get(`counters/${c}`) as any).next > 1, `counter ${c}`);
});

test("seeded documents have the complete shape the UI/rules rely on", async () => {
  await seed.runSeed();
  for (const p of top("members")) {
    const m = fake.db.get(p) as any;
    assert.equal(typeof m.id, "number");
    assert.equal(typeof m.visible, "boolean");
    assert.ok(Array.isArray(m.domainSlugs) && Array.isArray(m.specialties));
    assert.ok(m.joinedAt, "joinedAt present");
  }
  for (const p of top("competitions")) {
    const c = fake.db.get(p) as any;
    assert.equal(typeof c.visible, "boolean");
    assert.ok(c.slug && c.name);
    assert.ok(Array.isArray(c.historicalPlacements));
  }
  const ids = top("members").map((p: string) => (fake.db.get(p) as any).id);
  assert.equal(new Set(ids).size, ids.length, "member ids are unique");
});

test("seeding is idempotent and never overwrites edits", async () => {
  await seed.runSeed();
  const before = fake.db.docs.size;
  const core = top("members")[0];
  (fake.db.get(core) as any).bio = "edited by an admin";
  fake.db.docs.delete("meta/seed"); // simulate a lost marker: create-if-missing must still protect edits
  seed._resetSeedMemo();
  await seed.runSeed();
  assert.equal(fake.db.docs.size, before, "no duplicates");
  assert.equal((fake.db.get(core) as any).bio, "edited by an admin");
});

test("migrated projects (meta/seed marker) are never seeded", async () => {
  fake.db.seed("meta/seed", { version: 1, source: "postgres-migration" });
  await seed.runSeed();
  assert.equal(top("members").length, 0);
  assert.equal(top("competitions").length, 0);
});

test("production never seeds as a side effect of a request unless PG_AUTO_SEED=1", async () => {
  const env = process.env as Record<string, string | undefined>;
  const prevEnv = env.NODE_ENV, prevAuto = env.PG_AUTO_SEED;
  try {
    env.NODE_ENV = "production"; delete env.PG_AUTO_SEED;
    await seed.ensureSeeded();
    assert.equal(top("members").length, 0, "no writes in production");
  } finally {
    env.NODE_ENV = prevEnv; if (prevAuto === undefined) delete env.PG_AUTO_SEED; else env.PG_AUTO_SEED = prevAuto;
  }
});

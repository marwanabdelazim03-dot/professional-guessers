/** Phase 5: public read cache behaviour. MOCKED Firestore (read counters in tests/helpers/fake-firestore.ts). */
import { test, before, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { setupEnv, resetFake, signIn, call, fake } from "./helpers/env";
import { addCompetition, addDomain, addMember, markSeeded } from "./helpers/data";

/* eslint-disable @typescript-eslint/no-explicit-any */
let cache: typeof import("../src/lib/cache");
let membersApi: any, memberApi: any, domainsApi: any, lib: any;
let admin: string;
const realNow = Date.now;

before(async () => {
  await setupEnv();
  cache = await import("../src/lib/cache");
  membersApi = await import("../src/app/api/members/route");
  memberApi = await import("../src/app/api/members/[code]/route");
  domainsApi = await import("../src/app/api/domains/route");
  lib = await import("../src/lib/members");
});
beforeEach(() => {
  process.env.PG_CACHE_TTL_SECONDS = "60";
  cache.invalidateCache();
  resetFake();
  markSeeded();
  admin = signIn("ADMIN");
  addDomain(1, "web");
  addMember("PG-A", { id: 1, visible: true, handle: "alpha", realName: "Alpha", domainSlugs: ["web"] });
});
afterEach(() => {
  Date.now = realNow;
  process.env.PG_CACHE_TTL_SECONDS = "0";
});

const reads = () => fake.db.stats.docReads;

test("second public read is served from cache (zero Firestore reads)", async () => {
  await lib.listMemberCards();
  const after1 = reads();
  assert.ok(after1 > 0);
  await lib.listMemberCards();
  assert.equal(reads(), after1);
});

test("TTL 0 / test default disables caching entirely", async () => {
  process.env.PG_CACHE_TTL_SECONDS = "0";
  await lib.listMemberCards();
  const r = reads();
  await lib.listMemberCards();
  assert.ok(reads() > r);
  delete process.env.PG_CACHE_TTL_SECONDS; // NODE_ENV=test → default off
  assert.equal(cache.cacheTtlMs(), 0);
});

test("entries expire after the TTL", async () => {
  let now = 1_000_000;
  Date.now = () => now;
  await lib.listMemberCards();
  const r = reads();
  now += 59_000;
  await lib.listMemberCards();
  assert.equal(reads(), r);
  now += 2_000;
  await lib.listMemberCards();
  assert.ok(reads() > r, "expired entry must be re-read");
});

test("admin changes through the API are visible immediately on this instance", async () => {
  const before = await call(membersApi.GET, "/api/members");
  assert.equal((before.json!.members as any[])[0].realName, "Alpha");
  const patch = await call(memberApi.PATCH, "/api/members/PG-A", { method: "PATCH", cookie: admin, params: { code: "PG-A" }, body: { realName: "Alpha Renamed" } });
  assert.equal(patch.status, 200, patch.text);
  const after = await call(membersApi.GET, "/api/members");
  assert.equal((after.json!.members as any[])[0].realName, "Alpha Renamed");

  const created = await call(membersApi.POST, "/api/members", { method: "POST", cookie: admin, body: { handle: "beta", realName: "Beta" } });
  assert.equal(created.status, 200);
  assert.equal(((await call(membersApi.GET, "/api/members")).json!.members as any[]).length, 2);
  await call(memberApi.DELETE, "/api/members/PG-A", { method: "DELETE", cookie: admin, params: { code: "PG-A" } });
  assert.equal(((await call(membersApi.GET, "/api/members")).json!.members as any[]).length, 1);
});

test("domain visibility changes invalidate the public domain list", async () => {
  assert.equal(((await call(domainsApi.GET, "/api/domains")).json!.domains as any[]).length, 1);
  const domainOne = await import("../src/app/api/domains/[id]/route");
  await call(domainOne.PATCH, "/x", { method: "PATCH", cookie: admin, params: { id: "1" }, body: { visible: false } });
  assert.equal(((await call(domainsApi.GET, "/api/domains")).json!.domains as any[]).length, 0);
});

test("admin / unlisted reads are never cached and never poisoned by public reads", async () => {
  addMember("PG-H", { id: 2, visible: false, handle: "hidden", realName: "Hidden" });
  const pub = await lib.listMemberCards();
  assert.deepEqual(pub.map((m: any) => m.handle), ["alpha"]);
  const adm = await lib.listMemberCards({ includeHidden: true });
  assert.deepEqual(adm.map((m: any) => m.handle).sort(), ["alpha", "hidden"]);
  const r = reads();
  await lib.listMemberCards({ includeHidden: true });
  assert.ok(reads() > r, "admin read must hit Firestore each time");
  assert.deepEqual((await lib.listMemberCards()).map((m: any) => m.handle), ["alpha"]);
});

test("callers cannot corrupt the shared copy (values are cloned on read)", async () => {
  const a = await lib.listMemberCards();
  a[0].realName = "MUTATED";
  a.push({ fake: true });
  const b = await lib.listMemberCards();
  assert.equal(b.length, 1);
  assert.equal(b[0].realName, "Alpha");
  assert.equal(typeof b[0].joinedAt, "string");
  // Date values (used internally by other readers) survive structuredClone intact.
  const dates = cache.reader("dates", async () => ({ at: new Date("2026-01-02T03:04:05Z") }));
  assert.equal((await dates()).at.toISOString(), "2026-01-02T03:04:05.000Z");
  assert.ok((await dates()).at instanceof Date);
});

test("concurrent misses share one read; errors are not cached", async () => {
  let calls = 0;
  const slow = cache.reader("t1", async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 20));
    return { n: calls };
  });
  const [x, y, z] = await Promise.all([slow(), slow(), slow()]);
  assert.equal(calls, 1);
  assert.deepEqual([x.n, y.n, z.n], [1, 1, 1]);

  let attempts = 0;
  const flaky = cache.reader("t2", async () => {
    attempts += 1;
    if (attempts === 1) throw new Error("boom");
    return "ok";
  });
  await assert.rejects(flaky(), /boom/);
  assert.equal(await flaky(), "ok");
  assert.equal(attempts, 2);
});

test("a read that started before an invalidation does not repopulate the cache with stale data", async () => {
  let version = "old";
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const read = cache.reader("t3", async () => {
    const seen = version;
    await gate;
    return seen;
  });
  const first = read(); // starts, captures "old"
  version = "new";
  cache.invalidateCache(); // a write happens while the read is in flight
  release();
  assert.equal(await first, "old"); // the in-flight caller still gets its answer…
  assert.equal(await read(), "new"); // …but the next caller must re-read, not see a stale cache
});

test("not-found results are not cached, and the cache is size-capped", async () => {
  assert.equal(await lib.getMemberProfile("PG-NOPE"), null);
  addMember("PG-LATE", { id: 9, visible: true, handle: "late" });
  assert.ok(await lib.getMemberProfile("PG-LATE"));
  const probe = cache.reader("cap", async (n: number) => n);
  for (let i = 0; i < 700; i++) await probe(i);
  assert.ok(cache.cacheStats().entries <= 500);
});

test("competition lists: public cache is invalidated by competition writes", async () => {
  addCompetition(1, { visible: true, slug: "c1", name: "First" });
  const comps = await import("../src/app/api/competitions/route");
  assert.equal(((await call(comps.GET, "/api/competitions")).json!.competitions as any[]).length, 1);
  const c = await call(comps.POST, "/api/competitions", { method: "POST", cookie: admin, body: { name: "Second", year: "2026", placement: "3" } });
  assert.equal(c.status, 201, c.text);
  assert.equal(((await call(comps.GET, "/api/competitions")).json!.competitions as any[]).length, 2);
});

test("free-text search: works case-insensitively, and unique queries cost no extra reads nor cache entries", async () => {
  addMember("PG-B", { id: 2, visible: true, handle: "Bravo", realName: "Bravo Two", role: "CRYPTO" });
  const all = await membersApi.GET(new Request("http://localhost/api/members"));
  assert.equal((await all.json()).members.length, 2);
  assert.deepEqual((await lib.listMembers({ query: "BRAV" })).map((m: any) => m.handle), ["Bravo"]);
  assert.deepEqual((await lib.listMembers({ query: "crypto" })).map((m: any) => m.handle), ["Bravo"]);
  assert.equal((await lib.listMembers({ query: "zzz-none" })).length, 0);

  const baseReads = reads();
  const entries = cache.cacheStats().entries;
  for (let i = 0; i < 50; i++) await call(membersApi.GET, `/api/members?q=attack-${i}`);
  assert.equal(reads(), baseReads, "unique q values must not hit Firestore");
  assert.equal(cache.cacheStats().entries, entries, "unique q values must not create cache entries");
});

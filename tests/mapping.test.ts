import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPlan, comparable, sameDoc } from "../scripts/lib/mapping";
import { firestoreProblem, runMigration } from "../scripts/lib/runner";
import { MemorySink } from "../scripts/lib/sink";
import { FIXTURE } from "./fixtures/rows";

const plan = buildPlan(FIXTURE);
const byPath = new Map(plan.docs.map((d) => [d.path, d.data]));

test("legacy numeric ids and natural keys become document ids", () => {
  assert.ok(byPath.has("members/PG-AAAA-BBBB-CC"));
  assert.ok(byPath.has("domains/1"));
  assert.ok(byPath.has("competitions/3"));
  assert.ok(byPath.has("timeline/6"));
  assert.ok(byPath.has("applications/5"));
  assert.ok(byPath.has("adminAllowlist/boss@example.com"));
  assert.ok(byPath.has("siteSettings/branding"));
  assert.equal(byPath.get("members/PG-AAAA-BBBB-CC")!.id, 7);
});

test("member_domains join table is folded into ordered domainSlugs", () => {
  assert.deepEqual(byPath.get("members/PG-AAAA-BBBB-CC")!.domainSlugs, ["web", "crypto"]);
  assert.deepEqual(byPath.get("members/PG-DDDD-EEEE-FF")!.domainSlugs, []);
  assert.ok(plan.warnings.some((w) => w.includes("domain 99")));
});

test("visibility, status, timestamps and nulls are preserved", () => {
  const beta = byPath.get("members/PG-DDDD-EEEE-FF")!;
  assert.equal(beta.visible, false);
  assert.equal(beta.status, "retired");
  assert.deepEqual(beta.specialties, []); // null jsonb → []
  assert.equal((beta.retiredAt as Date).toISOString(), "2026-02-02T00:00:00.000Z");
  assert.equal((beta.createdAt as Date).toISOString(), "2025-05-05T05:05:05.000Z");
  assert.equal(byPath.get("competitions/4")!.visible, false);
  assert.equal(byPath.get("competitions/4")!.teamScore, "12"); // text score never coerced
  assert.equal(byPath.get("competitions/4")!.scoreUnit, "TRP");
  assert.deepEqual(byPath.get("competitions/4")!.channels, []);
});

test("subcollections are keyed under their parent", () => {
  assert.ok(byPath.has("members/PG-AAAA-BBBB-CC/links/4"));
  assert.ok(byPath.has("members/PG-AAAA-BBBB-CC/achievements/2"));
  assert.ok(byPath.has("competitions/3/results/11"));
  assert.ok(byPath.has("competitions/3/challenges/21"));
});

test("orphans are skipped with a warning, never silently dropped", () => {
  assert.ok(!byPath.has("members/PG-AAAA-BBBB-CC/links/5"));
  assert.equal(plan.report.member_links.skipped, 1);
  assert.equal(plan.report.competition_results.skipped, 1);
  assert.ok(plan.warnings.some((w) => w.includes("missing member 404")));
  assert.ok(plan.warnings.some((w) => w.includes("missing competition 77")));
});

test("every source row is accounted for (planned + skipped = source)", () => {
  for (const [name, r] of Object.entries(plan.report)) {
    assert.equal(r.planned + r.skipped, r.source, name);
  }
});

test("counters continue after the highest legacy id", () => {
  assert.equal(plan.counters.members, 10);
  assert.equal(plan.counters.domains, 3);
  assert.equal(plan.counters.links, 5); // orphan link id 5 is not migrated, so not reserved
  assert.equal(plan.counters.competitions, 5);
  assert.equal(plan.counters.results, 12);
});

test("users become legacy-N docs; sessions are not migrated", () => {
  const u = byPath.get("users/legacy-1")!;
  assert.equal(u.email, "admin@example.com");
  assert.equal(u.role, "ADMIN");
  assert.equal(u.emailVerified, true);
  assert.equal(plan.report.sessions.planned, 0);
  assert.ok(!plan.docs.some((d) => d.path.startsWith("sessions")));
});

test("comparable() normalises dates and key order", () => {
  assert.ok(sameDoc({ a: new Date("2026-01-01T00:00:00Z"), b: 1 }, { b: 1, a: "2026-01-01T00:00:00.000Z" }));
  assert.deepEqual(comparable({ x: undefined, y: [new Date(0)] }), { y: ["1970-01-01T00:00:00.000Z"] });
});

test("firestoreProblem flags nested arrays and reserved keys", () => {
  assert.match(firestoreProblem({ a: [[1]] })!, /nested array/);
  assert.match(firestoreProblem({ __x__: 1 })!, /illegal field name/);
  assert.equal(firestoreProblem({ a: [{ b: [1] }] }), null);
});

const quiet = () => undefined;

test("dry run writes nothing", async () => {
  const sink = new MemorySink();
  const r = await runMigration(FIXTURE, sink, { mode: "dry-run", log: quiet });
  assert.equal(sink.store.size, 0);
  assert.equal(r.ok, true);
});

test("apply is idempotent and validates clean", async () => {
  const sink = new MemorySink();
  const first = await runMigration(FIXTURE, sink, { mode: "apply", log: quiet });
  assert.equal(first.ok, true, first.mismatches.join("; "));
  const size = sink.store.size;
  const stable = () => JSON.stringify([...sink.store.entries()].filter(([k]) => !k.startsWith("meta/")));
  const snapshot = stable();
  const second = await runMigration(FIXTURE, sink, { mode: "apply", log: quiet });
  assert.equal(second.ok, true);
  assert.equal(sink.store.size, size);
  assert.equal(stable(), snapshot);
  assert.equal(sink.counters.members, 10);
  assert.equal((sink.store.get("meta/seed") as { source: string }).source, "postgres-migration");
});

test("--skip-existing never overwrites edited documents", async () => {
  const sink = new MemorySink();
  await runMigration(FIXTURE, sink, { mode: "apply", log: quiet });
  sink.store.get("members/PG-AAAA-BBBB-CC")!.bio = "edited after cutover";
  const r = await runMigration(FIXTURE, sink, { mode: "apply", skipExisting: true, log: quiet });
  assert.equal(r.written, 0);
  assert.equal(sink.store.get("members/PG-AAAA-BBBB-CC")!.bio, "edited after cutover");
});

test("accounts already adopted by a Firebase user are not re-created", async () => {
  const sink = new MemorySink();
  sink.store.set("users/firebase-uid-1", { id: "firebase-uid-1", email: "admin@example.com", role: "ADMIN" });
  const r = await runMigration(FIXTURE, sink, { mode: "apply", log: quiet });
  assert.equal(r.adoptedUsersSkipped, 1);
  assert.ok(!sink.store.has("users/legacy-1"));
  assert.ok(sink.store.has("users/legacy-2"));
  assert.equal(r.ok, true, r.mismatches.join("; "));
});

test("validation detects a corrupted destination", async () => {
  const sink = new MemorySink();
  await runMigration(FIXTURE, sink, { mode: "apply", log: quiet });
  sink.store.get("competitions/3")!.placement = "999";
  sink.store.delete("domains/2");
  const r = await runMigration(FIXTURE, sink, { mode: "verify", log: quiet });
  assert.equal(r.ok, false);
  assert.ok(r.mismatches.some((m) => m.includes("competitions/3")));
  assert.ok(r.mismatches.some((m) => m.includes("domains/2")));
});

/**
 * End-to-end: real PostgreSQL (legacy schema) → plan → in-memory Firestore fake.
 * Runs only when TEST_DATABASE_URL points at an EMPTY scratch database:
 *   TZ=UTC TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/legacy_test npm test
 */
process.env.TZ = "UTC";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { buildPlan } from "../scripts/lib/mapping";
import { readTables, runMigration } from "../scripts/lib/runner";
import { MemorySink } from "../scripts/lib/sink";
import { FIXTURE } from "./fixtures/rows";

const url = process.env.TEST_DATABASE_URL;
const TABLE: Record<string, string> = {
  members: "pg_members", domains: "pg_domains", member_domains: "pg_member_domains",
  member_links: "pg_member_links", member_achievements: "pg_member_achievements",
  competitions: "pg_competitions", competition_results: "pg_competition_results",
  competition_challenges: "pg_competition_challenges", users: "pg_users",
  admin_allowlist: "pg_admin_allowlist", applications: "pg_applications",
  site_settings: "pg_site_settings", timeline_entries: "pg_timeline_entries",
  sessions: "pg_sessions", oauth_states: "pg_oauth_states",
};

async function insert(c: Client, table: string, row: Record<string, unknown>) {
  const keys = Object.keys(row);
  const vals = keys.map((k) => {
    const v = row[k];
    return v && typeof v === "object" && !(v instanceof Date) ? JSON.stringify(v) : v;
  });
  await c.query(
    `insert into ${table} (${keys.join(",")}) values (${keys.map((_, i) => `$${i + 1}`).join(",")})`,
    vals,
  );
}

test("real PostgreSQL → Firestore plan", { skip: !url && "TEST_DATABASE_URL not set" }, async (t) => {
  const c = new Client({ connectionString: url });
  await c.connect();
  try {
    await c.query(readFileSync("tests/fixtures/legacy-schema.sql", "utf8"));
    for (const t of Object.values(TABLE)) await c.query(`truncate ${t} restart identity`);
    // Insert in dependency-agnostic order (no FKs in the legacy schema).
    for (const [key, table] of Object.entries(TABLE)) {
      for (const row of FIXTURE[key as keyof typeof FIXTURE]) {
        const r = key === "sessions" ? { ...row, expires_at: new Date("2027-01-01T00:00:00Z") } : row;
        await insert(c, table, r);
      }
    }
    const counts = async () =>
      JSON.stringify(
        await Promise.all(Object.values(TABLE).map(async (tb) => (await c.query(`select count(*)::int n from ${tb}`)).rows[0].n)),
      );
    const before = await counts();

    await t.test("source is read in a READ ONLY transaction", async () => {
      await c.query("BEGIN READ ONLY");
      await assert.rejects(c.query("delete from pg_members"), /read-only transaction/);
      await c.query("ROLLBACK");
    });

    const logs: string[] = [];
    const tables = await readTables(c, (l) => logs.push(l));
    const expected = buildPlan(FIXTURE);
    const actual = buildPlan(tables);

    await t.test("every table is read with the same row counts", () => {
      for (const [k, rows] of Object.entries(tables)) {
        assert.equal(rows.length, FIXTURE[k as keyof typeof FIXTURE].length, k);
      }
      assert.deepEqual(
        Object.fromEntries(Object.entries(actual.report).map(([k, v]) => [k, v.planned])),
        Object.fromEntries(Object.entries(expected.report).map(([k, v]) => [k, v.planned])),
      );
    });

    await t.test("timestamps and jsonb survive the PostgreSQL round trip", () => {
      const m = actual.docs.find((d) => d.path === "members/PG-AAAA-BBBB-CC")!.data;
      assert.equal((m.createdAt as Date).toISOString(), "2026-01-02T10:00:00.000Z");
      assert.deepEqual(m.specialties, ["web", "osint"]);
      assert.deepEqual(m.domainSlugs, ["web", "crypto"]);
      const comp = actual.docs.find((d) => d.path === "competitions/3")!.data;
      assert.deepEqual(comp.historicalPlacements, [{ label: "Day 1", value: "70" }]);
      assert.equal(comp.teamScore, "6019");
    });

    await t.test("apply + validate, twice (idempotent)", async () => {
      const sink = new MemorySink();
      const q = () => undefined;
      const a = await runMigration(tables, sink, { mode: "apply", log: q });
      assert.equal(a.ok, true, [...a.errors, ...a.mismatches].join("; "));
      const n = sink.store.size;
      const b = await runMigration(tables, sink, { mode: "apply", log: q });
      assert.equal(b.ok, true);
      assert.equal(sink.store.size, n);
    });

    await t.test("PostgreSQL data is untouched", async () => {
      assert.equal(await counts(), before);
    });
  } finally {
    await c.end();
  }
});

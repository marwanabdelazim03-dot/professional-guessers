/**
 * Phase 5: Firestore read cost per page (MOCKED Firestore counting one read per returned document).
 * Real billing and latency are NOT measured here — these are regression budgets for read volume.
 */
import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { setupEnv, resetFake, fake } from "../helpers/env";
import { addCompetition, addDomain, addMember, addTimeline, markSeeded } from "../helpers/data";

/* eslint-disable @typescript-eslint/no-explicit-any */
const M = 40, D = 10, C = 15, R = 12, CH = 20, L = 3, A = 3, T = 8;
const DATASET_DOCS = M + D + C + C * R + C * CH + M * L + M * A + T;

function seedDataset() {
  for (let d = 1; d <= D; d++) addDomain(d, `d${d}`);
  for (let m = 1; m <= M; m++) {
    const code = `PG-${String(m).padStart(4, "0")}-AAAA-BB`;
    addMember(code, { id: m, visible: true, handle: `h${m}`, realName: `Member ${m}`, status: m % 5 ? "active" : "retired", coreTeam: m <= 4, domainSlugs: [`d${(m % D) + 1}`] });
    for (let i = 1; i <= L; i++) fake.db.seed(`members/${code}/links/${m * 10 + i}`, { id: m * 10 + i, memberId: m, label: "l", category: "CODE", url: "https://x.y", sortOrder: i });
    for (let i = 1; i <= A; i++) fake.db.seed(`members/${code}/achievements/${m * 10 + i}`, { id: m * 10 + i, memberId: m, title: "a", kind: "CTF", sortOrder: i });
  }
  for (let c = 1; c <= C; c++) {
    addCompetition(c, { visible: true, slug: `ctf-${c}` });
    for (let r = 1; r <= R; r++) fake.db.seed(`competitions/${c}/results/${c * 100 + r}`, { id: c * 100 + r, competitionId: c, handle: `h${r}`, memberId: r, score: "1", solved: 1, verified: true, sortOrder: r });
    for (let h = 1; h <= CH; h++) fake.db.seed(`competitions/${c}/challenges/${c * 100 + h}`, { id: c * 100 + h, competitionId: c, name: `ch${h}`, sortOrder: h });
  }
  for (let t = 1; t <= T; t++) addTimeline(t);
}

before(async () => { await setupEnv(); });
beforeEach(async () => {
  process.env.PG_CACHE_TTL_SECONDS = "0"; // cold measurements; cache behaviour is tested separately
  (await import("../../src/lib/cache")).invalidateCache();
  resetFake(); markSeeded(); seedDataset(); fake.ctx.cookies = {};
});

const page = (n: string) => import(`../../src/app/${n}`);
async function cost(file: string, params: Record<string, string> = {}) {
  fake.db.stats.docReads = 0; fake.db.stats.queries = 0;
  const mod: any = await page(file);
  renderToStaticMarkup(await mod.default({ params: Promise.resolve(params), searchParams: Promise.resolve({}) }));
  return { reads: fake.db.stats.docReads, queries: fake.db.stats.queries };
}

// Budgets are ~25% above the measured cost, so an accidental N+1 or unbounded read fails loudly.
const BUDGETS: [string, string, Record<string, string>, number, number][] = [
  // page, file, params, maxQueries, maxReads
  ["/members", "members/page", {}, 6, 0],
  ["/competitions", "competitions/page", {}, 8, 0],
  ["/competitions/ctf-1", "competitions/[slug]/page", { slug: "ctf-1" }, 5, 0],
  ["/members/:code", "members/[code]/page", { code: "PG-0001-AAAA-BB" }, 12, 0],
  ["/team", "team/page", {}, 8, 0],
  ["/performance", "performance/page", {}, 10, 0],
  ["/", "page", {}, 20, 0],
];

test("report: Firestore reads per page (dataset of %d docs)", async () => {
  const rows: string[] = [`dataset: ${DATASET_DOCS} docs`];
  for (const [url, file, params] of BUDGETS) {
    const c = await cost(file, params);
    rows.push(`${url.padEnd(22)} queries=${String(c.queries).padStart(2)}  reads=${c.reads}`);
  }
  console.log("\n" + rows.join("\n"));
  assert.ok(rows.length > 1);
});

test("no page reads more than a bounded share of the dataset and none issues per-row queries", async () => {
  for (const [url, file, params, maxQueries] of BUDGETS) {
    const c = await cost(file, params);
    assert.ok(c.queries <= maxQueries, `${url}: ${c.queries} queries > ${maxQueries} (N+1?)`);
    assert.ok(c.reads <= DATASET_DOCS * 3, `${url}: ${c.reads} reads is more than 3× the whole dataset`);
  }
});

test("listing pages do not load per-competition results/challenges", async () => {
  const comps = await cost("competitions/page");
  assert.ok(comps.reads < 100, `/competitions read ${comps.reads} docs; the list view should not load children`);
});

test("query count does not grow with data size (no N+1)", async () => {
  const small = await cost("members/page");
  for (let m = 100; m < 160; m++) addMember(`PG-${m}-ZZZZ-ZZ`, { id: m, visible: true, handle: `x${m}`, domainSlugs: ["d1"] });
  const big = await cost("members/page");
  assert.equal(big.queries, small.queries);
});

test("with the cache on, a repeat view of every public page costs ZERO Firestore reads", async () => {
  process.env.PG_CACHE_TTL_SECONDS = "60";
  const lines: string[] = [];
  for (const [url, file, params] of BUDGETS) {
    const cold = await cost(file, params);
    const warm = await cost(file, params);
    lines.push(`${url.padEnd(22)} cold reads=${String(cold.reads).padStart(4)}  warm reads=${warm.reads}`);
    assert.equal(warm.reads, 0, `${url} still reads Firestore when warm`);
  }
  console.log("\n" + lines.join("\n"));
});

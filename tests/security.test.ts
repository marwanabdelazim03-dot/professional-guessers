/** Phase 2 security tests. MOCKED Firebase (see tests/helpers/env.ts). */
import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { setupEnv, resetFake, signIn, call, fake } from "./helpers/env";
import { addCompetition, addDomain, addMember, markSeeded } from "./helpers/data";


let members: typeof import("../src/app/api/members/route");
let memberOne: typeof import("../src/app/api/members/[code]/route");
let comps: typeof import("../src/app/api/competitions/route");
let compOne: typeof import("../src/app/api/competitions/[id]/route");
let content: typeof import("../src/app/api/content/route");
let apps: typeof import("../src/app/api/applications/route");
let appOne: typeof import("../src/app/api/applications/[id]/route");
let users: typeof import("../src/app/api/users/route");
let domains: typeof import("../src/app/api/domains/route");
let domainOne: typeof import("../src/app/api/domains/[id]/route");
let timeline: typeof import("../src/app/api/timeline/route");
let timelineOne: typeof import("../src/app/api/timeline/[id]/route");
let verify: typeof import("../src/app/api/verify/route");
let session: typeof import("../src/app/api/auth/session/route");
let uploads: typeof import("../src/app/api/uploads/route");
let rateLimit: typeof import("../src/lib/rate-limit")["rateLimit"];

before(async () => {
  await setupEnv();
  members = await import("../src/app/api/members/route");
  memberOne = await import("../src/app/api/members/[code]/route");
  comps = await import("../src/app/api/competitions/route");
  compOne = await import("../src/app/api/competitions/[id]/route");
  content = await import("../src/app/api/content/route");
  apps = await import("../src/app/api/applications/route");
  appOne = await import("../src/app/api/applications/[id]/route");
  users = await import("../src/app/api/users/route");
  domains = await import("../src/app/api/domains/route");
  domainOne = await import("../src/app/api/domains/[id]/route");
  timeline = await import("../src/app/api/timeline/route");
  timelineOne = await import("../src/app/api/timeline/[id]/route");
  verify = await import("../src/app/api/verify/route");
  session = await import("../src/app/api/auth/session/route");
  uploads = await import("../src/app/api/uploads/route");
  rateLimit = (await import("../src/lib/rate-limit")).rateLimit;
});

beforeEach(() => {
  resetFake();
  markSeeded();
});

const GOOD_APP = {
  fullName: "Ada Lovelace", email: "ada@example.com", country: "Egypt", city: "Sohag",
  university: "SNU", academicYear: "2", handle: "ada", domains: ["web"], experienceLevel: "beginner",
  motivation: "I want to learn offensive security with a serious team and contribute writeups.",
};

/* ----------------------------- A. scope=all ----------------------------- */
test("scope=all is admin-only on /api/competitions and /api/content", async () => {
  addCompetition(1, { visible: true });
  addCompetition(2, { visible: false });
  for (const [h, url] of [[comps.GET, "/api/competitions?scope=all"], [content.GET, "/api/content?scope=all"]] as const) {
    assert.equal((await call(h, url)).status, 401, `${url} anonymous`);
    assert.equal((await call(h, url, { cookie: signIn("USER") })).status, 403, `${url} non-admin`);
  }
  const admin = signIn("ADMIN");
  const all = await call(comps.GET, "/api/competitions?scope=all", { cookie: admin });
  assert.equal(all.status, 200);
  assert.equal((all.json!.competitions as unknown[]).length, 2);
});

test("query-string tricks cannot bypass the scope check", async () => {
  addCompetition(1, { visible: true });
  addCompetition(2, { visible: false });
  for (const q of ["scope=ALL", "scope=all%00", "scope=%61ll&x=1", "scope[]=all", "SCOPE=all", "scope=true", "all=1", "admin=1"]) {
    const r = await call(comps.GET, `/api/competitions?${q}`);
    // either treated as public (200, hidden filtered) or refused — never the full list
    if (r.status === 200) assert.equal((r.json!.competitions as unknown[]).length, 1, q);
    else assert.ok([401, 403].includes(r.status), q);
  }
  // spoofed admin hints from the client are ignored
  const r = await call(comps.GET, "/api/competitions", { headers: { "x-admin": "1", authorization: "Bearer admin", cookie: "role=ADMIN" } });
  assert.equal((r.json!.competitions as unknown[]).length, 1);
});

/* --------------------- B. admin authorisation / bypasses --------------------- */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyHandler = (req: Request, c: any) => Promise<Response> | Response;
const adminEndpoints = (): [string, AnyHandler, string, string, Record<string, string>?][] => [
  ["members POST", members.POST, "/api/members", "POST"],
  ["member PATCH", memberOne.PATCH, "/api/members/X", "PATCH", { code: "X" }],
  ["member DELETE", memberOne.DELETE, "/api/members/X", "DELETE", { code: "X" }],
  ["competitions POST", comps.POST, "/api/competitions", "POST"],
  ["competition PATCH", compOne.PATCH, "/api/competitions/1", "PATCH", { id: "1" }],
  ["competition DELETE", compOne.DELETE, "/api/competitions/1", "DELETE", { id: "1" }],
  ["content PUT", content.PUT, "/api/content", "PUT"],
  ["applications GET", apps.GET, "/api/applications", "GET"],
  ["application PATCH", appOne.PATCH, "/api/applications/1", "PATCH", { id: "1" }],
  ["application DELETE", appOne.DELETE, "/api/applications/1", "DELETE", { id: "1" }],
  ["users GET", users.GET, "/api/users", "GET"],
  ["users PATCH", users.PATCH, "/api/users", "PATCH"],
  ["users DELETE", users.DELETE, "/api/users?id=a", "DELETE"],
  ["domains POST", domains.POST, "/api/domains", "POST"],
  ["domain PATCH", domainOne.PATCH, "/api/domains/1", "PATCH", { id: "1" }],
  ["domain DELETE", domainOne.DELETE, "/api/domains/1", "DELETE", { id: "1" }],
  ["timeline POST", timeline.POST, "/api/timeline", "POST"],
  ["timeline PATCH", timelineOne.PATCH, "/api/timeline/1", "PATCH", { id: "1" }],
  ["timeline DELETE", timelineOne.DELETE, "/api/timeline/1", "DELETE", { id: "1" }],
  ["uploads POST", uploads.POST, "/api/uploads", "POST"],
];

test("every admin endpoint: anonymous → 401, signed-in non-admin → 403, unverified 'admin' → 403", async () => {
  for (const [name, handler, url, method, params] of adminEndpoints()) {
    const anon = await call(handler, url, { method, params, body: {} });
    assert.equal(anon.status, 401, `${name} anonymous`);
    const user = await call(handler, url, { method, params, body: {}, cookie: signIn("USER") });
    assert.equal(user.status, 403, `${name} user`);
    const unverified = await call(handler, url, { method, params, body: {}, cookie: signIn("ADMIN", { uid: "unv", emailVerified: false }) });
    assert.equal(unverified.status, 403, `${name} unverified admin`);
  }
  assert.equal(fake.db.list("auditLogs/").length, 0, "denied calls must not be audited as admin actions");
});

test("development bypasses and passcodes do not exist (even with legacy env vars set)", async () => {
  process.env.PG_DEV_ADMIN = "1";
  process.env.PG_ADMIN_PASSCODE = "letmein";
  try {
    assert.equal((await call(members.POST, "/api/members", { method: "POST", body: { handle: "x", realName: "y" } })).status, 401);
    assert.equal((await call(users.GET, "/api/users")).status, 401);
    // forged passcode cookie
    const r = await call(users.GET, "/api/users", { headers: { cookie: "pg_admin_session=anything" } });
    assert.equal(r.status, 401);
  } finally {
    delete process.env.PG_DEV_ADMIN;
    delete process.env.PG_ADMIN_PASSCODE;
  }
  assert.equal(existsSync("src/app/api/auth/route.ts"), false, "passcode login route must be gone");
  const hits: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = path.join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(f) && /PG_DEV_ADMIN|PG_ADMIN_PASSCODE|pg-guessers-local-secret|sessionToken\(/.test(readFileSync(p, "utf8"))) hits.push(p);
    }
  };
  walk("src");
  assert.deepEqual(hits, []);
});

test("every mutating route handler is guarded by requireAdmin (static scan)", () => {
  const PUBLIC = new Set([
    "src/app/api/applications/route.ts:POST",
    "src/app/api/auth/session/route.ts:POST",
    "src/app/api/auth/session/route.ts:DELETE",
    "src/app/api/verify/route.ts:POST",
  ]);
  const unguarded: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = path.join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f === "route.ts") {
        const src = readFileSync(p, "utf8");
        for (const m of src.matchAll(/export async function (POST|PUT|PATCH|DELETE)\b[\s\S]*?(?=\nexport |\n*$)/g)) {
          if (!m[0].includes("requireAdmin(") && !PUBLIC.has(`${p}:${m[1]}`)) unguarded.push(`${p}:${m[1]}`);
        }
      }
    }
  };
  walk("src/app/api");
  assert.deepEqual(unguarded, []);
});

test("CSRF: cross-site requests carrying an admin cookie are refused", async () => {
  const admin = signIn("ADMIN");
  addMember("PG-AAAA-AAAA-AA");
  const bad = await call(members.POST, "/api/members", { method: "POST", cookie: admin, body: { handle: "z", realName: "Z" }, headers: { "sec-fetch-site": "cross-site", origin: "https://evil.example" } });
  assert.equal(bad.status, 403);
  const badOrigin = await call(members.POST, "/api/members", { method: "POST", cookie: admin, body: { handle: "z", realName: "Z" }, headers: { origin: "https://evil.example", host: "localhost" } });
  assert.equal(badOrigin.status, 403);
  const ok = await call(members.POST, "/api/members", { method: "POST", cookie: admin, body: { handle: "z", realName: "Z" }, headers: { "sec-fetch-site": "same-origin" } });
  assert.equal(ok.status, 200);
  // public POSTs are protected too
  const login = await call(session.POST, "/api/auth/session", { method: "POST", body: { idToken: "t" }, headers: { "sec-fetch-site": "cross-site" } });
  assert.equal(login.status, 403);
});

test("admin actions are written to the audit log", async () => {
  const r = await call(members.POST, "/api/members", { method: "POST", cookie: signIn("ADMIN"), body: { handle: "aud", realName: "Aud" } });
  assert.equal(r.status, 200);
  const logs = fake.db.list("auditLogs/").map((k) => fake.db.get(k)!);
  assert.equal(logs.length, 1);
  assert.equal(logs[0].action, "members.create");
  assert.equal(logs[0].actorUid, "admin-uid");
  assert.ok(!JSON.stringify(logs[0]).includes("203.0.113.9"), "raw IP must not be stored");
});

/* ------------------------------ sessions ------------------------------ */
test("invalid, expired and revoked sessions are rejected", async () => {
  assert.equal((await call(users.GET, "/api/users", { cookie: "forged-cookie" })).status, 401);
  const expired = signIn("ADMIN", { uid: "old" });
  fake.auth.sessions.get(expired)!.exp = Date.now() - 1000;
  assert.equal((await call(users.GET, "/api/users", { cookie: expired })).status, 401);

  const live = signIn("ADMIN", { uid: "live" });
  assert.equal((await call(users.GET, "/api/users", { cookie: live })).status, 200);
  await new Promise((r) => setTimeout(r, 5));
  const out = await call(session.DELETE, "/api/auth/session", { method: "DELETE", cookie: live });
  assert.equal(out.status, 200);
  assert.equal((await call(users.GET, "/api/users", { cookie: live })).status, 401, "revoked after sign-out");
});

test("sign-in: roles come only from the server allowlist; client input is ignored", async () => {
  fake.db.seed("adminAllowlist/boss@example.com", { email: "boss@example.com", role: "ADMIN", note: null, createdAt: new Date() });
  fake.auth.registerToken("t-boss", { uid: "u-boss", email: "boss@example.com", name: "Boss" });
  const r = await call(session.POST, "/api/auth/session", { method: "POST", body: { idToken: "t-boss", role: "ADMIN" } });
  assert.equal(r.status, 200);
  assert.equal(fake.db.get("users/u-boss")!.role, "ADMIN");
  assert.deepEqual(fake.auth.claims.get("u-boss"), { role: "ADMIN" });
  const cookie = r.headers.get("set-cookie")!;
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=lax/i);

  fake.auth.registerToken("t-rand", { uid: "u-rand", email: "someone@example.com" });
  await call(session.POST, "/api/auth/session", { method: "POST", body: { idToken: "t-rand", role: "ADMIN", isAdmin: true } });
  assert.equal(fake.db.get("users/u-rand")!.role, "USER");

  // allowlisted address but Google says it is NOT verified → no admin
  fake.auth.registerToken("t-unv", { uid: "u-unv", email: "boss@example.com", email_verified: false });
  await call(session.POST, "/api/auth/session", { method: "POST", body: { idToken: "t-unv" } });
  assert.equal(fake.db.get("users/u-unv")!.role, "USER");
});

test("sign-in rejects invalid and stale tokens; adopts legacy accounts only for verified email", async () => {
  assert.equal((await call(session.POST, "/api/auth/session", { method: "POST", body: { idToken: "nope" } })).status, 401);
  assert.equal((await call(session.POST, "/api/auth/session", { method: "POST", body: {} })).status, 400);
  fake.auth.registerToken("t-old", { uid: "u-old", email: "old@example.com", auth_time: Math.floor(Date.now() / 1000) - 3600 });
  assert.equal((await call(session.POST, "/api/auth/session", { method: "POST", body: { idToken: "t-old" } })).status, 401);

  fake.db.seed("users/legacy-5", { id: "legacy-5", email: "legacy@example.com", emailVerified: true, role: "ADMIN", handle: "oldhand", createdAt: new Date("2025-01-01"), displayName: "L", avatarUrl: null, googleSub: null, lastLoginAt: null });
  fake.auth.registerToken("t-unv2", { uid: "u-x", email: "legacy@example.com", email_verified: false });
  await call(session.POST, "/api/auth/session", { method: "POST", body: { idToken: "t-unv2" } });
  assert.equal(fake.db.get("users/u-x")!.role, "USER", "unverified email must not inherit a legacy admin role");
  assert.ok(fake.db.get("users/legacy-5"));

  fake.auth.registerToken("t-leg", { uid: "u-leg", email: "legacy@example.com" });
  assert.equal((await call(session.POST, "/api/auth/session", { method: "POST", body: { idToken: "t-leg" } })).status, 200);
  assert.equal(fake.db.get("users/u-leg")!.role, "ADMIN");
  assert.equal(fake.db.get("users/u-leg")!.handle, "oldhand");
  assert.equal(fake.db.get("users/legacy-5"), undefined, "legacy doc consumed");
});

/* -------------------------- C. rate limiting -------------------------- */
test("application endpoint is rate limited with 429 + Retry-After", async () => {
  const codes: number[] = [];
  for (let i = 0; i < 5; i++) codes.push((await call(apps.POST, "/api/applications", { method: "POST", body: { ...GOOD_APP, handle: `ada${i}` } })).status);
  assert.deepEqual(codes, [201, 201, 201, 429, 429]);
  const blocked = await call(apps.POST, "/api/applications", { method: "POST", body: GOOD_APP });
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get("retry-after")) > 0);
});

test("rate limit key is the proxy-observed IP: a forged leftmost X-Forwarded-For does not reset it", async () => {
  const send = (xff: string) => call(apps.POST, "/api/applications", { method: "POST", body: GOOD_APP, headers: { "x-forwarded-for": xff } });
  for (let i = 0; i < 3; i++) assert.equal((await send(`${i}.${i}.${i}.${i}, 198.51.100.7`)).status, 201);
  assert.equal((await send("9.9.9.9, 198.51.100.7")).status, 429);
  assert.equal((await send("9.9.9.9, 198.51.100.8")).status, 201, "a different real client is unaffected");
});

test("rate-limit state is shared through Firestore (survives restarts / multiple instances)", async () => {
  for (let i = 0; i < 3; i++) assert.equal((await rateLimit("shared:k", 3, 60_000)).ok, true);
  const docs = fake.db.list("rateLimits/");
  assert.equal(docs.length, 1);
  assert.equal(fake.db.get(docs[0])!.count, 3);
  assert.ok(fake.db.get(docs[0])!.expiresAt, "TTL field present");
  assert.equal((await rateLimit("shared:k", 3, 60_000)).ok, false);
});

test("rate limiter degrades to a per-instance limit if Firestore fails (and keeps limiting)", async () => {
  const orig = fake.db.runTransaction.bind(fake.db);
  fake.db.runTransaction = (async () => { throw new Error("unavailable"); }) as typeof fake.db.runTransaction;
  try {
    const res: boolean[] = [];
    for (let i = 0; i < 4; i++) res.push((await rateLimit("fallback:k", 2, 60_000)).ok);
    assert.deepEqual(res, [true, true, false, false]);
  } finally {
    fake.db.runTransaction = orig;
  }
});

test("verify endpoint is rate limited", async () => {
  addMember("PG-AAAA-BBBB-CC");
  let last = 0;
  for (let i = 0; i < 31; i++) last = (await call(verify.POST, "/api/verify", { method: "POST", body: { code: "PG-ZZZZ-ZZZZ-ZZ" } })).status;
  assert.equal(last, 429);
});

/* ---------------------- D. public data protection ---------------------- */
test("public member APIs hide unlisted members and internal fields", async () => {
  addMember("PG-AAAA-AAAA-AA", { handle: "shown", visible: true });
  addMember("PG-BBBB-BBBB-BB", { handle: "secret", visible: false, bio: "private" });

  const list = await call(members.GET, "/api/members");
  const rows = list.json!.members as Record<string, unknown>[];
  assert.deepEqual(rows.map((m) => m.handle), ["shown"]);
  for (const m of rows) assert.ok(!("visible" in m) && !("createdAt" in m));
  assert.equal((await call(members.GET, "/api/members?q=secret")).json!.members instanceof Array, true);
  assert.equal(((await call(members.GET, "/api/members?q=secret")).json!.members as unknown[]).length, 0);

  assert.equal((await call(memberOne.GET, "/api/members/x", { params: { code: "PG-BBBB-BBBB-BB" } })).status, 404);
  const pub = await call(memberOne.GET, "/api/members/x", { params: { code: "PG-AAAA-AAAA-AA" } });
  assert.equal(pub.status, 200);
  assert.ok(!("visible" in (pub.json!.member as object)));
  const asAdmin = await call(memberOne.GET, "/api/members/x", { params: { code: "PG-BBBB-BBBB-BB" }, cookie: signIn("ADMIN") });
  assert.equal(asAdmin.status, 200);

  // verify: by code and by handle, hidden is indistinguishable from unknown
  for (const code of ["PG-BBBB-BBBB-BB", "secret", "no-such-code"]) {
    const r = await call(verify.POST, "/api/verify", { method: "POST", body: { code }, headers: { "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 200)}` } });
    assert.equal(r.status, 404, code);
  }
  const okv = await call(verify.POST, "/api/verify", { method: "POST", body: { code: "shown" } });
  assert.equal(okv.status, 200);
  assert.ok(!("visible" in (okv.json!.member as object)));
});

test("hidden competitions are not reachable by id/slug for the public, and public payloads are minimal", async () => {
  addCompetition(1, { visible: true });
  addCompetition(2, { visible: false });
  assert.equal((await call(compOne.GET, "/api/competitions/2", { params: { id: "2" } })).status, 404);
  assert.equal((await call(compOne.GET, "/api/competitions/comp-2", { params: { id: "comp-2" } })).status, 404);
  const pub = await call(compOne.GET, "/api/competitions/1", { params: { id: "1" } });
  assert.equal(pub.status, 200);
  assert.ok(!("visible" in (pub.json!.competition as object)));
  assert.equal((await call(compOne.GET, "/api/competitions/2", { params: { id: "2" }, cookie: signIn("ADMIN") })).status, 200);
});

test("applications (private) are never returned to the public", async () => {
  await call(apps.POST, "/api/applications", { method: "POST", body: GOOD_APP });
  assert.equal(fake.db.list("applications/").length, 1);
  assert.equal((await call(apps.GET, "/api/applications")).status, 401);
  const admin = await call(apps.GET, "/api/applications", { cookie: signIn("ADMIN") });
  assert.equal((admin.json!.applications as unknown[]).length, 1);
});

/* -------------------- E. injection / validation -------------------- */
test("javascript:/data: URLs are rejected on write and filtered on read", async () => {
  const admin = signIn("ADMIN");
  addMember("PG-AAAA-AAAA-AA", { id: 1 });
  for (const bad of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,<script>alert(1)</script>", "vbscript:x", "//evil.example", " javascript:alert(1)", "https://ok.example/\u0000x"]) {
    const r = await call(memberOne.PATCH, "/api/members/x", { method: "PATCH", cookie: admin, params: { code: "PG-AAAA-AAAA-AA" }, body: { linkedin: bad } });
    assert.equal(r.status, 422, bad);
  }
  const good = await call(memberOne.PATCH, "/api/members/x", { method: "PATCH", cookie: admin, params: { code: "PG-AAAA-AAAA-AA" }, body: { github: "https://github.com/ada", accent: "red;background:url(x)" } });
  assert.equal(good.status, 200);
  assert.equal(fake.db.get("members/PG-AAAA-AAAA-AA")!.github, "https://github.com/ada");
  assert.equal(fake.db.get("members/PG-AAAA-AAAA-AA")!.accent, "#FF3434", "non-hex accent replaced");

  // links/achievements: unsafe urls dropped
  await call(memberOne.PATCH, "/api/members/x", { method: "PATCH", cookie: admin, params: { code: "PG-AAAA-AAAA-AA" }, body: { links: [{ label: "bad", url: "javascript:alert(1)" }, { label: "good", url: "https://ok.example" }], achievements: [{ title: "T", evidenceUrl: "javascript:1" }] } });
  const links = fake.db.list("members/PG-AAAA-AAAA-AA/links/").map((k) => fake.db.get(k)!.label);
  assert.deepEqual(links, ["good"]);
  assert.equal(fake.db.get(fake.db.list("members/PG-AAAA-AAAA-AA/achievements/")[0])!.evidenceUrl, null);

  // competitions
  const c = await call(comps.POST, "/api/competitions", { method: "POST", cookie: admin, body: { name: "X CTF", year: "2026", resultsUrl: "javascript:alert(1)", logoUrl: "https://ok.example/l.png", challenges: [{ name: "c", writeupUrl: "javascript:1" }] } });
  assert.equal(c.status, 201);
  const stored = fake.db.get("competitions/1")!;
  assert.equal(stored.resultsUrl, null);
  assert.equal(stored.logoUrl, "https://ok.example/l.png");

  // applications
  const a = await call(apps.POST, "/api/applications", { method: "POST", body: { ...GOOD_APP, github: "javascript:alert(1)" } });
  assert.equal(a.status, 422);

  // legacy bad data already in the database never reaches responses
  addMember("PG-LEGA-CY00-00", { handle: "legacy", linkedin: "javascript:alert(1)", avatarUrl: "data:image/svg+xml,<svg onload=alert(1)>" });
  const r = await call(memberOne.GET, "/api/members/x", { params: { code: "PG-LEGA-CY00-00" } });
  assert.equal((r.json!.member as Record<string, unknown>).linkedin, null);
  assert.equal((r.json!.member as Record<string, unknown>).avatarUrl, null);
});

test("input length limits and bad payloads do not crash or persist oversized data", async () => {
  const admin = signIn("ADMIN");
  const r = await call(members.POST, "/api/members", { method: "POST", cookie: admin, body: { handle: "h".repeat(500), realName: "n".repeat(500), bio: "b".repeat(100000) } });
  assert.equal(r.status, 200);
  const m = fake.db.get(fake.db.list("members/").find((k) => k.split("/").length === 2)!)!;
  assert.ok((m.handle as string).length <= 40 && (m.realName as string).length <= 120 && (m.bio as string).length <= 4000);
  const bad = await call(members.POST, "/api/members", { method: "POST", cookie: admin, body: "not-json-object" });
  assert.equal(bad.status, 400);
});

/* ---------------------------- file uploads ---------------------------- */
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const form = (data: Buffer | string, name = "a.png", type = "image/png") => {
  const f = new FormData();
  f.set("file", new File([data as BlobPart], name, { type }));
  return f;
};
test("uploads: admin only; reject wrong type, spoofed type, SVG and oversized files", async () => {
  assert.equal((await call(uploads.POST, "/api/uploads", { method: "POST", form: form(PNG) })).status, 401);
  assert.equal((await call(uploads.POST, "/api/uploads", { method: "POST", form: form(PNG), cookie: signIn("USER") })).status, 403);
  const admin = signIn("ADMIN");
  assert.equal((await call(uploads.POST, "/api/uploads", { method: "POST", form: form("hello", "a.txt", "text/plain"), cookie: admin })).status, 415);
  assert.equal((await call(uploads.POST, "/api/uploads", { method: "POST", form: form("<svg onload=alert(1)>", "a.svg", "image/svg+xml"), cookie: admin })).status, 415);
  assert.equal((await call(uploads.POST, "/api/uploads", { method: "POST", form: form("<html>", "evil.png", "image/png"), cookie: admin })).status, 415, "spoofed content-type");
  assert.equal((await call(uploads.POST, "/api/uploads", { method: "POST", form: form(Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)])), cookie: admin })).status, 413);
  const noFile = new FormData();
  assert.equal((await call(uploads.POST, "/api/uploads", { method: "POST", form: noFile, cookie: admin })).status, 400);
  assert.equal(fake.bucket.files.size, 0);

  const ok = await call(uploads.POST, "/api/uploads", { method: "POST", form: form(PNG), cookie: admin });
  assert.equal(ok.status, 201);
  assert.match(String(ok.json!.path), /^public\/avatars\/\d+-[0-9a-f]{12}\.png$/);
  assert.equal(fake.bucket.files.size, 1);
  assert.match(String(ok.json!.url), /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/x\.firebasestorage\.app\/o\/public%2Favatars/);
});

/* ------------------------- rules (static checks) ------------------------- */
test("Firestore/Storage rules: no client writes, no public members/applications/users", () => {
  const fs = readFileSync("firestore.rules", "utf8");
  assert.ok(!/allow\s+(write|create|update|delete)[^;]*:\s*if\s+true/.test(fs));
  assert.ok(/match \/\{document=\*\*\}[\s\S]*allow write: if false/.test(fs));
  for (const c of ["members", "applications", "adminAllowlist", "rateLimits", "auditLogs"]) {
    assert.ok(!new RegExp(`match /${c}/\\{[^}]+\\}\\s*\\{[^}]*allow read: if true`).test(fs), c);
  }
  const st = readFileSync("storage.rules", "utf8");
  assert.ok(!/allow\s+[a-z, ]*write[^;]*:\s*if\s+true/.test(st));
  assert.ok(/match \/\{allPaths=\*\*\}\s*\{\s*allow read, write: if false/.test(st));
});

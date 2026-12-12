/** Phase 3: admin workflows end to end through the real route handlers. MOCKED Firebase. */
import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { setupEnv, resetFake, signIn, call, fake } from "./helpers/env";
import { addCompetition, addDomain, addMember, markSeeded } from "./helpers/data";

/* eslint-disable @typescript-eslint/no-explicit-any */
let R: Record<string, any>;
let admin: string;

before(async () => {
  await setupEnv();
  R = {
    members: await import("../src/app/api/members/route"),
    member: await import("../src/app/api/members/[code]/route"),
    comps: await import("../src/app/api/competitions/route"),
    comp: await import("../src/app/api/competitions/[id]/route"),
    content: await import("../src/app/api/content/route"),
    apps: await import("../src/app/api/applications/route"),
    app: await import("../src/app/api/applications/[id]/route"),
    domains: await import("../src/app/api/domains/route"),
    domain: await import("../src/app/api/domains/[id]/route"),
    timeline: await import("../src/app/api/timeline/route"),
    tl: await import("../src/app/api/timeline/[id]/route"),
    users: await import("../src/app/api/users/route"),
    session: await import("../src/app/api/auth/session/route"),
    uploads: await import("../src/app/api/uploads/route"),
    verify: await import("../src/app/api/verify/route"),
  };
});
beforeEach(() => {
  resetFake();
  markSeeded();
  admin = signIn("ADMIN");
});

const as = (o: Record<string, unknown> = {}) => ({ cookie: admin, ...o });

test("members: create → list → update (domains/links/achievements) → profile → delete", async () => {
  addDomain(1, "web");
  addDomain(2, "crypto");
  const created = await call(R.members.POST, "/api/members", as({ method: "POST", body: { handle: "nova", realName: "Nova N", role: "WEB" } }));
  assert.equal(created.status, 200, created.text);
  const m = created.json!.member as { code: string; id: number };
  assert.match(m.code, /^PG-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{2}$/);
  assert.equal(typeof m.id, "number");

  const dup = await call(R.members.POST, "/api/members", as({ method: "POST", body: { handle: "nova", realName: "Other" } }));
  assert.equal(dup.status, 409);
  const missing = await call(R.members.POST, "/api/members", as({ method: "POST", body: { handle: "x" } }));
  assert.equal(missing.status, 400);

  const pub = await call(R.members.GET, "/api/members");
  assert.deepEqual((pub.json!.members as { handle: string }[]).map((x) => x.handle), ["nova"]);

  const patch = await call(R.member.PATCH, `/api/members/${m.code}`, as({
    method: "PATCH", params: { code: m.code },
    body: {
      bio: "Hello", flagsCaptured: 7, domains: ["crypto", "web", "bogus"],
      links: [{ label: "GH", url: "https://github.com/nova", category: "code" }, { label: "bad", url: "javascript:alert(1)" }],
      achievements: [{ title: "Top 10", year: "2026", kind: "ctf" }],
    },
  }));
  assert.equal(patch.status, 200, patch.text);

  const prof = await call(R.member.GET, `/api/members/${m.code}`, { params: { code: m.code } });
  const p = prof.json!.member as any;
  assert.equal(p.bio, "Hello");
  assert.deepEqual(p.domains.map((d: any) => d.slug).sort(), ["crypto", "web"]); // unknown slug ignored
  assert.deepEqual(p.links.map((l: any) => l.url), ["https://github.com/nova"]); // javascript: dropped
  assert.equal(p.links[0].category, "CODE");
  assert.equal(p.achievements[0].title, "Top 10");

  // replace semantics: links can be cleared
  await call(R.member.PATCH, `/api/members/${m.code}`, as({ method: "PATCH", params: { code: m.code }, body: { links: [] } }));
  const again = await call(R.member.GET, `/api/members/${m.code}`, { params: { code: m.code } });
  assert.equal((again.json!.member as any).links.length, 0);

  const del = await call(R.member.DELETE, `/api/members/${m.code}`, as({ method: "DELETE", params: { code: m.code } }));
  assert.equal(del.status, 200);
  assert.equal(fake.db.has(`members/${m.code}`), false);
  assert.equal((await call(R.member.GET, `/api/members/${m.code}`, { params: { code: m.code } })).status, 404);
  assert.equal((await call(R.member.DELETE, `/api/members/${m.code}`, as({ method: "DELETE", params: { code: m.code } }))).status, 404);
});

test("members: lookups are case-insensitive on the code; unknown codes 404 (no crash on odd input)", async () => {
  addMember("PG-AAAA-BBBB-CC", { visible: true });
  const ok = await call(R.member.GET, "/x", { params: { code: "pg-aaaa-bbbb-cc" } });
  assert.equal(ok.status, 200);
  for (const code of ["", "a/b", "%00", "x".repeat(500)]) {
    const r = await call(R.member.GET, "/x", { params: { code } });
    assert.equal(r.status, 404, code);
  }
});

test("domains: create, duplicate slug 409, update, delete strips the slug from members", async () => {
  const c = await call(R.domains.POST, "/api/domains", as({ method: "POST", body: { label: "Reverse Engineering" } }));
  assert.equal(c.status, 201, c.text);
  const d = c.json!.domain as { id: number; slug: string };
  assert.equal(d.slug, "reverse-engineering");
  assert.equal((await call(R.domains.POST, "/api/domains", as({ method: "POST", body: { label: "Reverse Engineering" } }))).status, 409);
  assert.equal((await call(R.domains.POST, "/api/domains", as({ method: "POST", body: {} }))).status, 400);

  const up = await call(R.domain.PATCH, `/api/domains/${d.id}`, as({ method: "PATCH", params: { id: String(d.id) }, body: { label: "RE", visible: false } }));
  assert.equal((up.json!.domain as any).label, "RE");
  assert.equal((await call(R.domain.PATCH, "/x", as({ method: "PATCH", params: { id: "999" }, body: { label: "z" } }))).status, 404);
  assert.equal((await call(R.domain.PATCH, "/x", as({ method: "PATCH", params: { id: "abc" }, body: {} }))).status, 400);

  addMember("M1", { domainSlugs: [d.slug, "web"] });
  const del = await call(R.domain.DELETE, `/api/domains/${d.id}`, as({ method: "DELETE", params: { id: String(d.id) } }));
  assert.equal(del.status, 200);
  assert.deepEqual((fake.db.get("members/M1") as any).domainSlugs, ["web"]);
});

test("competitions: create with results+challenges, read by numeric id AND slug, update, cascade delete", async () => {
  addMember("PG-X", { id: 42, handle: "alpha", visible: true });
  const c = await call(R.comps.POST, "/api/competitions", as({
    method: "POST",
    body: {
      name: "Spooky CTF 2026", year: "2026", placement: "50", teamScore: "6019", visible: true,
      resultsUrl: "https://ctf.example/results", logoUrl: "javascript:alert(1)",
      results: [{ handle: "alpha", score: "300", solved: 4, verified: true }, { handle: "" }],
      challenges: [{ name: "baby-web", category: "web", points: "100", solverHandle: "alpha" }],
    },
  }));
  assert.equal(c.status, 201, c.text);
  const comp = c.json!.competition as any;
  assert.equal(comp.slug, "spooky-ctf-2026");
  assert.equal(comp.logoUrl, null); // unsafe url dropped

  for (const key of [String(comp.id), comp.slug]) {
    const r = await call(R.comp.GET, "/x", { params: { id: key } });
    assert.equal(r.status, 200, key);
    const v = r.json!.competition as any;
    assert.equal(v.results.length, 1);
    assert.equal(v.results[0].memberId, 42); // linked by handle
    assert.equal(v.challenges[0].name, "baby-web");
  }

  const up = await call(R.comp.PATCH, `/api/competitions/${comp.id}`, as({ method: "PATCH", params: { id: String(comp.id) }, body: { placement: "12", results: [] } }));
  assert.equal(up.status, 200, up.text);
  const after = await call(R.comp.GET, "/x", { params: { id: String(comp.id) } });
  assert.equal((after.json!.competition as any).placement, "12");
  assert.equal((after.json!.competition as any).results.length, 0);
  assert.equal((after.json!.competition as any).challenges.length, 1); // untouched when not supplied

  const del = await call(R.comp.DELETE, `/api/competitions/${comp.id}`, as({ method: "DELETE", params: { id: String(comp.id) } }));
  assert.equal(del.status, 200);
  assert.equal(fake.db.list(`competitions/${comp.id}/challenges`).length, 0);
  assert.equal((await call(R.comp.GET, "/x", { params: { id: String(comp.id) } })).status, 404);
  assert.equal((await call(R.comp.PATCH, "/x", as({ method: "PATCH", params: { id: "9999" }, body: { placement: "1" } }))).status, 404);
  assert.equal((await call(R.comps.POST, "/api/competitions", as({ method: "POST", body: { year: "2026" } }))).status, 400);
});

test("timeline: create, update, draft is hidden publicly, delete", async () => {
  const c = await call(R.timeline.POST, "/api/timeline", as({ method: "POST", body: { year: "2027", title: "Milestone", description: "x", status: "draft" } }));
  assert.equal(c.status, 201, c.text);
  const e = c.json!.entry as { id: number };
  assert.equal(((await call(R.timeline.GET, "/api/timeline")).json!.entries as unknown[]).length, 0);
  await call(R.tl.PATCH, `/api/timeline/${e.id}`, as({ method: "PATCH", params: { id: String(e.id) }, body: { status: "published", title: "Milestone!" } }));
  const pub = (await call(R.timeline.GET, "/api/timeline")).json!.entries as any[];
  assert.equal(pub[0].title, "Milestone!");
  assert.equal((await call(R.timeline.POST, "/api/timeline", as({ method: "POST", body: { year: "", title: "" } }))).status, 400);
  assert.equal((await call(R.tl.DELETE, "/x", as({ method: "DELETE", params: { id: String(e.id) } }))).status, 200);
  assert.equal((await call(R.tl.DELETE, "/x", as({ method: "DELETE", params: { id: String(e.id) } }))).status, 404);
});

test("site content: update a section, unknown section rejected, reset restores defaults", async () => {
  const before = (await call(R.content.GET, "/api/content")).json!.settings as any;
  const key = Object.keys(before)[0];
  const set = await call(R.content.PUT, "/api/content", as({ method: "PUT", body: { key, value: before[key] } }));
  assert.equal(set.status, 200, set.text);
  assert.equal((await call(R.content.PUT, "/api/content", as({ method: "PUT", body: { key: "nope", value: {} } }))).status, 400);
  assert.equal(fake.db.has(`siteSettings/${key}`), true);
  const reset = await call(R.content.DELETE, `/api/content?key=${key}`, as({ method: "DELETE" }));
  assert.equal(reset.status, 200);
  assert.equal(fake.db.has(`siteSettings/${key}`), false);
});

test("applications: public submit → admin list → status workflow → delete; bad input is 422", async () => {
  const GOOD = {
    fullName: "Ada Lovelace", email: "ada@example.com", country: "Egypt", city: "Sohag", university: "SNU",
    academicYear: "2", handle: "ada", domains: ["web"], experienceLevel: "beginner",
    motivation: "I want to learn offensive security with a serious team and contribute writeups.",
  };
  const bad = await call(R.apps.POST, "/api/applications", { method: "POST", body: { fullName: "x" }, headers: { "x-forwarded-for": "198.51.100.1" } });
  assert.equal(bad.status, 422);
  const ok = await call(R.apps.POST, "/api/applications", { method: "POST", body: GOOD, headers: { "x-forwarded-for": "198.51.100.2" } });
  assert.equal(ok.status, 201, ok.text);
  const id = ok.json!.id as number;
  const honeypot = await call(R.apps.POST, "/api/applications", { method: "POST", body: { ...GOOD, website: "spam" }, headers: { "x-forwarded-for": "198.51.100.3" } });
  assert.equal(honeypot.json!.id, 0);
  assert.equal(fake.db.list("applications").length, 1); // honeypot stored nothing

  const list = await call(R.apps.GET, "/api/applications", as());
  assert.equal((list.json!.applications as unknown[]).length, 1);
  for (const status of ["under review", "ACCEPTED"]) {
    const r = await call(R.app.PATCH, `/api/applications/${id}`, as({ method: "PATCH", params: { id: String(id) }, body: { status, adminNotes: "ok" } }));
    assert.equal(r.status, 200, r.text);
  }
  assert.equal((fake.db.get(`applications/${id}`) as any).status, "ACCEPTED");
  assert.equal((await call(R.app.PATCH, "/x", as({ method: "PATCH", params: { id: String(id) }, body: { status: "HIRED" } }))).status, 400);
  assert.equal((await call(R.app.DELETE, "/x", as({ method: "DELETE", params: { id: String(id) } }))).status, 200);
  assert.equal((await call(R.app.DELETE, "/x", as({ method: "DELETE", params: { id: String(id) } }))).status, 404);
});

test("ids: new records continue after migrated counters (legacy ids stay valid)", async () => {
  fake.db.seed("counters/domains", { next: 50 });
  addDomain(49, "legacy");
  const c = await call(R.domains.POST, "/api/domains", as({ method: "POST", body: { label: "Brand New" } }));
  assert.equal((c.json!.domain as any).id, 50);
  assert.ok(fake.db.has("domains/49") && fake.db.has("domains/50"));
  addCompetition(7, { slug: "old-ctf", visible: true });
  assert.equal((await call(R.comp.GET, "/x", { params: { id: "7" } })).status, 200);
  assert.equal((await call(R.comp.GET, "/x", { params: { id: "old-ctf" } })).status, 200);
});

test("auth session: persists across requests, reports admin, DELETE signs out and the cookie stops working", async () => {
  const me = await call(R.session.GET, "/api/auth/session", { cookie: admin });
  assert.equal((me.json as any).user.role, "ADMIN");
  assert.equal((me.json as any).isAdmin, true);
  const again = await call(R.session.GET, "/api/auth/session", { cookie: admin });
  assert.equal((again.json as any).isAdmin, true);
  const out = await call(R.session.DELETE, "/api/auth/session", { method: "DELETE", cookie: admin });
  assert.equal(out.status, 200);
  const gone = await call(R.session.GET, "/api/auth/session", { cookie: admin });
  assert.equal((gone.json as any).user, null);
  assert.equal((gone.json as any).isAdmin, false);
});

test("uploads: valid PNG stored under public/ and a Storage URL is returned", async () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
  const form = new FormData();
  form.set("file", new File([png], "a.png", { type: "image/png" }));
  form.set("folder", "avatars");
  const r = await call(R.uploads.POST, "/api/uploads", as({ method: "POST", form }));
  assert.equal(r.status, 201, r.text);
  assert.match(r.json!.path as string, /^public\/avatars\/\d+-[0-9a-f]{12}\.png$/);
  assert.match(r.json!.url as string, /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/.+\/o\/public%2Favatars%2F/);
});

test("verify: finds a listed member by code and never an unlisted one", async () => {
  addMember("PG-AAAA-BBBB-CC", { visible: true });
  addMember("PG-HIDD-ENNN-XX", { visible: false });
  const ok = await call(R.verify.POST ?? R.verify.GET, "/api/verify?code=PG-AAAA-BBBB-CC", { method: R.verify.POST ? "POST" : "GET", body: R.verify.POST ? { code: "PG-AAAA-BBBB-CC" } : undefined });
  assert.equal(ok.status, 200, ok.text);
  assert.equal((ok.json as any).member.code, "PG-AAAA-BBBB-CC");
  const hidden = await call(R.verify.POST ?? R.verify.GET, "/api/verify?code=PG-HIDD-ENNN-XX", { method: R.verify.POST ? "POST" : "GET", body: R.verify.POST ? { code: "PG-HIDD-ENNN-XX" } : undefined });
  assert.equal((hidden.json as any).member ?? null, null);
});

test("ids: a counter that fell behind the data never overwrites existing records", async () => {
  // Counters missing/behind (restore from backup, partial migration): documents 1..3 already exist.
  addCompetition(1, { slug: "keep-1", name: "Keep 1", visible: true });
  addCompetition(3, { slug: "keep-3", name: "Keep 3", visible: true });
  addDomain(5, "kept");
  addMember("PG-KEEP", { id: 7, handle: "kept-member", visible: true });
  const c = await call(R.comps.POST, "/api/competitions", as({ method: "POST", body: { name: "Brand New", year: "2026", placement: "9" } }));
  assert.equal(c.status, 201, c.text);
  assert.equal((c.json!.competition as any).id, 4); // resynced past the highest existing id
  assert.equal((fake.db.get("competitions/1") as any).name, "Keep 1");
  assert.equal((fake.db.get("competitions/3") as any).name, "Keep 3");

  const d = await call(R.domains.POST, "/api/domains", as({ method: "POST", body: { label: "Fresh" } }));
  assert.notEqual((d.json!.domain as any).id, 5); // unique: a free id is fine, a taken one is not
  assert.equal(fake.db.list("domains/").length, 2);
  assert.equal((fake.db.get("domains/5") as any).slug, "kept");

  const m = await call(R.members.POST, "/api/members", as({ method: "POST", body: { handle: "newbie", realName: "N" } }));
  assert.notEqual((m.json!.member as any).id, 7);
  assert.equal(fake.db.list("members/").filter((p: string) => p.split("/").length === 2).length, 2);
  assert.equal((fake.db.get("members/PG-KEEP") as any).handle, "kept-member");
});

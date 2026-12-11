/** Phase 2 follow-up: public timeline/domains leaks. MOCKED Firebase. */
import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { setupEnv, resetFake, signIn, call } from "./helpers/env";
import { addDomain, addMember, addTimeline, markSeeded } from "./helpers/data";

let timeline: typeof import("../src/app/api/timeline/route");
let domains: typeof import("../src/app/api/domains/route");
let lib: typeof import("../src/lib/members");

before(async () => {
  await setupEnv();
  timeline = await import("../src/app/api/timeline/route");
  domains = await import("../src/app/api/domains/route");
  lib = await import("../src/lib/members");
});
beforeEach(() => {
  resetFake();
  markSeeded();
});

test("GET /api/timeline: public sees only published+visible entries, minimal fields", async () => {
  addTimeline(1);
  addTimeline(2, { status: "draft" });
  addTimeline(3, { visible: false });
  const r = await call(timeline.GET, "/api/timeline");
  const entries = r.json!.entries as Record<string, unknown>[];
  assert.deepEqual(entries.map((e) => e.id), [1]);
  assert.equal("status" in entries[0] || "visible" in entries[0] || "createdAt" in entries[0], false);
});

test("GET /api/timeline: administrators still see drafts and hidden entries", async () => {
  addTimeline(1);
  addTimeline(2, { status: "draft" });
  addTimeline(3, { visible: false });
  const admin = signIn("ADMIN");
  const r = await call(timeline.GET, "/api/timeline", { cookie: admin });
  assert.equal((r.json!.entries as unknown[]).length, 3);
  const user = signIn("USER");
  const r2 = await call(timeline.GET, "/api/timeline", { cookie: user });
  assert.equal((r2.json!.entries as unknown[]).length, 1);
});

test("GET /api/domains: unlisted domains and hidden-member counts stay private", async () => {
  addDomain(1, "web");
  addDomain(2, "secret", false);
  addMember("A", { visible: true, domainSlugs: ["web"] });
  addMember("B", { visible: false, domainSlugs: ["web", "secret"] });
  const pub = await call(domains.GET, "/api/domains");
  const list = pub.json!.domains as Record<string, unknown>[];
  assert.deepEqual(list.map((d) => d.slug), ["web"]);
  assert.equal(list[0].memberCount, 1); // the unlisted member is not counted
  assert.equal("visible" in list[0] || "createdAt" in list[0], false);

  const admin = signIn("ADMIN");
  const adm = await call(domains.GET, "/api/domains", { cookie: admin });
  const all = adm.json!.domains as Record<string, unknown>[];
  assert.deepEqual(all.map((d) => d.slug), ["web", "secret"]);
  assert.equal(all[0].memberCount, 2);
});

test("member tags: unlisted domains hidden publicly but kept for the admin editor", async () => {
  addDomain(1, "web");
  addDomain(2, "secret", false);
  addMember("A", { visible: true, domainSlugs: ["web", "secret"] });
  const pub = await lib.listMemberCards();
  assert.deepEqual(pub[0].domains.map((d) => d.slug), ["web"]);
  const admin = await lib.listMemberCards({ includeHidden: true });
  assert.deepEqual(admin[0].domains.map((d) => d.slug), ["web", "secret"]);
});

/**
 * Phase 3: every page renders with the REAL components and route logic against
 * MOCKED Firestore data (react-dom/server). Not a browser test and not a real-Firebase test.
 */
import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { setupEnv, resetFake, signIn, fake } from "../helpers/env";
import { addCompetition, addDomain, addMember, addTimeline, markSeeded } from "../helpers/data";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function render(mod: any, props: { params?: Record<string, string>; searchParams?: Record<string, string> } = {}) {
  const el = await mod.default({ params: Promise.resolve(props.params ?? {}), searchParams: Promise.resolve(props.searchParams ?? {}) });
  return renderToStaticMarkup(el);
}
const notFound = async (p: Promise<unknown>) => {
  await assert.rejects(p, (e: any) => /NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/.test(String(e?.digest ?? e?.message)));
};
const page = (name: string) => import(`../../src/app/${name}`);

before(async () => {
  await setupEnv();
});
beforeEach(() => {
  resetFake();
  markSeeded();
  fake.ctx.cookies = {};
  fake.ctx.headers = new Headers();
  addDomain(1, "web");
  addDomain(2, "secret-domain", false);
  addMember("PG-AAAA-BBBB-CC", { visible: true, handle: "alpha", realName: "Alpha One", coreTeam: true, position: "Captain", domainSlugs: ["web", "secret-domain"] });
  addMember("PG-HIDD-ENNN-XX", { visible: false, handle: "ghost-handle", realName: "Ghost Person" });
  addCompetition(1, { visible: true, name: "Public CTF", slug: "public-ctf" });
  addCompetition(2, { visible: false, name: "Secret CTF", slug: "secret-ctf" });
  addTimeline(1, { title: "Published milestone" });
  addTimeline(2, { title: "Draft milestone", status: "draft" });
});

const PUBLIC = ["page", "members/page", "competitions/page", "team/page", "performance/page", "archive/page", "engine/page", "join/page", "login/page", "verify/page", "account/page"];

for (const name of PUBLIC) {
  test(`page /${name.replace(/\/?page$/, "")} renders and leaks nothing unlisted`, async () => {
    const html = renderToStaticMarkup(await (await page(name)).default({ params: Promise.resolve({}), searchParams: Promise.resolve({}) }));
    assert.ok(html.length > 300, "non-trivial HTML");
    for (const secret of ["ghost-handle", "Ghost Person", "PG-HIDD-ENNN-XX", "Secret CTF", "secret-ctf", "secret-domain", "Draft milestone"]) {
      assert.equal(html.includes(secret), false, `${secret} leaked on ${name}`);
    }
  });
}

test("listed content appears: members, competitions, timeline", async () => {
  assert.match(await render(await page("members/page")), /alpha/);
  assert.match(await render(await page("competitions/page")), /Public CTF/);
  assert.match(await render(await page("page")), /Published milestone/);
});

test("member profile + badge: listed renders; unlisted/unknown → 404; admin can preview unlisted", async () => {
  const profile = await page("members/[code]/page");
  const badge = await page("members/[code]/badge/page");
  const ok = await render(profile, { params: { code: "PG-AAAA-BBBB-CC" } });
  assert.match(ok, /alpha/);
  assert.equal(ok.includes("secret-domain"), false);
  assert.ok((await render(badge, { params: { code: "PG-AAAA-BBBB-CC" } })).length > 200);
  await notFound(render(profile, { params: { code: "PG-HIDD-ENNN-XX" } }));
  await notFound(render(badge, { params: { code: "PG-HIDD-ENNN-XX" } }));
  await notFound(render(profile, { params: { code: "NOPE" } }));
  fake.ctx.cookies = { pg_session: signIn("ADMIN") };
  assert.match(await render(profile, { params: { code: "PG-HIDD-ENNN-XX" } }), /ghost-handle/);
});

test("competition detail: by slug and numeric id; unlisted → 404 for the public", async () => {
  const detail = await page("competitions/[slug]/page");
  assert.match(await render(detail, { params: { slug: "public-ctf" } }), /Public CTF/);
  assert.match(await render(detail, { params: { slug: "1" } }), /Public CTF/);
  await notFound(render(detail, { params: { slug: "secret-ctf" } }));
  await notFound(render(detail, { params: { slug: "2" } }));
});

test("verify page: renders the console, pre-filling the code from the URL (lookup itself is /api/verify)", async () => {
  const html = await render(await page("verify/page"), { searchParams: { code: "PG-AAAA-BBBB-CC" } });
  assert.match(html, /PG-AAAA-BBBB-CC/);
  assert.equal(html.includes("ghost-handle"), false);
});

/** Find the props handed to a client component anywhere in a React element tree. */
function findProps(node: any, key: string): any {
  if (!node || typeof node !== "object") return null;
  if (node.props && key in node.props) return node.props;
  const kids = node.props?.children;
  for (const k of Array.isArray(kids) ? kids : [kids]) {
    const r = findProps(k, key);
    if (r) return r;
  }
  return null;
}

test("admin page: anonymous/non-admin props carry NO private data (they are serialised to the browser); admin gets it", async () => {
  const admin: any = await page("admin/page");
  addMember("PG-PRIV-ATE0-00", { visible: false, handle: "private-handle" });
  fake.db.seed("applications/1", { id: 1, fullName: "Applicant", email: "a@b.co", status: "PENDING", createdAt: new Date(), updatedAt: new Date() });
  const props = async () => findProps(await admin.default({}), "initialMembers");

  const anon = await props();
  for (const k of ["initialMembers", "initialDomains", "initialApplications", "initialCompetitions", "initialTimeline"]) {
    assert.deepEqual(anon[k], [], `anonymous received ${k}`);
  }
  assert.equal(anon.initiallyAuthed, false);

  fake.ctx.cookies = { pg_session: signIn("USER") };
  const user = await props();
  assert.deepEqual(user.initialMembers, []);
  assert.deepEqual(user.initialApplications, []);
  assert.equal(user.initiallyAuthed, false);

  fake.ctx.cookies = { pg_session: signIn("ADMIN") };
  const adm = await props();
  assert.equal(adm.initiallyAuthed, true);
  assert.ok(adm.initialMembers.some((m: any) => m.handle === "private-handle"));
  assert.ok(adm.initialCompetitions.some((c: any) => c.name === "Secret CTF"));
  assert.equal(adm.initialApplications.length, 1);
  assert.ok(adm.initialDomains.some((d: any) => d.slug === "secret-domain"));
});

test("account page reflects session state", async () => {
  const acct = await page("account/page");
  assert.match(await render(acct), /Not signed in/i);
  fake.ctx.cookies = { pg_session: signIn("ADMIN") };
  assert.match(await render(acct), /admin-uid@example\.com/);
});

test("no-JS safety: the hidden .reveal start state is only applied when scripting is enabled", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync("src/app/globals.css", "utf8");
  // A bare `.reveal { opacity: 0 }` would make content invisible without JavaScript.
  const bare = css.match(/(^|\n)\.reveal\s*\{[^}]*opacity:\s*0/);
  assert.equal(bare, null, "bare .reveal rule hides content without JS");
  assert.match(css, /@media \(scripting: enabled\)\s*\{\s*\.reveal:not\(\.is-in\)\s*\{[^}]*opacity:\s*0/);
});

test("every page except the home page declares its own metadata title and description", async () => {
  const { readdirSync, readFileSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const pages: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) { if (f !== "api") walk(p); }
      else if (f === "page.tsx") pages.push(p);
    }
  };
  walk("src/app");
  const missing = pages.filter((p) => p !== "src/app/page.tsx" && !/export const metadata|generateMetadata/.test(readFileSync(p, "utf8")));
  assert.deepEqual([...missing], [], "pages without metadata");
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.match(layout, /default:\s*"Professional Guessers/); // fallback title for pages that do not set one
});

test("no root loading.tsx: it makes Next stream a 200 'LOADING…' shell before data resolves, so failures would return HTTP 200 instead of 500/404", async () => {
  const { existsSync } = await import("node:fs");
  assert.equal(existsSync("src/app/loading.tsx"), false);
});

/**
 * Phase 4: automated accessibility checks (axe-core over jsdom) on the full document
 * (RootLayout + page). Colour contrast and layout rules need a real browser and are NOT covered.
 */
import { test, before, beforeEach, mock } from "node:test";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import axe from "axe-core";
import { setupEnv, resetFake, signIn, fake } from "../helpers/env";
import { addCompetition, addDomain, addMember, addTimeline, markSeeded } from "../helpers/data";

/* eslint-disable @typescript-eslint/no-explicit-any */
const PAGES: [string, string, Record<string, string>?][] = [
  ["/", "page"], ["/members", "members/page"], ["/competitions", "competitions/page"], ["/team", "team/page"],
  ["/performance", "performance/page"], ["/archive", "archive/page"], ["/engine", "engine/page"], ["/join", "join/page"],
  ["/login", "login/page"], ["/verify", "verify/page"], ["/account", "account/page"], ["/admin", "admin/page"],
  ["/members/PG-AAAA-BBBB-CC", "members/[code]/page", { code: "PG-AAAA-BBBB-CC" }],
  ["/competitions/public-ctf", "competitions/[slug]/page", { slug: "public-ctf" }],
];

before(async () => {
  await setupEnv();
  // Node cannot load CSS; the stylesheet is irrelevant to markup-level checks.
  mock.module("next/navigation", {
    namedExports: {
      usePathname: () => "/",
      useRouter: () => ({ push() {}, replace() {}, refresh() {}, back() {}, prefetch() {} }),
      useSearchParams: () => new URLSearchParams(),
      notFound: () => { throw new Error("NEXT_NOT_FOUND"); },
      redirect: () => { throw new Error("NEXT_REDIRECT"); },
    },
  });
  mock.module(pathToFileURL(path.resolve("src/app/globals.css")).href, { defaultExport: {} });
});
beforeEach(() => {
  resetFake(); markSeeded();
  addDomain(1, "web");
  addMember("PG-AAAA-BBBB-CC", { visible: true, handle: "alpha", realName: "Alpha One", coreTeam: true, position: "Captain", domainSlugs: ["web"] });
  addCompetition(1, { visible: true, name: "Public CTF", slug: "public-ctf" });
  addTimeline(1);
});

async function fullDocument(file: string, params: Record<string, string> = {}, admin = false) {
  fake.ctx.cookies = admin ? { pg_session: signIn("ADMIN") } : {};
  const layout: any = await import("../../src/app/layout");
  const mod: any = await import(`../../src/app/${file}`);
  const body = await mod.default({ params: Promise.resolve(params), searchParams: Promise.resolve({}) });
  const root = await layout.default({ children: body });
  return "<!DOCTYPE html>" + renderToStaticMarkup(root);
}

async function audit(html: string) {
  const dom = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true });
  const w: any = dom.window;
  w.eval(axe.source);
  const res = await w.axe.run(w.document, {
    rules: { "color-contrast": { enabled: false }, "document-title": { enabled: false } }, // <title> comes from Next metadata (checked in metadata test)
    resultTypes: ["violations"],
  });
  return res.violations as { id: string; impact: string; help: string; nodes: { html: string }[] }[];
}

for (const [url, file, params] of PAGES) {
  test(`a11y ${url}`, async () => {
    const v = await audit(await fullDocument(file, params, url === "/admin"));
    // v comes from the jsdom realm; copy into this realm so deepEqual compares like with like.
    const summary = [...v].map((x) => `${x.id} (${x.impact}) ×${x.nodes.length}: ${x.help} — e.g. ${x.nodes[0].html.slice(0, 120)}`);
    assert.equal(summary.length, 0, `axe violations:\n${summary.join("\n")}`);
  });
}

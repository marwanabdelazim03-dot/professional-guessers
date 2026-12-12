# PROJECT_PROGRESS

## Current phase
**ALL PLANNED PHASES COMPLETE + FINAL AUDIT DONE (see FINAL_AUDIT.md). Everything TESTED OFFLINE; real Firebase NOT VERIFIED.** Corrections to earlier text: Phase 0 said '11 real competitions' (actual: 6); the Phase 3 `loading.tsx` was removed in the audit (it caused HTTP 200 on data failures). (Phase 1 text below is kept unchanged as history; later sections supersede its 'Remaining issues'.)
Code, migration tooling, rules and indexes are done and tested offline. No Firebase credentials were available, so nothing has run against real Firestore / Auth / Storage. Per the master instructions this is **not** claimed as "fully operational" until the steps under *Required external configuration* are done and `npm run migrate:pg -- --apply` verifies clean.

## Phase 0 verification (done first)
Checkpoint files present, code untouched, no `.git` → baseline commit created, `npm install` + `tsc` clean before any change.

## Completed tasks
- Firebase Admin SDK init from env vars (`src/lib/firebase/admin.ts`), client SDK (`client.ts`, `client-config.ts`), Firestore helpers (`store.ts`: atomic numeric ids, bounded lists, timestamp revival).
- Whole data layer ported from Drizzle/PostgreSQL to Firestore: members (+links/achievements subcollections), domains, competitions (+results/challenges), timeline, site settings, applications, users/allowlist.
- Firebase Authentication with Google sign-in: client popup → server verifies ID token → HttpOnly session cookie (`createSessionCookie`, 14 d, revocation checked). Role from server allowlist (verified email only), mirrored to a custom claim. Migrated PostgreSQL accounts are adopted by verified email on first sign-in (roles/handles preserved).
- Removed: custom OAuth routes, DB sessions, Drizzle/`pg` runtime dependency, `src/db/schema.ts`, `src/db/index.ts`, `drizzle.config.json`.
- Firebase Storage: admin-only `POST /api/uploads` (png/jpeg/webp, 2 MB, magic-byte check) + `storage.rules`.
- `firestore.rules`, `firestore.indexes.json`, `firebase.json`, `.env.example`, `/setup/firebase` status page.
- Migration: `scripts/migrate-pg-to-firestore.ts` (dry-run default, `--apply`, `--skip-existing`, `--verify`), read-only on PostgreSQL, deterministic IDs (idempotent), record counts, log file in `migration-logs/`, field-by-field validation.
- Seed ported (`src/db/seed.ts` + `seed-data.ts`): create-if-missing, runs once (`meta/seed`); migration writes the same marker.

## Modified / added files (main)
New: `src/lib/{models,applications,users}.ts`, `src/lib/firebase/*`, `src/app/api/uploads/route.ts`, `scripts/**`, `tests/**`, `firestore.rules`, `storage.rules`, `firestore.indexes.json`, `firebase.json`, `.env.example`, `.gitignore`.
Rewritten: `src/lib/{members,domains,competitions,competition-write,site,auth}.ts`, `src/db/seed.ts`, all `src/app/api/*` routes that touched the DB, `/login`, `/admin`, `/setup/firebase`, `LoginPanel`, `AdminUsers` (user ids are now strings).
Removed: see above. `package.json`: +firebase, firebase-admin, server-only; dev: tsx, pg, dotenv.

## Database changes
PostgreSQL: **none** (never modified; kept as rollback source). Firestore: see CLAUDE_HANDOFF.md → Data model.

## Tests executed / results
- `tsc --noEmit`: clean. `next build`: succeeds (all routes compile).
- `eslint`: 5 errors, **all pre-existing** (react-hooks/set-state-in-effect in AdminUsers, LoginPanel, SiteHeader ×2, ui.tsx); none introduced.
- `npm test`: **21/21 pass** — 15 offline tests (mapping, orphans, counters, idempotency, skip-existing, adopted-account skip, corruption detection, Firestore-safety checks) + 5 against a **real PostgreSQL 16** loaded with the original schema (read-only enforcement, timestamp/jsonb round trip, apply twice, source untouched).
- CLI dry-run against that PostgreSQL: works; `--apply` without credentials fails cleanly.
- **Not tested:** anything touching real Firestore/Auth/Storage (no credentials; the Firestore emulator cannot be downloaded in this sandbox). Security rules, composite indexes, the Firestore data layer at runtime, Google sign-in and uploads are therefore unverified.

## Remaining issues
1. Live verification outstanding (above). Expect to fix small runtime/index issues on first run; a missing index error from Firestore includes a one-click creation link.
2. Phase 2 security items are **unchanged by design**: unauthenticated `?scope=all` leaks, public full-member payloads, passcode/dev-admin bypass, in-memory rate limiter, seeding on public requests (`ensureSeeded`, now one cheap cached read), no audit log, URL validation, CSRF.
3. Member text search is in-memory over ≤500 visible members (Firestore has no ILIKE).
4. Numeric sequential ids kept for UI/URL compatibility (counter docs); fine at this scale.
5. Existing logged-in sessions end at cutover (users sign in again). Passcode login still works.
6. The 14 hidden demo members from older seeds are no longer re-seeded; they migrate only if they exist in PostgreSQL.
7. Timestamps assume the legacy server stored UTC (script forces `TZ=UTC`).
8. No `git` remote; one local baseline commit + one Phase 1 commit.

## Required external configuration
1. Create Firebase project; add Web app. 2. Authentication → enable **Google**; add authorized domains. 3. Create Firestore (production mode) and Storage. 4. Service account key → server env. 5. Fill `.env` from `.env.example` (all `FIREBASE_*`, `NEXT_PUBLIC_FIREBASE_*`, `DATABASE_URL`, `PG_SESSION_SECRET`). 6. `npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage` (wait for indexes to build).

## Next phase
PHASE 2 — Security and Administrator System (**needs your approval**; do not start before Phase 1 is verified live).

## Exact next steps
1. Configure Firebase as above, then `npm run migrate:pg` (dry-run), review warnings/counts.
2. `npm run migrate:pg -- --apply`, then `npm run migrate:pg -- --verify` (must report VERIFIED).
3. `npm run dev`, sign in with Google using an allowlisted admin email, click through members, competitions, admin console, application form, an image upload.
4. Report problems (or approve) → then approve Phase 2.


---
# PHASE 2 — Security hardening (start commit: 847f173)
Note: a prior session left uncommitted Phase 2 work in the tree; it was reviewed, kept, completed and committed here (nothing discarded).

## Fixed
| Issue | Fix | Status |
|---|---|---|
| `?scope=all` on /api/competitions and /api/content | server-side `requireAdmin`; query tricks tested | TESTED OFFLINE |
| **Found in this review:** `GET /api/timeline` returned drafts/hidden entries to anyone | public gets published+visible, minimal fields; admin gets all | TESTED OFFLINE |
| **Found:** `GET /api/domains` returned unlisted domains + counts incl. hidden members; public pages (members filter, join form, member tags) showed unlisted domains | public view filters; admin editor keeps full tags (no assignment loss on save) | TESTED OFFLINE |
| Passcode / `PG_DEV_ADMIN` / hardcoded secret | removed entirely (`/api/auth` route deleted, no env override); admin = verified Firebase session + ADMIN role + verified email | TESTED OFFLINE |
| Rate limiting (in-memory, spoofable XFF) | Firestore-backed fixed window shared across instances + in-memory shed tier + per-instance fallback; trusted-proxy-hop IP; central `LIMITS` table (login, apply, verify, upload, admin) | TESTED OFFLINE |
| Public member data | `publicMember/publicCompetition` minimisation; unlisted members/competitions 404 for public (API and pages, `visibleOnly`) | TESTED OFFLINE |
| CSRF | Sec-Fetch-Site/Origin check on all mutating + login routes; SameSite=Lax; `__Host-` cookie in production | TESTED OFFLINE |
| XSS / URLs | `safeUrl` allow-list (http/https/relative) on write and read | TESTED OFFLINE |
| Uploads | admin-only, rate limited, magic-byte check, SVG/wrong type/oversize rejected | TESTED OFFLINE |
| Session | 7-day session cookie, revocation checked, invalid/expired/revoked rejected | TESTED OFFLINE |
| Seeding on public requests | disabled in production unless `PG_AUTO_SEED=1`; use `npm run seed` | TESTED OFFLINE |
| Audit log | every authorised admin call → `auditLogs` (uid, email, action, hashed IP) | TESTED OFFLINE |
| Security headers | nosniff, frame DENY, referrer, permissions-policy, COOP same-origin-allow-popups, HSTS (prod), `no-store` on /api | build-verified |

## Dependencies
`npm audit --omit=dev`: 12 advisories, all inside Firebase SDK trees (@grpc/grpc-js server-side features, uuid buffer variant). **Not reachable by this app** (client uses only firebase/app + firebase/auth; admin uses Firestore gRPC *client*). Upgrading (`firebase@13`, `firebase-admin@14`) clears them but pulls packages requiring **Node >= 24.12**; tried, tests passed, **reverted** because it was not testable against real Firebase and would force Node 24 in deployment. Revisit when deploying on Node 24.

## Tests
Mocked-Firebase suite (`tests/security.test.ts`, `tests/public-leaks.test.ts`, fake Firestore/Auth/Storage in `tests/helpers`): authz on every admin endpoint, scope bypass, dev bypass absence, CSRF, audit, sessions, sign-in role assignment, rate limit (429/Retry-After, forged XFF, shared state, fallback), data minimisation, URL filtering, upload validation, rules text checks. Plus 21 migration tests (15 offline + 5 against real PostgreSQL 16 + 1 gate). **Total 47/47.** tsc clean; lint 5 pre-existing errors only; `next build` OK.

## Still NOT VERIFIED (needs real project)
Real Firestore/Auth/Storage behaviour, rules and indexes, TTL policy on `rateLimits.expiresAt` (declared in firestore.indexes.json; if the CLI rejects it run `gcloud firestore fields ttls update expiresAt --collection-group=rateLimits --enable-ttl`), Google popup under the new COOP header.
## Remaining (Phase 2)
No script-src CSP (needs nonce middleware; would need live Google-sign-in testing). Real names/links of listed members remain public by design until Phase 3 privacy settings.


---
# PHASE 3 — Functional integrity (start commit: e855ffe)
## Added
- `tests/functional.test.ts` (12): real route handlers over a mocked Firestore — members (create/dup/update domains+links+achievements/profile/delete, odd codes), domains (dup, patch, cascade strip), competitions (results+challenges, numeric id AND slug lookup, cascade delete), timeline, site content, applications workflow + honeypot, counters continuing after migrated ids, session persistence/sign-out, uploads, verify.
- `tests/render/pages.test.ts` (17, `npm run test:render`): every page rendered with real components; asserts unlisted members/competitions/domains/drafts never appear in public HTML, 404 behaviour, admin page props carry no private data for anonymous/non-admin.
- `src/lib/api-client.ts` `safeFetch` (never throws; friendly 0/401/403/413/429/5xx messages) used by all admin/public client components — fixes buttons stuck "busy" on network/502 errors. `tests/api-client.test.ts` (5).
- `src/app/{not-found,error,loading}.tsx` branded boundaries (error details never shown).
## Results
tsc clean; lint 5 pre-existing only; `npm run test:all` = 63 + 17 pass (incl. real-PostgreSQL migration test); `next build` OK.
## Status
All of the above: TESTED OFFLINE (mocked Firebase; pages via react-dom/server, not a browser). Real Firestore/Auth/Storage: NOT VERIFIED.


---
# PHASE 4 — UI/UX and reliability (start commit: 0987818)
## Found and fixed
- **Content invisible without JavaScript** (`.reveal` started at opacity 0 until hydration + IntersectionObserver). Hidden start state now only under `@media (scripting: enabled)`; animation unchanged for normal visitors. (Test: `tests/render/pages.test.ts`.)
- **Accessibility (axe-core over jsdom, full RootLayout+page document, 14 routes):** unlabeled duplicate `<nav>` landmarks (admin sections / primary / page-section rail now labelled; ScrollRail is a `nav`), skipped heading levels h1→h3 on /members, /competitions, member profile, verify and the whole admin console (now h2; `headingLevel` prop on IdCard/CompetitionCard). Result: 0 violations on all 14 pages.
## Checked, no change needed
All tables sit in `overflow-x-auto` wrappers; fixed widths are `max-w-*`; `prefers-reduced-motion` and `:focus-visible` styles exist; viewport handled by Next defaults; no `dangerouslySetInnerHTML`; every page except home has its own metadata (tested).
## Status
- TESTED OFFLINE: axe rules (excluding colour-contrast and `document-title`, which need a real browser / Next metadata), landmarks, headings, no-JS visibility.
- NOT VERIFIED: actual rendering on desktop/tablet/mobile viewports, colour contrast, keyboard flow in a browser, visual regressions. No browser is available in this environment; the responsive review above is static (class/CSS inspection). Animations were left as designed (identity preserved; no redesign).
## Gate
tsc clean · lint 5 pre-existing react-hooks errors (unchanged from baseline) · `test:all` 63 + 33 pass (incl. real-PostgreSQL migration test) · `next build` OK.


---
# PHASE 5 — Performance and production readiness (start commit: e01b4a0)
## Measured (mocked Firestore, 1 read per returned doc; dataset 793 docs: 40 members, 15 competitions, 180 results, 300 challenges…)
Cold reads per page view **before → after**: `/` 1385→425 · `/competitions` 990→30 · `/team` 546→66 · `/performance` 1040→560 · `/members` 61 · `/members/:code` 562 · `/competitions/:slug` 33. Warm (cache hit): **0** on every page. Before this phase ≈35 home-page views would exhaust Firestore's free 50k reads/day.
## Changes
- `src/lib/cache.ts`: in-process TTL cache (default 300 s, `PG_CACHE_TTL_SECONDS`, off in tests) for public reads; admin/unlisted reads bypass; clone-on-read; in-flight sharing; generation check (no stale repopulation after a write); errors/not-found not cached; 500-entry cap; every write path invalidates (`writes()`). Other instances converge within one TTL.
- `listCompetitionViews({withChildren:false})` for list pages and `teamDashboard` (no per-result/challenge reads).
- **Data-loss bug fixed:** `allocateId` — a counter behind the data used to let `createCompetition/Timeline/Application` silently overwrite an existing document (`set`). Now ids are checked for collisions, the counter resyncs, and creates use `create()`. Regression test added.
- Removed unused deps (`jose`, `framer-motion`); `@types/qrcode` → devDependency; lazy/async image decoding for avatars/QR.
- `DEPLOYMENT.md` (env table, Firebase steps, TTL policy, migration order, smoke test, rollback). `tsconfig.tsbuildinfo` untracked.
- `/setup/firebase` is 404 for non-admins in production (done in Phase 2 review, now confirmed).
## Gate
tsc clean · lint 5 pre-existing · `test:all` 75 + 38 pass (incl. real-PostgreSQL migration test) · build OK · `npm audit --omit=dev` 12 advisories (SDK-internal, unreachable, documented; fix needs Node ≥ 24.12).
## Not verified
Real latency/billing, real Firestore index behaviour (fake enforces `firestore.indexes.json` but is not Firestore), real-traffic cache hit rates, bundle size analysis beyond a successful build.


---
# FINAL AUDIT (start commit: a5b7947) — see FINAL_AUDIT.md
Fixes made during the audit: seed port now tested end to end (6 competitions, idempotent, edits protected, migrated projects skipped; `_resetSeedMemo` test hook); member text search moved outside the cache key (no read/cache amplification via `?q=`); `loading.tsx` removed (HTTP statuses honest again; guard test); production smoke test of `next start` without Firebase. Final gate: tsc clean · lint 5 pre-existing · 81 + 39 tests pass · build OK.

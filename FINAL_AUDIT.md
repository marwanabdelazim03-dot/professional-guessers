# Final audit — Professional Guessers

Status vocabulary: **VERIFIED** (real target environment) · **TESTED OFFLINE** (local/mocked) · **NOT VERIFIED** (needs credentials/infrastructure) · **BLOCKED** (cannot proceed without an external dependency).

**Overall: nothing in this project is VERIFIED against a real Firebase project.** No credentials were available; the Firestore emulator cannot be downloaded in the development sandbox. Everything below marked TESTED OFFLINE ran against an in-memory fake that enforces the declared composite indexes but is not Firestore.

## 1. Phases and commits
| Phase | Commit | Result |
|---|---|---|
| 0 Audit | (read-only) | complete |
| baseline | `0002a4b` | git baseline of the original zip |
| 1 Firebase migration | `847f173` | TESTED OFFLINE |
| 2 Security hardening | `e855ffe` | TESTED OFFLINE |
| 3 Functional integrity | `0987818` | TESTED OFFLINE |
| 4 UI/UX & accessibility | `e01b4a0` | TESTED OFFLINE (no browser) |
| 5 Performance & production readiness | `a5b7947` | TESTED OFFLINE / modelled |
| Final audit fixes | this commit | TESTED OFFLINE |

## 2. Major files
Firebase layer `src/lib/firebase/*`; data access `src/lib/{members,domains,competitions,competition-write,site,applications,users}.ts`; auth/authz `src/lib/{auth,admin,security,rate-limit,visibility,public,url}.ts`; cache `src/lib/cache.ts`; client `src/lib/api-client.ts`; seed `src/db/seed*.ts`; migration `scripts/**`; rules/indexes `firestore.rules`, `storage.rules`, `firestore.indexes.json`; docs `DEPLOYMENT.md`, `PROJECT_PROGRESS.md`, `CLAUDE_HANDOFF.md`.

## 3. Vulnerabilities fixed (all TESTED OFFLINE)
Unauthenticated `?scope=all` on competitions/content · **unauthenticated timeline drafts** · **unlisted domains + hidden-member counts leaking** (API and public pages) · passcode/dev-admin bypass and hardcoded HMAC secret (removed) · in-memory/spoofable rate limiting (now Firestore-backed, per-IP/uid) · full-member payloads and unlisted member/competition reachability · CSRF on all mutating/login routes · `javascript:` URLs · upload validation (magic bytes, size, admin-only) · session lifetime/cookie (`__Host-`, 7 d, revocation) · seeding on public requests · missing audit log · security headers · admin console props leaking data to anonymous visitors (tested absent).
**Reliability/data bugs found during this work and fixed:** content invisible without JS (`.reveal`) · stuck buttons on network/502 errors · **silent overwrite of existing records when an ID counter lagged the data** (`allocateId`) · cache-flooding via unique search strings · `loading.tsx` turning data failures into HTTP 200 (removed; guard test added).

## 4. Functional features
TESTED OFFLINE: admin CRUD (members, domains, competitions with results/challenges, timeline, site content, applications workflow, users, uploads), numeric IDs/slug lookups, session persistence/sign-out, verify, join form honeypot, every public page renders (react-dom/server) with unlisted data absent, fresh-project seed and PostgreSQL→Firestore migration (including against a **real PostgreSQL 16** loaded with the original schema).
NOT VERIFIED: Google sign-in popup, real Storage uploads, real Firestore behaviour, anything in a browser.

## 5. Results at the final commit
| Check | Result |
|---|---|
| `tsc --noEmit` | clean |
| ESLint | 5 errors, **all pre-existing from the baseline** (`react-hooks/set-state-in-effect` in AdminUsers, LoginPanel, SiteHeader ×2, ui.tsx); 0 new |
| `npm run test:all` | 81 + 39 = **120 pass, 0 fail, 0 skipped** (incl. 5 real-PostgreSQL migration tests). Mocked-Firebase tests: security, functional, cache, seed, rendering, a11y (axe, 14 routes, 0 violations), read-budget |
| `next build` | succeeds; production server smoke test: security headers present, honest 404/500/503 statuses without Firebase, no stack traces in responses |
| `npm audit --omit=dev` | 12 advisories (4 high) inside Firebase SDK trees; unreachable from this app; fix needs `firebase@13` + `firebase-admin@14` which require **Node ≥ 24.12** (tried, tests passed, reverted) |

## 6. Real Firebase integration — NOT VERIFIED
Auth (Google), Firestore queries/transactions/indexes/TTL, rules, Storage uploads and COOP-vs-popup behaviour have never run against a real project. First deploy is the integration test (`DEPLOYMENT.md` §6).

## 7. Remaining known issues
1. No script-src CSP (needs nonce setup + live Google sign-in testing). 2. 5 pre-existing lint errors left untouched. 3. Real members' names/links are public by design until a privacy-settings feature exists. 4. Cache staleness across instances ≤ TTL (default 5 min). 5. Cold public pages still read up to ~560 docs (home ≈ 425; modelled); constant traffic on one instance ≈ 250k reads/day worst case at 5-min TTL (> 50k free tier; ≈ cents/day paid) — denormalising counts is the next lever. 6. Batched replace of >~300 sub-documents could exceed Firestore's 500-op batch limit (current caps keep it ≤ 400). 7. No visual/responsive/contrast verification (no browser). 8. Rate-limit client IP depends on correct `PG_TRUSTED_PROXY_HOPS`. 9. Feature roadmap items from the original plan (privacy settings, leaderboards, Markdown writeups, discussions, events) were **not** built; the later instructions scoped the work to security, integrity, UI reliability and production readiness.
**Corrections to my earlier reports:** the Phase 0 audit said the seed contained "11 real competitions"; the real number is **6** (nested channel names were miscounted). The Phase 3 loading boundary was a mistake and was removed in this audit.

## 8. Production deployment requirements
See `DEPLOYMENT.md`: Node 22, HTTPS, Firebase project (Auth Google, Firestore, Storage), service-account env vars, `PG_PUBLIC_ORIGIN`, `PG_TRUSTED_PROXY_HOPS`, deploy rules + indexes (wait for index build), TTL policy on `rateLimits.expiresAt`, migrate or seed, smoke test, rollback = previous deployment (PostgreSQL never modified).

## 9. Readiness assessment
**Ready for a staging deployment; NOT VERIFIED for production.** Code, tests and tooling are complete and internally consistent for the agreed scope, but the Firebase integration is unproven until the first real run. Do not cut over production traffic or retire PostgreSQL until `migrate:pg --verify` reports VERIFIED against the real project and the smoke test passes.

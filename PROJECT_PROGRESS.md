# PROJECT_PROGRESS

## Current phase
**PHASE 1 — Firebase Migration: IMPLEMENTED, NOT YET VERIFIED LIVE.**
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

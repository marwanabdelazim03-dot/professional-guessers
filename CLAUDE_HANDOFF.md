# CLAUDE_HANDOFF — Professional Guessers Platform

## Status
Phases: 0 done. 1 implemented (NOT VERIFIED live). 2 done (TESTED OFFLINE). User has now authorised autonomous continuation through all justified phases + a final audit (see PROJECT_PROGRESS.md). User is on Claude free tier: small focused changes, concise output.

## Architecture
Next.js 16 (App Router) + React 19 + Tailwind 4. Backend = Firebase: Auth (Google), Firestore, Storage, Admin SDK server-side only. All reads/writes go through Next.js routes/server components using the Admin SDK; Firestore/Storage rules are an extra layer (deny client writes).
- `src/lib/firebase/admin.ts` init (env), `store.ts` (collection names `C`, `nextId`, `revive`, `MAX_LIST=500`), `defaults.ts`, `client.ts`/`client-config.ts` (browser Google sign-in).
- `src/lib/models.ts` shared types. Data access: `members.ts` (+timeline), `domains.ts`, `competitions.ts`, `competition-write.ts`, `site.ts`, `applications.ts`, `users.ts`, `auth.ts`, `admin.ts` (unchanged legacy passcode logic + `requireAdmin`), `validation.ts`.
- `src/db/seed.ts` + `seed-data.ts`: first-run Firestore bootstrap (create-if-missing; marker `meta/seed`). `generateCode()` for member codes.
- Routes: `/api/{applications,auth,auth/session,competitions,content,domains,health,members,timeline,uploads,users,verify}`; auth/session: GET status, POST (ID token → cookie `pg_session`), DELETE.
- Migration: `scripts/migrate-pg-to-firestore.ts`, `scripts/lib/{mapping,runner,sink}.ts`; tests in `tests/` (`npm test`; set `TEST_DATABASE_URL` for the real-PostgreSQL test, `TZ=UTC`).

## Data model (Firestore)
IDs: numeric legacy ids kept as a field and as doc id (string) where noted; new ids from `counters/{name}` transactions.
- `members/{CODE}` (fields incl. numeric `id`, `domainSlugs[]`, `visible`, `coreTeam`) → subcollections `links/{id}`, `achievements/{id}` (each has `memberId`).
- `domains/{id}` (`slug` unique-by-transaction). `competitions/{id}` → `results/{id}`, `challenges/{id}` (each has `competitionId`).
- `timeline/{id}`, `applications/{id}`, `siteSettings/{key}` {key,value,updatedAt}, `adminAllowlist/{email}`, `users/{firebaseUid}` (migrated accounts: `legacy-{pgId}` until adopted by verified email), `counters/{name}` {next}, `meta/{seed,migration}`.
- PostgreSQL tables `sessions`, `oauth_states`, `member_domains` are not migrated (replaced by Firebase Auth / `domainSlugs`).
- Indexes: see `firestore.indexes.json` (members visible+status+flagsCaptured; status+flagsCaptured; timeline; competitions; applications; collection-group `results.sortOrder`, `challenges.sortOrder`).
- Rules: public read only of visible domains/timeline/competitions(+subs)/siteSettings; users read own doc; admin-claim read-all; **no client writes**. `members` and `applications` are not client-readable.

## Auth
Client: Firebase popup → ID token → `POST /api/auth/session` → `createSessionCookie` (14 d). Server: `currentUser()` verifies cookie with revocation check, loads `users/{uid}`. Admin = role ADMIN in user doc (from `adminAllowlist` for verified emails; custom claim `role` mirrored). Legacy passcode (`PG_ADMIN_PASSCODE`) and `PG_DEV_ADMIN` bypass still exist (Phase 2 removes/hardens). Admin emails seeded: marwanahmed2006.0@gmail.com, marwanabdelazim03@gmail.com.

## Firebase configuration state
None configured (no credentials supplied). Env vars: see `.env.example`. Never commit `.env`; service-account key is server-only.

## Key decisions
Numeric ids kept (UI/URL compatibility, preserve legacy ids). Domain membership = `domainSlugs` array. Competitions/members use subcollections + collection-group queries (no N+1). Text search in memory (bounded). Migration is read-only on PostgreSQL, deterministic-ID, repeatable; `--skip-existing` protects post-cutover edits; PostgreSQL stays as rollback until user approves.

## Known issues
See PROJECT_PROGRESS.md → Remaining issues (esp. unverified live; Phase 2 security list: `?scope=all` leaks on /api/competitions and /api/content, full-member payload on /api/members/[code] and /api/verify, passcode cookie = deterministic HMAC with hardcoded fallback secret, dev-admin bypass, in-memory rate limiter, `ensureSeeded` on requests, unvalidated member URLs (`javascript:`), no audit log, CSRF, public `/setup/firebase`). 5 pre-existing lint errors (react-hooks/set-state-in-effect).

## Pending
Live Firebase verification + data cutover (user), then Phases 2–9 as in the master instructions.


## Phase 2 additions
- Auth boundary: `src/lib/admin.ts` (`isAdmin`, `requireAdmin(action)` = CSRF → 401 → 403 → rate limit → audit log). No passcodes/dev bypasses exist; `.env.example` has no admin secrets.
- `src/lib/{security,rate-limit,visibility,public,url}.ts`; rate limits in `LIMITS`; Firestore collections `rateLimits` (TTL on `expiresAt`), `auditLogs`. Env: `PG_PUBLIC_ORIGIN`, `PG_TRUSTED_PROXY_HOPS`, `PG_BEHIND_CLOUDFLARE`, `PG_AUTO_SEED`.
- Public vs admin data: public APIs/pages use `publicMember/publicCompetition`, `visibleOnly`, `listDomains({publicOnly})`, `getTimeline()`; admin gets full records via `isAdmin()`.
- Tests: `npm test` (`--conditions=react-server`, mocked Firebase in `tests/helpers`; mocked ≠ real integration).
- Node: keep Node 22; SDK major upgrades require Node >= 24.12 (see dependency note).

## Phase 3 additions
Tests: `npm test` (mocked, react-server condition) and `npm run test:render` (page SSR, no react-server condition; `server-only` is mocked in `tests/helpers/env.ts`); `npm run test:all` runs both (set `TEST_DATABASE_URL` + `TZ=UTC` for the real-PostgreSQL migration test). Client components import `safeFetch as fetch` from `@/lib/api-client`.

## Phase 4 additions
`tests/render/a11y.test.ts` (axe over jsdom, needs `axe-core`, `jsdom` dev deps; mocks `next/navigation` and `globals.css`). Heading levels: cards take `headingLevel={2}` when directly under the page h1. `.reveal` hidden state lives under `@media (scripting: enabled)` — do not reintroduce a bare `.reveal { opacity: 0 }`.

## Phase 5 additions
Public reads go through `reader()`/writes through `writes()` from `src/lib/cache.ts` (wrapped at the bottom of members/domains/competitions/competition-write/site). New write functions MUST be wrapped with `writes()` or call `invalidateCache()`, and new public read functions that take admin/unlisted variants must pass a `cache:` predicate. Ids: use `allocateId(counter, collectionRef)` + `.create()`, never `nextId` + `.set()`. Deployment: see DEPLOYMENT.md.

## Final audit notes
Search text (`q`) is applied after the cached roster read (`matchesQuery` in members.ts) — keep arbitrary user input out of cache keys. Do not add `app/loading.tsx` (statuses). Seed tests use `_resetSeedMemo()`. Open items live in FINAL_AUDIT.md §7; the first real Firebase deployment is the next milestone.

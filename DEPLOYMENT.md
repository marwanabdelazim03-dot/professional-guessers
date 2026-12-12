# Deployment guide — Professional Guessers

Status of everything below: **NOT VERIFIED against a real Firebase project** (none was available during development). Follow the steps in order and treat the first deploy as the integration test.

## 1. Runtime
- **Node 22** (not 24: newer Firebase SDK majors that fix the remaining `npm audit` advisories require Node ≥ 24.12; see PROJECT_PROGRESS.md).
- `npm ci && npm run build && npm start`. All routes are server-rendered; there is no static export.
- Must run behind HTTPS (the session cookie is `__Host-` prefixed and `Secure` in production).

## 2. Firebase project
1. Create a project; add a **Web app** (copy the `NEXT_PUBLIC_FIREBASE_*` values).
2. Authentication → Sign-in method → enable **Google**. Authorized domains: add your production domain.
3. Create **Firestore** (production mode) and **Storage**.
4. Project settings → Service accounts → generate a key. Put the three values in server-side env only.
5. Deploy rules and indexes: `npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage`. Wait until the composite indexes finish building (Firestore console → Indexes). A query that fails with `FAILED_PRECONDITION` includes a link that creates the missing index.
6. **TTL policy** for rate-limit windows: declared in `firestore.indexes.json` (`rateLimits.expiresAt`). If the CLI rejects it, run: `gcloud firestore fields ttls update expiresAt --collection-group=rateLimits --enable-ttl`. Without it rate-limit documents are never deleted (functionally harmless, but storage grows).

## 3. Environment variables
| Variable | Required | Notes |
|---|---|---|
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | yes | server only; private key keeps literal `\n` |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_APP_ID`, `_STORAGE_BUCKET` | yes | public by design |
| `FIREBASE_STORAGE_BUCKET` | optional | defaults to the public bucket value |
| `PG_PUBLIC_ORIGIN` | yes | e.g. `https://example.com` — used by the CSRF origin check |
| `PG_TRUSTED_PROXY_HOPS` | yes | number of reverse proxies in front of the app (Vercel / Cloud Run / Firebase Hosting = 1). Wrong value ⇒ wrong client IP ⇒ rate limiting keyed on the wrong address. `0` = trust no forwarded headers (all clients share one bucket) |
| `PG_BEHIND_CLOUDFLARE` | optional | `1` only if traffic really goes through Cloudflare |
| `PG_CACHE_TTL_SECONDS` | optional | public read cache, default `300`; `0` disables |
| `PG_AUTO_SEED` | optional | production never seeds on requests; use `npm run seed` once on an empty project |
| `DATABASE_URL` | migration only | read-only PostgreSQL source for `npm run migrate:pg`; not used by the app |
There are no admin passcodes or development bypasses. Administrators are Firebase users with the ADMIN role (bootstrap allowlist in `adminAllowlist`, seeded by `npm run seed` / migration).

## 4. First data load (pick one)
- **From the old PostgreSQL database:** `npm run migrate:pg` (dry run) → review counts/warnings → `npm run migrate:pg -- --apply` → `npm run migrate:pg -- --verify` (must print VERIFIED). Run with `TZ=UTC`. PostgreSQL is never modified; keep it as the rollback source until you approve the cutover. Old sessions are not migrated (users sign in again); old accounts are adopted by verified Google email on first sign-in.
- **Fresh project:** `npm run seed`.

## 5. Operational notes
- **Cache staleness:** the instance that handles an admin edit shows it immediately; other instances converge within `PG_CACHE_TTL_SECONDS` (default 5 min). Lower the TTL if you need faster propagation, at the cost of more reads.
- **Firestore cost (modelled, not measured):** cold public page loads cost ≈30–560 reads with the current data shape (see `npm run test:render` output); warm cache = 0. Free tier is 50k reads/day. Worst case under constant traffic is roughly one full cold cycle (~900 reads) per TTL per instance.
- **Rate limits** live in Firestore (`rateLimits`), keyed by proxy-observed IP (public forms, sign-in) or admin uid. If Firestore is unreachable the limiter falls back to a per-instance counter and logs an error.
- **Audit log:** admin actions are written to `auditLogs` (uid, email, action, hashed IP). Not exposed in the UI yet.
- **Security headers** are set in `next.config.ts`. There is **no script-src CSP** yet (needs a nonce setup and testing against real Google sign-in).
- Never commit `.env*` or service-account JSON (both are git-ignored).

## 6. Post-deploy smoke test (manual)
1. `/api/health` → `{ok:true}`. 2. Sign in with an allowlisted Google account; `/account` shows ADMIN. 3. Open `/admin`; create/edit/delete a member, domain, competition, timeline entry; upload an avatar. 4. Submit `/join` form; see it in Admin → Applications. 5. Confirm unlisted records are invisible when signed out (private window): `/api/members`, `/api/competitions?scope=all` (must be 401/403), `/api/timeline`. 6. Check Firestore → `rateLimits` and `auditLogs` receive documents. 7. Try the pages on a phone.

## 7. Rollback
Point traffic back to the previous deployment; PostgreSQL data was never modified by this project.

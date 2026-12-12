/**
 * Test environment: replaces the Firebase Admin module and next/headers with
 * in-memory fakes (MOCKED tests — they prove application logic and
 * authorisation, NOT behaviour of the real Firebase services).
 * Run with: tsx --conditions=react-server --experimental-test-module-mocks --test
 */
import { mock } from "node:test";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FakeAuth, FakeBucket, FakeFirestore } from "./fake-firestore";

export type Ctx = { headers: Headers; cookies: Record<string, string> };

export const fake = {
  db: new FakeFirestore(),
  auth: new FakeAuth(),
  bucket: new FakeBucket(),
  ctx: { headers: new Headers(), cookies: {} } as Ctx,
};

let ready = false;
export async function setupEnv() {
  if (ready) return fake;
  ready = true;
  (process.env as Record<string, string | undefined>).NODE_ENV = "test";
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY = "k";
  process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = "x.firebaseapp.com";
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "x";
  process.env.NEXT_PUBLIC_FIREBASE_APP_ID = "a";
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET = "x.firebasestorage.app";
  process.env.PG_TRUSTED_PROXY_HOPS = "1";

  const adminUrl = pathToFileURL(path.resolve("src/lib/firebase/admin.ts")).href;
  mock.module(adminUrl, {
    namedExports: {
      firestore: () => fake.db,
      adminAuth: () => fake.auth,
      adminBucket: () => fake.bucket,
      adminApp: () => ({}),
      storageBucketName: () => "x.firebasestorage.app",
      normalizePrivateKey: (k: string) => k,
      firebaseAdminStatus: () => ({
        projectIdPresent: true, clientEmailPresent: true, privateKeyPresent: true,
        storageBucketPresent: true, emulator: false, configured: true,
      }),
    },
  });
  // Allow importing server-only modules in the render (non-react-server) test run.
  mock.module("server-only", { namedExports: {} });
  mock.module("next/headers", {
    namedExports: {
      headers: async () => fake.ctx.headers,
      cookies: async () => ({
        get: (n: string) => (fake.ctx.cookies[n] ? { name: n, value: fake.ctx.cookies[n] } : undefined),
      }),
    },
  });
  return fake;
}

/** Reset all state between tests. */
export function resetFake() {
  fake.db.docs.clear();
  fake.db.queryLog.length = 0;
  fake.db.stats.docReads = 0;
  fake.db.stats.queries = 0;
  fake.auth.idTokens.clear();
  fake.auth.sessions.clear();
  fake.auth.revokedAfter.clear();
  fake.auth.claims.clear();
  fake.auth.deleted.length = 0;
  fake.bucket.files.clear();
  fake.ctx.headers = new Headers();
  fake.ctx.cookies = {};
}

/** Create a user doc + live session cookie. Returns the cookie value. */
export function signIn(role: "ADMIN" | "USER", opts: { uid?: string; emailVerified?: boolean } = {}) {
  const uid = opts.uid ?? `${role.toLowerCase()}-uid`;
  fake.db.seed(`users/${uid}`, {
    id: uid, email: `${uid}@example.com`, emailVerified: opts.emailVerified ?? true,
    displayName: uid, avatarUrl: null, googleSub: null, role, handle: null,
    createdAt: new Date(), lastLoginAt: new Date(),
  });
  const id = `session-test-${uid}-${Math.random().toString(36).slice(2, 7)}`;
  fake.auth.sessions.set(id, { uid, email: `${uid}@example.com`, exp: Date.now() + 864e5, issued: Date.now() });
  return id;
}

type CallOpts = {
  method?: string;
  body?: unknown;
  cookie?: string;
  headers?: Record<string, string>;
  params?: Record<string, string>;
  form?: FormData;
};

/** Invoke a Next route handler as the framework would. */
export async function call(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (req: Request, ctx: any) => Promise<Response> | Response,
  url: string,
  opts: CallOpts = {},
) {
  const sessionName = "pg_session"; // NODE_ENV=test
  fake.ctx.cookies = opts.cookie ? { [sessionName]: opts.cookie } : {};
  const h = new Headers({ "x-forwarded-for": "203.0.113.9", ...(opts.headers ?? {}) });
  fake.ctx.headers = h;
  const init: RequestInit = { method: opts.method ?? "GET", headers: h };
  const bodyless = init.method === "GET" || init.method === "HEAD";
  if (bodyless) {
    /* GET/HEAD cannot carry a body */
  } else if (opts.form) init.body = opts.form;
  else if (opts.body !== undefined) {
    init.body = JSON.stringify(opts.body);
    h.set("content-type", "application/json");
  }
  const res = await handler(new Request(`http://localhost${url}`, init), { params: Promise.resolve(opts.params ?? {}) });
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not json */
  }
  return { status: res.status, json, headers: res.headers, text };
}

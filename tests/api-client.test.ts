/** Phase 3: client fetch wrapper never throws and always yields a usable message. */
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { safeFetch } from "../src/lib/api-client";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});
const stub = (r: Response | Error) => {
  globalThis.fetch = (async () => {
    if (r instanceof Error) throw r;
    return r;
  }) as typeof fetch;
};

test("network failure → ok:false with a connection message (no throw)", async () => {
  stub(new TypeError("fetch failed"));
  const r = await safeFetch("/api/x");
  assert.equal(r.ok, false);
  assert.equal(r.status, 0);
  assert.match((await r.json()).message, /network/i);
});

test("non-JSON 502 page → friendly server message, json() does not throw", async () => {
  stub(new Response("<html>Bad gateway</html>", { status: 502 }));
  const r = await safeFetch("/api/x");
  assert.equal(r.ok, false);
  assert.match((await r.json()).message, /server/i);
});

test("429 surfaces Retry-After", async () => {
  stub(new Response("", { status: 429, headers: { "Retry-After": "42" } }));
  assert.match((await (await safeFetch("/api/x")).json()).message, /42s/);
});

test("401/403 produce session/permission messages", async () => {
  stub(new Response("", { status: 401 }));
  assert.match((await (await safeFetch("/a")).json()).message, /sign in/i);
  stub(new Response("", { status: 403 }));
  assert.match((await (await safeFetch("/a")).json()).message, /isn't allowed/i);
});

test("server-provided JSON message and success bodies pass through unchanged; json() is repeatable", async () => {
  stub(new Response(JSON.stringify({ ok: false, message: "That handle is already on the roster." }), { status: 409 }));
  const e = await safeFetch("/a");
  assert.equal((await e.json()).message, "That handle is already on the roster.");
  assert.equal((await e.json()).message, "That handle is already on the roster.");
  stub(new Response(JSON.stringify({ ok: true, member: { code: "X" } }), { status: 200 }));
  const s = await safeFetch("/a");
  assert.equal(s.ok, true);
  assert.deepEqual((await s.json()).member, { code: "X" });
});

import "server-only";

/**
 * Small in-process read cache for PUBLIC data (Firestore bills per document read, and every
 * public page otherwise re-reads the whole roster/competition history on each request).
 *
 *  - TTL: `PG_CACHE_TTL_SECONDS` (default 300; 0 disables; disabled by default under NODE_ENV=test).
 *  - Every write path calls `invalidateCache()` (via `writes()`), so the instance that handled
 *    an admin change serves fresh data immediately. OTHER instances (serverless/multi-instance)
 *    converge within one TTL — that is the documented staleness bound.
 *  - Admin/unlisted reads are never cached (callers opt in with `cache()` predicates).
 *  - Values are cloned on every hit so callers cannot mutate the shared copy.
 *  - Concurrent misses share one in-flight read; reads that started before an invalidation never
 *    repopulate the cache (generation check). Errors are never cached. Entry count is capped.
 */
const MAX_ENTRIES = 500;

type Entry = { value: unknown; expires: number };
const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();
let generation = 0;

export function cacheTtlMs(): number {
  const raw = process.env.PG_CACHE_TTL_SECONDS;
  if (raw !== undefined && raw !== "") {
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n * 1000 : 0;
  }
  return process.env.NODE_ENV === "test" ? 0 : 300_000;
}

export function invalidateCache(): void {
  generation += 1;
  store.clear();
  inflight.clear();
}

export function cacheStats() {
  return { entries: store.size, inflight: inflight.size, generation };
}

const clone = <T>(v: T): T => (v === undefined || v === null ? v : structuredClone(v));

type ReaderOpts<A extends unknown[], R> = {
  /** Return false to bypass the cache for these arguments (admin/unlisted reads). */
  cache?: (...args: A) => boolean;
  /** Return false to avoid caching a particular result (e.g. "not found"). */
  cacheResult?: (result: R) => boolean;
};

/** Wrap a read function with the TTL cache. */
export function reader<A extends unknown[], R>(
  name: string,
  fn: (...args: A) => Promise<R>,
  opts: ReaderOpts<NoInfer<A>, NoInfer<R>> = {},
): (...args: A) => Promise<R> {
  return async (...args: A) => {
    const ttl = cacheTtlMs();
    if (ttl === 0 || (opts.cache && !opts.cache(...args))) return fn(...args);
    const key = `${name}:${JSON.stringify(args)}`;
    const now = Date.now();
    const hit = store.get(key);
    if (hit && hit.expires > now) return clone(hit.value as R);
    const pending = inflight.get(key);
    if (pending) return clone((await pending) as R);

    const startedIn = generation;
    const p = fn(...args)
      .then((result) => {
        if (generation === startedIn && (!opts.cacheResult || opts.cacheResult(result))) {
          if (store.size >= MAX_ENTRIES) store.delete(store.keys().next().value as string);
          store.set(key, { value: clone(result), expires: Date.now() + ttl });
        }
        return result;
      })
      .finally(() => {
        if (inflight.get(key) === p) inflight.delete(key);
      });
    inflight.set(key, p);
    return clone(await p);
  };
}

/** Wrap a write function: the cache is dropped as soon as the write settles (success or failure). */
export function writes<A extends unknown[], R>(fn: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } finally {
      invalidateCache();
    }
  };
}

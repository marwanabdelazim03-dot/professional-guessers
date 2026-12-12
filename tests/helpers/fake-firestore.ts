/**
 * In-memory stand-in for the subset of the Firestore Admin API the app uses.
 * It is a TEST DOUBLE, not Firestore: it models query semantics (missing
 * order-by fields exclude documents, create/update error codes, transactions)
 * and ENFORCES composite-index requirements using the real
 * firestore.indexes.json, so a query that would fail in production fails here.
 */
import { readFileSync } from "node:fs";
import { Timestamp } from "firebase-admin/firestore";

type Data = Record<string, unknown>;
type Filter = { field: string; op: "==" | "array-contains"; value: unknown };
type Order = { field: string; dir: "asc" | "desc" };

const INDEXES = JSON.parse(readFileSync("firestore.indexes.json", "utf8")) as {
  indexes: { collectionGroup: string; fields: { fieldPath: string; order: string }[] }[];
  fieldOverrides: { collectionGroup: string; fieldPath: string; indexes: { order: string; queryScope: string }[] }[];
};

class FirestoreError extends Error {
  constructor(public code: number, message: string) {
    super(message);
  }
}

/* ---- value helpers ---- */
function toStored(v: unknown): unknown {
  if (v instanceof Date) return Timestamp.fromDate(v);
  if (v instanceof Timestamp) return v;
  if (Array.isArray(v)) return v.map(toStored);
  if (v && typeof v === "object") {
    const o: Data = {};
    for (const [k, val] of Object.entries(v)) if (val !== undefined) o[k] = toStored(val);
    return o;
  }
  return v;
}
const clone = <T>(v: T): T => toStored(v) as T; // fresh copy, Dates→Timestamp

function applyUpdate(cur: Data, patch: Data): Data {
  const out = { ...cur };
  for (const [k, v] of Object.entries(patch)) {
    const name = (v as { constructor?: { name?: string } } | null)?.constructor?.name;
    if (name === "ArrayRemoveTransform") {
      const rm = (v as unknown as { elements: unknown[] }).elements;
      out[k] = ((out[k] as unknown[]) ?? []).filter((x) => !rm.includes(x));
    } else if (name === "ArrayUnionTransform") {
      const add = (v as unknown as { elements: unknown[] }).elements;
      out[k] = [...new Set([...((out[k] as unknown[]) ?? []), ...add])];
    } else if (name === "NumericIncrementTransform") {
      out[k] = ((out[k] as number) ?? 0) + (v as unknown as { operand: number }).operand;
    } else if (v !== undefined) out[k] = toStored(v);
  }
  return out;
}

const cmp = (a: unknown, b: unknown) => {
  const x = a instanceof Timestamp ? a.toMillis() : a;
  const y = b instanceof Timestamp ? b.toMillis() : b;
  return (x as number) < (y as number) ? -1 : (x as number) > (y as number) ? 1 : 0;
};

/* ---- store ---- */
export class FakeFirestore {
  docs = new Map<string, Data>();
  /** Every query is recorded so tests can assert read volume / shape. */
  /** Billing-relevant counters: one read per document returned (min 1 per query). */
  stats = { docReads: 0, queries: 0 };
  queryLog: { path: string; group: boolean; filters: Filter[]; orders: Order[]; limit?: number }[] = [];

  settings() {}
  collection(path: string) {
    return new FakeCollection(this, path, false);
  }
  collectionGroup(name: string) {
    return new FakeQuery(this, name, true, [], [], undefined, undefined, undefined);
  }
  doc(path: string) {
    const i = path.lastIndexOf("/");
    return new FakeDocRef(this, path.slice(0, i), path.slice(i + 1));
  }
  batch() {
    const ops: (() => void)[] = [];
    const b = {
      set: (ref: FakeDocRef, d: Data) => (ops.push(() => ref._set(d)), b),
      update: (ref: FakeDocRef, d: Data) => (ops.push(() => ref._update(d)), b),
      delete: (ref: FakeDocRef) => (ops.push(() => ref._delete()), b),
      commit: async () => ops.forEach((o) => o()),
    };
    return b;
  }
  async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
    const writes: (() => void)[] = [];
    const tx = {
      get: (x: FakeDocRef | FakeQuery) => x.get(),
      set: (ref: FakeDocRef, d: Data) => (writes.push(() => ref._set(d)), tx),
      create: (ref: FakeDocRef, d: Data) => (writes.push(() => ref._create(d)), tx),
      update: (ref: FakeDocRef, d: Data) => (writes.push(() => ref._update(d)), tx),
      delete: (ref: FakeDocRef) => (writes.push(() => ref._delete()), tx),
    };
    const result = await fn(tx);
    writes.forEach((w) => w()); // all-or-nothing: errors above abort before any write
    return result;
  }
  /** Test convenience. */
  seed(path: string, data: Data) {
    this.docs.set(path, clone(data));
  }
  has(path: string) {
    return this.docs.has(path);
  }
  get(path: string) {
    return this.docs.get(path);
  }
  list(prefix: string) {
    return [...this.docs.keys()].filter((k) => k.startsWith(prefix));
  }
}

class FakeSnap {
  constructor(public ref: FakeDocRef, private _data: Data | undefined) {}
  get exists() {
    return this._data !== undefined;
  }
  get id() {
    return this.ref.id;
  }
  data() {
    return this._data === undefined ? undefined : clone(this._data);
  }
}

class FakeDocRef {
  constructor(public db: FakeFirestore, public parent: string, public id: string) {}
  get path() {
    return `${this.parent}/${this.id}`;
  }
  async get() {
    this.db.stats.docReads += 1;
    this.db.stats.queries += 1;
    return new FakeSnap(this, this.db.docs.get(this.path));
  }
  async set(d: Data, opts?: { merge?: boolean }) {
    if (opts?.merge) this._update(d, true);
    else this._set(d);
  }
  async create(d: Data) {
    this._create(d);
  }
  async update(d: Data) {
    this._update(d);
  }
  async delete() {
    this._delete();
  }
  collection(name: string) {
    return new FakeCollection(this.db, `${this.path}/${name}`, false);
  }
  _set(d: Data) {
    this.db.docs.set(this.path, applyUpdate({}, d));
  }
  _create(d: Data) {
    if (this.db.docs.has(this.path)) throw new FirestoreError(6, `ALREADY_EXISTS: ${this.path}`);
    this._set(d);
  }
  _update(d: Data, upsert = false) {
    const cur = this.db.docs.get(this.path);
    if (!cur && !upsert) throw new FirestoreError(5, `NOT_FOUND: ${this.path}`);
    this.db.docs.set(this.path, applyUpdate(cur ?? {}, d));
  }
  _delete() {
    this.db.docs.delete(this.path);
  }
}

class FakeQuery {
  constructor(
    protected db: FakeFirestore,
    protected path: string, // collection path, or collection-group name
    protected group: boolean,
    protected filters: Filter[],
    protected orders: Order[],
    protected _limit: number | undefined,
    protected _select: string[] | undefined,
    protected _after: unknown[] | undefined,
  ) {}
  private next(over: Partial<{ filters: Filter[]; orders: Order[]; limit: number; select: string[]; after: unknown[] }>) {
    return new FakeQuery(
      this.db, this.path, this.group,
      over.filters ?? this.filters, over.orders ?? this.orders,
      over.limit ?? this._limit, over.select ?? this._select, over.after ?? this._after,
    );
  }
  where(field: string, op: "==" | "array-contains", value: unknown) {
    return this.next({ filters: [...this.filters, { field, op, value }] });
  }
  orderBy(field: string, dir: "asc" | "desc" = "asc") {
    return this.next({ orders: [...this.orders, { field, dir }] });
  }
  limit(n: number) {
    return this.next({ limit: n });
  }
  select(...fields: string[]) {
    return this.next({ select: fields });
  }
  startAfter(...values: unknown[]) {
    return this.next({ after: values });
  }
  count() {
    return { get: async () => ({ data: () => ({ count: this.run().length }) }) };
  }

  /** Reproduces Firestore's "query requires an index" failures. */
  private checkIndex() {
    const eq = this.filters.map((f) => f.field);
    const hasArray = this.filters.some((f) => f.op === "array-contains");
    const orders = this.orders.filter((o) => !eq.includes(o.field));
    const collectionGroup = this.group ? this.path : this.path.split("/").slice(-1)[0];
    const needsComposite = orders.length >= 2 || (orders.length === 1 && eq.length > 0) || (hasArray && orders.length > 0);
    if (this.group && orders.length >= 1) {
      const o = INDEXES.fieldOverrides.find((x) => x.collectionGroup === collectionGroup && x.fieldPath === orders[0].field);
      if (!o?.indexes.some((i) => i.queryScope === "COLLECTION_GROUP")) {
        throw new FirestoreError(9, `FAILED_PRECONDITION: collection-group index required for ${collectionGroup}.${orders[0].field}`);
      }
      if (orders.length === 1 && eq.length === 0) return;
    }
    if (!needsComposite) return;
    const ok = INDEXES.indexes.some((idx) => {
      if (idx.collectionGroup !== collectionGroup) return false;
      const f = idx.fields;
      const k = f.length - orders.length;
      if (k < 0) return false;
      const eqPart = f.slice(0, k).map((x) => x.fieldPath).sort().join(",");
      const eqWant = [...new Set(eq)].filter((e) => !orders.some((o) => o.field === e)).sort().join(",");
      if (eqPart !== eqWant) return false;
      return orders.every((o, i) => f[k + i].fieldPath === o.field && f[k + i].order === (o.dir === "asc" ? "ASCENDING" : "DESCENDING"));
    });
    if (!ok) {
      throw new FirestoreError(
        9,
        `FAILED_PRECONDITION: The query requires an index: ${collectionGroup} where [${eq}] order by [${orders.map((o) => `${o.field} ${o.dir}`)}]`,
      );
    }
  }

  private run(): { path: string; data: Data }[] {
    this.checkIndex();
    const depth = this.path.split("/").length;
    let rows = [...this.db.docs.entries()]
      .filter(([p]) => {
        const seg = p.split("/");
        if (this.group) return seg.length >= 2 && seg[seg.length - 2] === this.path;
        return p.startsWith(this.path + "/") && seg.length === depth + 1;
      })
      .map(([path, data]) => ({ path, data }));
    for (const f of this.filters) {
      rows = rows.filter(({ data }) => {
        const v = data[f.field];
        return f.op === "==" ? cmp(v, f.value) === 0 && v !== undefined : Array.isArray(v) && v.includes(f.value);
      });
    }
    // Documents missing an order-by field are excluded, as in Firestore.
    for (const o of this.orders) rows = rows.filter(({ data }) => data[o.field] !== undefined);
    if (this.orders.length) {
      rows.sort((a, b) => {
        for (const o of this.orders) {
          const c = cmp(a.data[o.field], b.data[o.field]);
          if (c) return o.dir === "asc" ? c : -c;
        }
        return a.path < b.path ? -1 : 1;
      });
    } else rows.sort((a, b) => (a.path < b.path ? -1 : 1));
    if (this._after) {
      const after = this._after;
      rows = rows.filter(({ data }) => {
        for (let i = 0; i < this.orders.length; i++) {
          const c = cmp(data[this.orders[i].field], after[i]);
          if (c) return this.orders[i].dir === "asc" ? c > 0 : c < 0;
        }
        return false;
      });
    }
    if (this._limit !== undefined) rows = rows.slice(0, this._limit);
    this.db.queryLog.push({ path: this.path, group: this.group, filters: this.filters, orders: this.orders, limit: this._limit });
    return rows;
  }

  async get() {
    const rows = this.run().map(({ path, data }) => {
      const i = path.lastIndexOf("/");
      const ref = new FakeDocRef(this.db, path.slice(0, i), path.slice(i + 1));
      const shown = this._select ? Object.fromEntries(this._select.filter((f) => f in data).map((f) => [f, data[f]])) : data;
      return new FakeSnap(ref, shown);
    });
    this.db.stats.queries += 1;
    this.db.stats.docReads += Math.max(1, rows.length);
    return { docs: rows, empty: rows.length === 0, size: rows.length };
  }
}

class FakeCollection extends FakeQuery {
  constructor(db: FakeFirestore, path: string, group: boolean) {
    super(db, path, group, [], [], undefined, undefined, undefined);
  }
  doc(id?: string) {
    return new FakeDocRef(this.db, this.path, id ?? `auto${Math.random().toString(36).slice(2, 12)}`);
  }
  async add(d: Data) {
    const ref = this.doc();
    ref._set(d);
    return ref;
  }
}

/* ---- Auth + Storage ---- */
export class FakeAuth {
  /** idToken → claims; tests register tokens they want accepted. */
  idTokens = new Map<string, Record<string, unknown>>();
  sessions = new Map<string, { uid: string; email?: string; exp: number; issued: number }>();
  revokedAfter = new Map<string, number>();
  claims = new Map<string, Record<string, unknown>>();
  deleted: string[] = [];
  private n = 0;

  registerToken(token: string, claims: Record<string, unknown>) {
    this.idTokens.set(token, { auth_time: Math.floor(Date.now() / 1000), email_verified: true, ...claims });
  }
  async verifyIdToken(token: string): Promise<Record<string, unknown>> {
    const c = this.idTokens.get(token);
    if (!c) throw new Error("auth/argument-error: invalid ID token");
    const rev = this.revokedAfter.get(String(c.uid));
    if (rev && (c.auth_time as number) * 1000 < rev) throw new Error("auth/id-token-revoked");
    return { ...c, sub: c.uid };
  }
  async createSessionCookie(token: string, opts: { expiresIn: number }) {
    const c = await this.verifyIdToken(token);
    const id = `session-${++this.n}`;
    this.sessions.set(id, { uid: String(c.uid), email: c.email as string, exp: Date.now() + opts.expiresIn, issued: Date.now() });
    return id;
  }
  async verifySessionCookie(cookie: string, checkRevoked = false) {
    const s = this.sessions.get(cookie);
    if (!s) throw new Error("auth/argument-error: invalid session cookie");
    if (s.exp < Date.now()) throw new Error("auth/session-cookie-expired");
    const rev = this.revokedAfter.get(s.uid);
    if (checkRevoked && rev && s.issued <= rev) throw new Error("auth/session-cookie-revoked");
    return { uid: s.uid, sub: s.uid, email: s.email };
  }
  async setCustomUserClaims(uid: string, c: Record<string, unknown>) {
    this.claims.set(uid, c);
  }
  async revokeRefreshTokens(uid: string) {
    this.revokedAfter.set(uid, Date.now());
  }
  async deleteUser(uid: string) {
    this.deleted.push(uid);
  }
}

export class FakeBucket {
  files = new Map<string, { data: Buffer; opts: unknown }>();
  file(path: string) {
    return { save: async (data: Buffer, opts: unknown) => void this.files.set(path, { data, opts }) };
  }
}

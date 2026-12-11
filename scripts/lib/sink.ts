import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { comparable, type PlannedDoc } from "./mapping";

export type Doc = Record<string, unknown>;

/** Destination abstraction: real Firestore, or an in-memory fake for tests. */
export interface Sink {
  describe(): string;
  existing(paths: string[]): Promise<Set<string>>;
  emailTaken(email: string, exceptId: string): Promise<boolean>;
  write(docs: PlannedDoc[]): Promise<{ written: number; errors: string[] }>;
  raiseCounters(counters: Record<string, number>): Promise<void>;
  readBack(paths: string[]): Promise<Map<string, Doc | null>>;
  count(name: string, group: boolean): Promise<number>;
  setMeta(id: string, data: Doc): Promise<void>;
}

const chunk = <T>(arr: T[], n: number) =>
  Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));

/* ------------------------------ memory ------------------------------ */
export class MemorySink implements Sink {
  store = new Map<string, Doc>();
  counters: Record<string, number> = {};
  describe = () => "in-memory fake";
  async existing(paths: string[]) {
    return new Set(paths.filter((p) => this.store.has(p)));
  }
  async emailTaken(email: string, exceptId: string) {
    for (const [p, d] of this.store) {
      if (p.startsWith("users/") && d.email === email && d.id !== exceptId) return true;
    }
    return false;
  }
  async write(docs: PlannedDoc[]) {
    // structuredClone mimics serialization (no shared references).
    for (const d of docs) this.store.set(d.path, structuredClone(d.data));
    return { written: docs.length, errors: [] };
  }
  async raiseCounters(c: Record<string, number>) {
    for (const [k, v] of Object.entries(c)) this.counters[k] = Math.max(this.counters[k] ?? 1, v);
  }
  async readBack(paths: string[]) {
    return new Map(paths.map((p) => [p, this.store.get(p) ?? null]));
  }
  async count(name: string, group: boolean) {
    const depthOk = (p: string) => (group ? p.split("/").slice(-2)[0] === name : p.split("/")[0] === name && p.split("/").length === 2);
    return [...this.store.keys()].filter(depthOk).length;
  }
  async setMeta(id: string, data: Doc) {
    this.store.set(`meta/${id}`, structuredClone(data));
  }
}

/* ------------------------------ firestore ------------------------------ */
export function firestoreFromEnv(): { db: Firestore; project: string } {
  const projectId = process.env.FIREBASE_PROJECT_ID ?? "";
  if (!getApps().length) {
    const emulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
    if (!projectId) throw new Error("FIREBASE_PROJECT_ID is required.");
    if (!emulator && !(process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY)) {
      throw new Error("FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY are required (or FIRESTORE_EMULATOR_HOST).");
    }
    initializeApp(
      emulator
        ? { projectId }
        : {
            projectId,
            credential: cert({
              projectId,
              clientEmail: process.env.FIREBASE_CLIENT_EMAIL!,
              privateKey: process.env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, "\n"),
            }),
          },
    );
  }
  const db = getFirestore();
  try {
    db.settings({ ignoreUndefinedProperties: true });
  } catch {
    /* already configured */
  }
  return { db, project: projectId };
}

export class FirestoreSink implements Sink {
  constructor(
    private db: Firestore,
    private project: string,
  ) {}
  describe = () => `Firestore project "${this.project}"`;
  private refs = (paths: string[]) => paths.map((p) => this.db.doc(p));

  async existing(paths: string[]) {
    const out = new Set<string>();
    for (const part of chunk(paths, 300)) {
      const snaps = await this.db.getAll(...this.refs(part));
      snaps.forEach((s) => s.exists && out.add(s.ref.path));
    }
    return out;
  }
  async emailTaken(email: string, exceptId: string) {
    const snap = await this.db.collection("users").where("email", "==", email).limit(5).get();
    return snap.docs.some((d) => d.id !== exceptId);
  }
  async write(docs: PlannedDoc[]) {
    const errors: string[] = [];
    const writer = this.db.bulkWriter();
    writer.onWriteError((err) => {
      if (err.failedAttempts < 5) return true;
      errors.push(`${err.documentRef.path}: ${err.message}`);
      return false;
    });
    for (const d of docs) void writer.set(this.db.doc(d.path), d.data).catch(() => undefined);
    await writer.close();
    return { written: docs.length - errors.length, errors };
  }
  async raiseCounters(counters: Record<string, number>) {
    for (const [name, next] of Object.entries(counters)) {
      const ref = this.db.collection("counters").doc(name);
      await this.db.runTransaction(async (tx) => {
        const cur = (await tx.get(ref)).data()?.next as number | undefined;
        tx.set(ref, { next: Math.max(cur ?? 1, next) });
      });
    }
  }
  async readBack(paths: string[]) {
    const out = new Map<string, Doc | null>();
    for (const part of chunk(paths, 300)) {
      const snaps = await this.db.getAll(...this.refs(part));
      snaps.forEach((s) => out.set(s.ref.path, s.exists ? (comparable(s.data()) as Doc) : null));
    }
    return out;
  }
  async count(name: string, group: boolean) {
    const q = group ? this.db.collectionGroup(name) : this.db.collection(name);
    return (await q.count().get()).data().count;
  }
  async setMeta(id: string, data: Doc) {
    await this.db.collection("meta").doc(id).set(data, { merge: true });
  }
}

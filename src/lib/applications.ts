import "server-only";
import { firestore } from "@/lib/firebase/admin";
import { C, fromSnap, allocateId, revive } from "@/lib/firebase/store";
import type { Application } from "@/lib/models";

const col = () => firestore().collection(C.applications);

export const APPLICATIONS_PAGE = 100;

/**
 * Applications, newest first within status. Paginated: pass the `cursor`
 * returned by the previous page ("<status>|<createdAt ms>") to continue.
 */
export async function listApplications(opts?: { limit?: number; cursor?: string | null }) {
  const limit = Math.min(Math.max(opts?.limit ?? APPLICATIONS_PAGE, 1), 200);
  let q = col().orderBy("status").orderBy("createdAt", "desc").limit(limit);
  if (opts?.cursor) {
    const [status, ms] = opts.cursor.split("|");
    if (status && Number.isFinite(Number(ms))) q = q.startAfter(status, new Date(Number(ms)));
  }
  const snap = await q.get();
  const rows = snap.docs.map((d) => revive<Application>(d.data()));
  const last = rows[rows.length - 1];
  const nextCursor =
    rows.length === limit && last ? `${last.status}|${last.createdAt.getTime()}` : null;
  return { rows, nextCursor };
}

export async function createApplication(
  data: Omit<Application, "id" | "status" | "adminNotes" | "createdAt" | "updatedAt">,
): Promise<Application> {
  const id = await allocateId("applications", col());
  const now = new Date();
  const record: Application = { ...data, id, status: "PENDING", adminNotes: null, createdAt: now, updatedAt: now };
  await col().doc(String(id)).create(record);
  return record;
}

export async function updateApplication(
  id: number,
  patch: Partial<Application>,
): Promise<Application | null> {
  const ref = col().doc(String(id));
  if (!(await ref.get()).exists) return null;
  await ref.update({ ...patch, updatedAt: new Date() });
  return fromSnap<Application>(await ref.get());
}

export async function deleteApplication(id: number): Promise<boolean> {
  const ref = col().doc(String(id));
  if (!(await ref.get()).exists) return false;
  await ref.delete();
  return true;
}

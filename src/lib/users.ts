import "server-only";
import { adminAuth, firestore } from "@/lib/firebase/admin";
import { C, MAX_LIST, revive } from "@/lib/firebase/store";
import type { User } from "@/lib/models";

const users = () => firestore().collection(C.users);
const allow = () => firestore().collection(C.adminAllowlist);

export type AllowlistEntry = {
  email: string;
  role: string;
  note: string | null;
  createdAt: Date;
};

export async function listUsers(): Promise<User[]> {
  const snap = await users().orderBy("createdAt", "desc").limit(MAX_LIST).get();
  return snap.docs.map((d) => revive<User>(d.data()));
}

export async function listAllowlist(): Promise<AllowlistEntry[]> {
  const snap = await allow().limit(MAX_LIST).get();
  return snap.docs.map((d) => revive<AllowlistEntry>(d.data()));
}

export async function getUser(id: string): Promise<User | null> {
  if (!id || id.includes("/")) return null;
  const snap = await users().doc(id).get();
  return snap.exists ? revive<User>(snap.data()) : null;
}

export async function isAllowlisted(email: string): Promise<boolean> {
  return (await allow().doc(email.toLowerCase()).get()).exists;
}

export async function setUserRole(id: string, role: "USER" | "ADMIN") {
  await users().doc(id).update({ role });
  // Keep the custom claim in sync; legacy (not yet signed-in) accounts have no Auth user.
  if (!id.startsWith("legacy-")) {
    try {
      await adminAuth().setCustomUserClaims(id, { role });
      await adminAuth().revokeRefreshTokens(id);
    } catch {
      /* no matching Firebase Auth user yet */
    }
  }
}

export async function deleteUser(id: string) {
  await users().doc(id).delete();
  if (!id.startsWith("legacy-")) {
    try {
      await adminAuth().deleteUser(id);
    } catch {
      /* no matching Firebase Auth user */
    }
  }
}

export async function addAllowlist(email: string, note: string | null) {
  try {
    await allow().doc(email).create({ email, role: "ADMIN", note, createdAt: new Date() });
  } catch (err) {
    if ((err as { code?: number }).code !== 6) throw err; // ignore ALREADY_EXISTS
  }
}

import { firestore, firebaseAdminStatus } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

/** Liveness + Firestore reachability. Reports presence only, never secrets. */
export async function GET() {
  const status = firebaseAdminStatus();
  if (!status.configured) {
    return Response.json({ ok: false, firebase: "not_configured" }, { status: 503 });
  }
  try {
    await firestore().collection("meta").doc("seed").get();
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false, firebase: "unreachable" }, { status: 500 });
  }
}

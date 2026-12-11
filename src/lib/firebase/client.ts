"use client";
import { getApp, getApps, initializeApp } from "firebase/app";
import { GoogleAuthProvider, getAuth, signInWithPopup, signOut } from "firebase/auth";
import { firebaseClientConfig } from "./client-config";

function clientApp() {
  return getApps().length ? getApp() : initializeApp(firebaseClientConfig());
}

/**
 * Google sign-in through Firebase Authentication. The browser only obtains a
 * short-lived ID token; the server verifies it and sets the HttpOnly session
 * cookie, then the client Firebase session is discarded.
 */
export async function signInWithGoogleSession(): Promise<{ ok: boolean; error?: string }> {
  const auth = getAuth(clientApp());
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const cred = await signInWithPopup(auth, provider);
    const idToken = await cred.user.getIdToken(true);
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    await signOut(auth);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      return { ok: false, error: d.message || "verification_failed" };
    }
    return { ok: true };
  } catch (err) {
    const code = (err as { code?: string }).code ?? "";
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
      return { ok: false, error: "cancelled" };
    }
    return { ok: false, error: "google_error" };
  }
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { signInWithGoogleSession } from "@/lib/firebase/client";

type Session = {
  user: { email: string; displayName: string | null; role: string } | null;
  isAdmin: boolean;
  google: { configured: boolean };
};

const ERRORS: Record<string, string> = {
  google_not_configured:
    "Google sign-in is not configured on this deployment yet. An administrator must add the Firebase credentials.",
  cancelled: "Sign-in was cancelled. No account was created.",
  google_error: "Google returned an error during sign-in. Please try again.",
  invalid_response: "The sign-in response was incomplete. Please try again.",
  verification_failed: "We could not verify the Google identity. Please try again.",
  rate_limited: "Too many sign-in attempts. Please wait a few minutes.",
};

export function LoginPanel({
  initialError,
  googleConfigured,
}: {
  initialError?: string;
  googleConfigured: boolean;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [passcode, setPasscode] = useState("");
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await fetch("/api/auth/session");
    if (res.ok) setSession(await res.json());
  };

  useEffect(() => {
    void load();
  }, []);

  const [googleError, setGoogleError] = useState<string | null>(initialError ?? null);

  const googleLogin = async () => {
    setBusy(true);
    setGoogleError(null);
    const result = await signInWithGoogleSession();
    if (result.ok) {
      window.location.assign("/account");
      return;
    }
    setGoogleError(result.error ?? "google_error");
    setBusy(false);
  };

  const passcodeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setPasscodeError(null);
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode }),
    });
    if (res.ok) {
      await load();
      setPasscode("");
    } else {
      const d = await res.json().catch(() => ({}));
      setPasscodeError(d.message || "Sign-in failed.");
    }
    setBusy(false);
  };

  const signOut = async () => {
    await fetch("/api/auth/session", { method: "DELETE" });
    await fetch("/api/auth", { method: "DELETE" });
    await load();
  };

  return (
    <div className="mx-auto max-w-[460px]">
      {googleError && (
        <div className="mb-5 border border-hot/40 bg-hot/[0.05] p-4">
          <div className="mono text-[8px] tracked text-hot">SIGN-IN NOTICE</div>
          <p className="mt-2 text-[12px] leading-relaxed text-ash">
            {ERRORS[googleError] ?? "Sign-in could not be completed."}
          </p>
        </div>
      )}

      {session?.user ? (
        <div className="border border-line bg-coal p-6">
          <div className="mono flex items-center gap-2 text-[9px] tracked text-signal">
            <span className="led" /> SIGNED IN
          </div>
          <div className="mt-3 text-[16px] font-semibold text-bone">
            {session.user.displayName ?? session.user.email}
          </div>
          <div className="mono mt-1 text-[10px] text-steel">{session.user.email}</div>
          <div className="mono mt-3 flex gap-2">
            <span className="border border-line px-2 py-1 text-[8px] tracked text-ash">
              ROLE: {session.user.role}
            </span>
            {session.isAdmin && (
              <span className="border border-blood/40 px-2 py-1 text-[8px] tracked text-blood">
                ADMIN ACCESS
              </span>
            )}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/account" className="btn-signal">My account</Link>
            {session.isAdmin && (
              <Link href="/admin" className="btn-signal btn-ghost">Admin console</Link>
            )}
            <button type="button" onClick={signOut} className="btn-signal btn-ghost">
              Sign out
            </button>
          </div>
        </div>
      ) : (
        <div className="border border-line bg-coal p-6">
          <div className="mono text-[9px] tracked text-blood">ACCOUNT ACCESS</div>
          <h2 className="mt-2 text-[18px] font-semibold text-bone">
            Sign in or create an account
          </h2>
          <p className="mt-2 text-[12px] leading-relaxed text-ash">
            Use your Google account to register or sign in. Existing accounts are
            linked automatically — no duplicate account is created.
          </p>

          {googleConfigured ? (
            <button
              type="button"
              onClick={googleLogin}
              disabled={busy}
              className="mt-5 flex w-full items-center justify-center gap-3 border border-line bg-bone px-4 py-3 text-[13px] font-medium text-ink transition-opacity hover:opacity-90"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
                <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z" />
              </svg>
              Continue with Google
            </button>
          ) : (
            <div className="mt-5 border border-amber/35 bg-amber/[0.04] p-4">
              <div className="mono text-[8px] tracked text-amber">FIREBASE SIGN-IN NOT CONFIGURED</div>
              <p className="mt-2 text-[12px] leading-relaxed text-ash">
                This deployment is missing Firebase credentials. An administrator
                needs to set the <span className="mono text-bone">FIREBASE_*</span> and{" "}
                <span className="mono text-bone">NEXT_PUBLIC_FIREBASE_*</span> variables and
                enable the Google provider in Firebase Authentication.
              </p>
              <Link href="/setup/firebase" className="mono mt-3 inline-block text-[9px] tracked text-blood hover:underline">
                VIEW SETUP REQUIREMENTS →
              </Link>
            </div>
          )}

          <div className="mono my-5 flex items-center gap-3 text-[8px] tracked text-steel">
            <span className="h-px flex-1 bg-line" />
            EXISTING METHOD
            <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={passcodeLogin}>
            <label className="mono block text-[8px] tracked text-steel">
              TEAM PASSCODE
            </label>
            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              className="mt-1.5 w-full border border-line bg-ink/60 px-3 py-2.5 text-[13px] text-bone placeholder:text-steel focus:border-blood/60 focus:outline-none"
            />
            {passcodeError && (
              <p className="mono mt-2 text-[9px] text-hot">{passcodeError}</p>
            )}
            <button type="submit" disabled={busy} className="btn-signal mt-3 w-full">
              {busy ? "CHECKING…" : "CONTINUE WITH PASSCODE"}
            </button>
          </form>
        </div>
      )}

      <p className="mono mt-4 text-[8px] leading-relaxed tracked text-steel">
        ROLES ARE ASSIGNED SERVER-SIDE. ENTERING AN EMAIL ADDRESS ANYWHERE ON THIS
        SITE NEVER GRANTS ADMIN ACCESS.
      </p>
    </div>
  );
}

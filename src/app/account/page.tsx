import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { Reveal } from "@/components/ui";
import { currentUser, publicUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My account",
  description: "Your Professional Guessers account and access level.",
};

export default async function AccountPage() {
  const user = publicUser(await currentUser());
  const admin = await isAdmin();

  return (
    <>
      <PageHeader
        code="ACC"
        label="Account"
        title={user ? <>Your account.</> : <>Not signed in.</>}
        description={
          user
            ? "Your identity is verified by Google and your role is assigned server-side."
            : "Sign in with Google to create an account, or use the team passcode."
        }
      />
      <div className="mx-auto max-w-[760px] px-5 py-12 sm:px-8">
        {user ? (
          <Reveal>
            <div className="border border-line bg-coal p-6">
              <div className="flex items-center gap-4">
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.avatarUrl} alt="" className="h-14 w-14 rounded-full border border-line" />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border border-line bg-panel text-[18px] text-bone">
                    {(user.displayName ?? user.email).slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-[16px] font-semibold text-bone">
                    {user.displayName ?? user.email}
                  </div>
                  <div className="mono truncate text-[10px] text-steel">{user.email}</div>
                </div>
              </div>

              <dl className="mt-6 divide-y divide-line border-y border-line">
                {[
                  ["Email verified", user.emailVerified ? "YES" : "NO"],
                  ["Role", user.role],
                  ["Admin console access", admin ? "GRANTED" : "NOT GRANTED"],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-4 py-3">
                    <dt className="mono text-[9px] tracked text-steel">{k.toUpperCase()}</dt>
                    <dd className="mono text-[11px] text-bone">{v}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-6 flex flex-wrap gap-2">
                {admin && <Link href="/admin" className="btn-signal">Admin console →</Link>}
                <Link href="/team" className="btn-signal btn-ghost">Team record</Link>
                <Link href="/competitions" className="btn-signal btn-ghost">Competitions</Link>
              </div>
            </div>
          </Reveal>
        ) : (
          <Reveal>
            <div className="border border-line bg-coal p-6 text-center">
              <p className="text-[13px] text-ash">You are not signed in on this device.</p>
              <Link href="/login" className="btn-signal mt-5">Sign in →</Link>
            </div>
          </Reveal>
        )}
      </div>
    </>
  );
}

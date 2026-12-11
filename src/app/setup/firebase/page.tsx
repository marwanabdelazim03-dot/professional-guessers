import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { Reveal } from "@/components/ui";
import { notFound } from "next/navigation";
import { firebaseAuthStatus } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Firebase setup",
  description: "Configuration required to enable Firebase and Continue with Google.",
};

export default async function FirebaseSetupPage() {
  // Configuration status is for operators: hidden in production unless an admin is signed in.
  if (process.env.NODE_ENV === "production" && !(await isAdmin())) notFound();
  const status = firebaseAuthStatus();
  const rows = [
    ["FIREBASE_PROJECT_ID", status.admin.projectIdPresent, "Firebase project id (server)"],
    ["FIREBASE_CLIENT_EMAIL", status.admin.clientEmailPresent, "Service account email (server only)"],
    ["FIREBASE_PRIVATE_KEY", status.admin.privateKeyPresent, "Service account private key (server only, never in the browser)"],
    ["NEXT_PUBLIC_FIREBASE_API_KEY", status.client.apiKeyPresent, "Web app API key (public)"],
    ["NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", status.client.authDomainPresent, "<project>.firebaseapp.com"],
    ["NEXT_PUBLIC_FIREBASE_PROJECT_ID", status.client.projectIdPresent, "Same project id (public)"],
    ["NEXT_PUBLIC_FIREBASE_APP_ID", status.client.appIdPresent, "Web app id (public)"],
    ["NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", status.client.storageBucketPresent, "Storage bucket, e.g. <project>.firebasestorage.app"],
  ] as const;

  return (
    <>
      <PageHeader
        code="CFG"
        label="Configuration"
        title={<>Firebase requirements.</>}
        description="Firebase Authentication, Firestore and Storage cannot run until these values are supplied. No credentials are fabricated or stored in the repository."
        meta={[status.configured ? "STATUS: READY" : "STATUS: AWAITING CREDENTIALS"]}
      />
      <div className="mx-auto max-w-[860px] px-5 py-12 sm:px-8">
        <Reveal>
          <div className="border border-line bg-coal p-6">
            <div className="mono text-[9px] tracked text-blood">ENVIRONMENT VARIABLES</div>
            <div className="mt-4 divide-y divide-line border-y border-line">
              {rows.map(([key, present, note]) => (
                <div key={key} className="flex flex-wrap items-center gap-3 py-3">
                  <code className="mono text-[11px] text-bone">{key}</code>
                  <span className="text-[12px] text-ash">{note}</span>
                  <span
                    className={`mono ml-auto border px-2 py-0.5 text-[7px] tracked ${
                      present ? "border-signal/40 text-signal" : "border-amber/40 text-amber"
                    }`}
                  >
                    {present ? "SET" : "MISSING"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Reveal>

        <Reveal>
          <div className="mt-6 border border-line bg-coal p-6">
            <div className="mono text-[9px] tracked text-blood">FIREBASE CONSOLE</div>
            <ol className="mt-4 space-y-3 text-[13px] leading-relaxed text-ash">
              <li>1. Create a Firebase project and add a Web app (copy the NEXT_PUBLIC_* values).</li>
              <li>2. Authentication → Sign-in method → enable <span className="text-bone">Google</span>.</li>
              <li>3. Authentication → Settings → Authorized domains: add your production domain.</li>
              <li>4. Build → Firestore Database → create in production mode; deploy firestore.rules and firestore.indexes.json.</li>
              <li>5. Build → Storage → get started; deploy storage.rules.</li>
              <li>6. Project settings → Service accounts → generate a private key and copy its three values into the server-side FIREBASE_* variables.</li>
            </ol>       </div>
        </Reveal>

        <Reveal>
          <div className="mt-6 border border-line bg-coal p-6">
            <div className="mono text-[9px] tracked text-blood">ADMIN BOOTSTRAP</div>
            <p className="mt-3 text-[13px] leading-relaxed text-ash">
              These accounts are pre-registered in the server-side allowlist and
              receive the ADMIN role automatically the first time they sign in
              with a Google-verified email:
            </p>
            <ul className="mono mt-3 space-y-1.5 text-[11px] text-bone">
              <li>marwanahmed2006.0@gmail.com</li>
              <li>marwanabdelazim03@gmail.com</li>
            </ul>
            <p className="mono mt-4 text-[8px] leading-relaxed tracked text-steel">
              TYPING THESE ADDRESSES INTO ANY FORM GRANTS NOTHING. THE ROLE IS
              ASSIGNED ONLY AFTER GOOGLE VERIFIES THE IDENTITY.
            </p>
          </div>
        </Reveal>
      </div>
    </>
  );
}

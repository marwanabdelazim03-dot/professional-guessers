import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { Reveal } from "@/components/ui";
import { googleAuthStatus } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Google OAuth setup",
  description: "Configuration required to enable Continue with Google.",
};

export default function GoogleSetupPage() {
  const status = googleAuthStatus();
  const rows = [
    ["GOOGLE_CLIENT_ID", status.clientIdPresent, "OAuth 2.0 Client ID (Web application)"],
    ["GOOGLE_CLIENT_SECRET", status.clientSecretPresent, "OAuth client secret — server-side only"],
    ["PG_PUBLIC_ORIGIN", status.originPresent, "Absolute public origin, e.g. https://example.com"],
  ] as const;

  return (
    <>
      <PageHeader
        code="CFG"
        label="Configuration"
        title={<>Google OAuth requirements.</>}
        description="Google sign-in is implemented but cannot run until these values are supplied. No credentials are fabricated or stored in the repository."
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
            <div className="mono text-[9px] tracked text-blood">GOOGLE CLOUD CONSOLE</div>
            <ol className="mt-4 space-y-3 text-[13px] leading-relaxed text-ash">
              <li>1. Create a project and configure the OAuth consent screen.</li>
              <li>2. APIs &amp; Services → Credentials → Create credentials → OAuth client ID.</li>
              <li>3. Application type: <span className="text-bone">Web application</span>.</li>
              <li>
                4. Authorized redirect URI:{" "}
                <code className="mono text-bone">&lt;PG_PUBLIC_ORIGIN&gt;/api/auth/google/callback</code>
              </li>
              <li>5. Copy the client ID and secret into the environment variables above.</li>
              <li>6. Restart the deployment. Scopes requested: openid, email, profile.</li>
            </ol>
          </div>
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

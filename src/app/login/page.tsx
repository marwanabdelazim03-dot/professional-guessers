import type { Metadata } from "next";
import { LoginPanel } from "@/components/LoginPanel";
import { PageHeader } from "@/components/PageHeader";
import { firebaseAuthStatus } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in or register with Google, or use the team passcode.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const sp = await searchParams;
  const status = firebaseAuthStatus();

  return (
    <>
      <PageHeader
        code="AUTH"
        label="Account access"
        title={<>Sign in to Professional Guessers.</>}
        description="Register or sign in with Google, or continue with the existing team passcode. Sessions persist until you sign out."
        meta={[status.configured ? "FIREBASE AUTH: READY" : "FIREBASE AUTH: NOT CONFIGURED"]}
      />
      <div className="mx-auto max-w-[1360px] px-5 py-12 sm:px-8">
        <LoginPanel initialError={sp?.error} googleConfigured={status.configured} />
      </div>
    </>
  );
}

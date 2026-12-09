import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { VerifyConsole } from "@/components/VerifyConsole";
import { Reveal } from "@/components/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verify a credential",
  description:
    "Check a Professional Guessers member code against the official registry.",
};

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const sp = await searchParams;
  return (
    <>
      <PageHeader
        code="08"
        label="Credential check"
        title={<>Verify an operator code.</>}
        description="Every member carries a unique PG credential. Enter the code to confirm the record is genuine and issued by Professional Guessers."
        meta={["FORMAT: PG-XXXX-XXXX-XX", "REGISTRY: LIVE"]}
      />
      <div className="relative mx-auto max-w-[1360px] px-5 py-14 sm:px-8">
        <Reveal>
          <VerifyConsole initialCode={sp?.code ?? ""} />
        </Reveal>
      </div>
    </>
  );
}

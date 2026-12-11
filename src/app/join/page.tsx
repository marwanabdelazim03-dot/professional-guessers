import type { Metadata } from "next";
import { JoinForm } from "@/components/JoinForm";
import { PageHeader } from "@/components/PageHeader";
import { Reveal } from "@/components/ui";
import { listDomains } from "@/lib/domains";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Join the crew",
  description:
    "Apply to Professional Guessers — the Egyptian CTF community. A short, honest application reviewed by the core team.",
};

export default async function JoinPage() {
  const domains = await listDomains({ publicOnly: true });

  return (
    <>
      <PageHeader
        code="09"
        label="Recruitment"
        title={<>Join the crew.</>}
        description="We do not ask for a CV. We ask what you are chasing, what you have built, and whether you will write down your wrong answers. Applications are reviewed by the core team."
        meta={["4 STEPS", "~8 MINUTES", "RESPONSE WITHIN 14 DAYS"]}
      />
      <div className="mx-auto max-w-[1100px] px-5 py-12 sm:px-8">
        <Reveal>
          <JoinForm domains={domains.map((d) => ({ slug: d.slug, label: d.label }))} />
        </Reveal>
        <p className="mono mt-6 text-[8px] leading-relaxed tracked text-steel">
          YOUR APPLICATION IS STORED SECURELY AND IS NEVER PUBLISHED. ONLY
          ADMINISTRATORS CAN READ IT.
        </p>
      </div>
    </>
  );
}

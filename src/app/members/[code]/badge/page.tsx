import { visibleOnly } from "@/lib/visibility";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintableBadge } from "@/components/IdCard";
import { PageHeader } from "@/components/PageHeader";
import { getMemberProfile } from "@/lib/members";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Printable member ID",
  description: "Print-ready Professional Guessers physical member badge.",
};

export default async function BadgePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const member = await visibleOnly(getMemberProfile(decodeURIComponent(code)));
  if (!member) notFound();

  return (
    <div className="print-page">
      <div className="no-print">
        <PageHeader
          code="ID"
          label="Physical badge"
          title={<>Printable member ID.</>}
          description="A separate, print-first design for events and competitions: light background, high contrast, readable at arm's length, and correct CR80 proportions."
          meta={[member.code, "CR80 · 85.6 × 54 MM"]}
        />
      </div>

      <div className="mx-auto max-w-[920px] px-5 py-12 sm:px-8 print:max-w-none print:p-0">
        <div className="no-print mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div>
            <div className="mono text-[9px] tracked text-blood">MEMBER</div>
            <div className="mt-1 text-[16px] text-bone">
              {member.realName} <span className="mono text-[11px] text-steel">@{member.handle}</span>
            </div>
          </div>
          <Link href={`/members/${encodeURIComponent(member.code)}`} className="btn-signal btn-ghost">
            ← BACK TO PROFILE
          </Link>
        </div>

        <div className="border border-line bg-panel/30 p-6 sm:p-10 print:border-0 print:bg-transparent print:p-0">
          <PrintableBadge member={member} />
        </div>

        <div className="no-print mono mt-6 grid gap-2 text-[9px] leading-relaxed tracked text-steel sm:grid-cols-2">
          <span>FRONT ONLY — NO PERSONAL CONTACT DATA IS PRINTED.</span>
          <span>PRINT AT 100% SCALE FOR CORRECT CR80 DIMENSIONS.</span>
        </div>
      </div>
    </div>
  );
}

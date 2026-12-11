import type { Metadata } from "next";
import { MembersDirectory } from "@/components/MembersDirectory";
import { PageHeader } from "@/components/PageHeader";
import { Reveal } from "@/components/ui";
import { listDomains } from "@/lib/domains";
import { listMemberCards } from "@/lib/members";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Members",
  description:
    "The people behind Professional Guessers — active players and retired legends, with their technical domains and public work.",
};

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; domain?: string }>;
}) {
  const sp = await searchParams;
  const [members, domains] = await Promise.all([listMemberCards(), listDomains({ publicOnly: true })]);
  const initialTab = sp?.tab === "retired" ? "retired" : "active";
  const active = members.filter((m) => m.status !== "retired").length;
  const retired = members.filter((m) => m.status === "retired").length;

  return (
    <>
      <PageHeader
        code="03"
        label="Members"
        title={<>The people behind the guesses.</>}
        description="Open any member to see their technical domains, verified service record, achievements and public work. Active players compete now; retired legends remain part of the team's identity."
        meta={[`${active} ACTIVE`, `${retired} RETIRED`, `${domains.length} TECHNICAL DOMAINS`]}
      />
      <div className="relative mx-auto max-w-[1360px] px-5 py-12 sm:px-8">
        <Reveal>
          <MembersDirectory
            members={members}
            domains={domains}
            initialTab={initialTab}
            initialDomain={sp?.domain ?? "all"}
          />
        </Reveal>
      </div>
    </>
  );
}

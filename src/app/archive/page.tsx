import type { Metadata } from "next";
import { ArchiveExplorer } from "@/components/ArchiveExplorer";
import { PageHeader } from "@/components/PageHeader";
import { Reveal } from "@/components/ui";

export const metadata: Metadata = {
  title: "The Archive",
  description:
    "Searchable technical writeup library from Professional Guessers: web, pwn, reverse, crypto, forensics and recon.",
};

export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ author?: string }>;
}) {
  const sp = await searchParams;
  return (
    <>
      <PageHeader
        code="04"
        label="The Archive"
        title={<>The writeup library.</>}
        description="Technical documentation from the team. Filter by sector, search by technique, and open any entry to see the idea that unlocked it."
        meta={["12 DOCUMENTS INDEXED", "06 SECTORS", "PUBLIC ACCESS"]}
      />
      <div className="relative mx-auto max-w-[1360px] px-5 py-14 sm:px-8">
        <Reveal>
          <ArchiveExplorer initialQuery={sp?.author ?? ""} />
        </Reveal>
        <Reveal>
          <div className="mono mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5 text-[9px] tracked text-steel">
            <span>PG_ARCHIVE / INDEX VERSION 2.6</span>
            <span>ALL DOCUMENTS WRITTEN BY PROFESSIONAL GUESSERS · CAIRO / EG</span>
          </div>
        </Reveal>
      </div>
    </>
  );
}

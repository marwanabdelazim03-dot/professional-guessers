import type { Metadata } from "next";
import Link from "next/link";
import { CompetitionCard } from "@/components/CompetitionCard";
import { PageHeader } from "@/components/PageHeader";
import { Counter, Reveal } from "@/components/ui";
import { listCompetitionViews, teamDashboard } from "@/lib/competitions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "CTF Achievements",
  description:
    "Professional Guessers competition history — recorded placements, scores, solves and qualification results, with explicit verification status.",
};

export default async function CompetitionsPage() {
  const [competitions, dashboard] = await Promise.all([
    listCompetitionViews({ publicOnly: true, withChildren: false }),
    teamDashboard(),
  ]);

  return (
    <>
      <PageHeader
        code="04"
        label="CTF achievements"
        title={<>Competition history.</>}
        description="Every recorded competition, with its own detailed record. Verified results, unverified historical figures and participation-only entries are labelled separately — nothing is silently merged or overwritten."
        meta={[
          `${dashboard.competitions} COMPETITIONS`,
          `${dashboard.verified} VERIFIED`,
          `${dashboard.qualifications} QUALIFICATIONS`,
        ]}
      />

      <div className="mx-auto max-w-[1360px] px-5 py-12 sm:px-8">
        {/* dashboard strip */}
        <Reveal>
          <div className="grid gap-px border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["COMPETITIONS", dashboard.competitions],
              ["VERIFIED RESULTS", dashboard.verified],
              ["CHALLENGES SOLVED", dashboard.solved],
              ["QUALIFICATIONS", dashboard.qualifications],
              ["CORE MEMBERS", dashboard.coreMembers],
              ["BEST PLACEMENT", dashboard.bestRank?.value ?? 0],
            ].map(([k, v]) => (
              <div key={String(k)} className="bg-coal px-4 py-5">
                <div className="condensed text-[26px] leading-none text-bone">
                  {k === "BEST PLACEMENT" ? (
                    <span>#{dashboard.bestRank?.value ?? "—"}</span>
                  ) : (
                    <Counter value={Number(v)} />
                  )}
                </div>
                <div className="mono mt-2 text-[7px] tracked text-steel">{k}</div>
              </div>
            ))}
          </div>
        </Reveal>

        {/* scoring caveat */}
        <Reveal>
          <div className="mt-4 border border-amber/30 bg-amber/[0.04] p-4">
            <div className="mono text-[8px] tracked text-amber">SCORING NOTICE</div>
            <p className="mt-2 text-[12px] leading-relaxed text-ash">
              Each competition uses its own scoring system. SpookyCTF points and
              L3m0n TRP are <span className="text-bone">not comparable</span> and
              are never combined into a single competitive score.
              {dashboard.scoreSums.length > 0 && (
                <>
                  {" "}Raw arithmetic sums, shown for reference only:{" "}
                  {dashboard.scoreSums
                    .map((s) => `${s.total.toLocaleString("en-US")} ${s.unit} across ${s.events} event${s.events === 1 ? "" : "s"}`)
                    .join(" · ")}
                  .
                </>
              )}
            </p>
          </div>
        </Reveal>

        {/* cards */}
        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {competitions.map((c, i) => (
            <Reveal key={c.id} delay={i * 50}>
              <CompetitionCard competition={c} headingLevel={2} />
            </Reveal>
          ))}
        </div>

        {competitions.length === 0 && (
          <div className="mono border border-dashed border-line px-6 py-16 text-center text-[10px] tracked text-steel">
            NO COMPETITION RECORDS PUBLISHED YET.
          </div>
        )}

        <Reveal>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/performance" className="btn-signal">Individual performance →</Link>
            <Link href="/team" className="btn-signal btn-ghost">Team record</Link>
          </div>
        </Reveal>
      </div>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { Counter, Reveal } from "@/components/ui";
import { playerPerformance, teamDashboard } from "@/lib/competitions";
import { coreTeam } from "@/lib/members";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Performance",
  description:
    "Professional Guessers team dashboard and individual player performance across recorded CTF competitions.",
};

export default async function PerformancePage() {
  const [dashboard, players, core] = await Promise.all([
    teamDashboard(),
    playerPerformance(),
    coreTeam(),
  ]);

  const coreHandles = new Set(core.map((m) => m.handle));
  const knownHandles = new Set(players.map((p) => p.handle));

  return (
    <>
      <PageHeader
        code="05"
        label="Performance dashboard"
        title={<>Recorded performance.</>}
        description="Team totals and individual contributions, kept competition-specific. Verified and unverified records are labelled separately, and scores from different scoring systems are never merged into one competitive number."
        meta={[
          `${dashboard.competitions} EVENTS`,
          `${dashboard.verified} VERIFIED`,
          `${dashboard.unverified} UNVERIFIED / PARTICIPATION`,
        ]}
      />

      <div className="mx-auto max-w-[1360px] px-5 py-12 sm:px-8">
        {/* team dashboard */}
        <Reveal>
          <div className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["COMPETITIONS PARTICIPATED", dashboard.competitions],
              ["VERIFIED RESULTS", dashboard.verified],
              ["CHALLENGES SOLVED", dashboard.solved],
              ["QUALIFICATIONS", dashboard.qualifications],
            ].map(([k, v]) => (
              <div key={String(k)} className="bg-coal px-5 py-6">
                <div className="condensed text-[32px] leading-none text-bone">
                  <Counter value={Number(v)} />
                </div>
                <div className="mono mt-2 text-[8px] tracked text-steel">{k}</div>
              </div>
            ))}
          </div>
        </Reveal>

        <Reveal>
          <div className="mt-4 grid gap-px border border-line bg-line sm:grid-cols-3">
            <div className="bg-coal px-5 py-6">
              <div className="condensed text-[32px] leading-none text-bone">
                #{dashboard.bestRank?.value ?? "—"}
              </div>
              <div className="mono mt-2 text-[8px] tracked text-steel">BEST RECORDED PLACEMENT</div>
              {dashboard.bestRank && (
                <div className="mono mt-1 text-[8px] text-steel">{dashboard.bestRank.name}</div>
              )}
            </div>
            <div className="bg-coal px-5 py-6">
              <div className="condensed text-[32px] leading-none text-bone">
                <Counter value={dashboard.coreMembers} />
              </div>
              <div className="mono mt-2 text-[8px] tracked text-steel">CORE TEAM MEMBERS</div>
            </div>
            <div className="bg-coal px-5 py-6">
              <div className="mono text-[8px] tracked text-steel">RAW SCORE SUMS (NOT STANDARDISED)</div>
              <div className="mt-2 space-y-1.5">
                {dashboard.scoreSums.map((s) => (
                  <div key={s.unit} className="mono flex items-baseline justify-between gap-3 text-[11px]">
                    <span className="text-bone">{s.total.toLocaleString("en-US")}</span>
                    <span className="text-steel">{s.unit} · {s.events} EVENT{s.events === 1 ? "" : "S"}</span>
                  </div>
                ))}
                {dashboard.scoreSums.length === 0 && (
                  <span className="mono text-[10px] text-steel">NO SCORES RECORDED</span>
                )}
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal>
          <p className="mono mt-3 border-l-2 border-amber/50 pl-3 text-[9px] leading-relaxed text-amber/90">
            RAW SUMS ARE ARITHMETIC ONLY. POINTS AND TRP COME FROM DIFFERENT
            SCORING SYSTEMS AND ARE NOT A STANDARDISED COMPETITIVE SCORE.
          </p>
        </Reveal>

        {/* individual performance */}
        <Reveal>
          <div className="mt-12">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
              <h2 className="text-[17px] font-semibold text-bone">Individual performance</h2>
              <span className="mono text-[8px] tracked text-steel">
                {players.length} PLAYERS WITH RECORDED ENTRIES
              </span>
            </div>

            <div className="mt-5 space-y-4">
              {players.map((p) => (
                <div key={p.handle} className="border border-line bg-coal">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
                    <div className="flex items-center gap-3">
                      <span className="mono text-[13px] text-blood">@{p.handle}</span>
                      {coreHandles.has(p.handle) && (
                        <span className="mono border border-line px-1.5 py-0.5 text-[7px] tracked text-ash">
                          CORE TEAM
                        </span>
                      )}
                    </div>
                    <div className="mono flex gap-4 text-[9px] tracked text-steel">
                      <span>
                        SOLVED · <span className="text-bone">{p.totalSolved}</span>
                      </span>
                      <span>
                        SCORED EVENTS · <span className="text-bone">{p.recordedScores}</span>
                      </span>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] border-collapse">
                      <thead>
                        <tr className="mono border-b border-line text-left text-[8px] tracked text-steel">
                          <th className="px-5 py-2.5 font-normal">COMPETITION</th>
                          <th className="px-5 py-2.5 font-normal">SCORE</th>
                          <th className="px-5 py-2.5 font-normal">SOLVED</th>
                          <th className="px-5 py-2.5 font-normal">SHARE</th>
                          <th className="px-5 py-2.5 font-normal">STATUS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {p.entries.map((e, i) => (
                          <tr key={i} className="border-b border-line/60 last:border-0">
                            <td className="px-5 py-3 text-[12px] text-bone">
                              {e.slug ? (
                                <Link href={`/competitions/${e.slug}`} className="hover:text-white">
                                  {e.competition}
                                </Link>
                              ) : (
                                e.competition
                              )}
                            </td>
                            <td className="mono px-5 py-3 text-[10px] text-ash">
                              {e.score ? `${e.score} ${e.unit}` : "NOT RECORDED"}
                            </td>
                            <td className="mono px-5 py-3 text-[10px] text-ash">
                              {e.solved != null ? e.solved : "NOT RECORDED"}
                            </td>
                            <td className="mono px-5 py-3 text-[10px] text-ash">
                              {e.contribution != null ? `${e.contribution}%` : "N/A"}
                            </td>
                            <td className="px-5 py-3">
                              <span
                                className={`mono border px-1.5 py-0.5 text-[7px] tracked ${
                                  e.verified ? "border-signal/40 text-signal" : "border-line text-steel"
                                }`}
                              >
                                {e.verified ? "VERIFIED" : "UNVERIFIED"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>

            {/* members with no recorded stats */}
            {core.filter((m) => !knownHandles.has(m.handle)).length > 0 && (
              <div className="mt-6 border border-dashed border-line p-5">
                <div className="mono text-[8px] tracked text-steel">
                  RECORDED TEAM MEMBERS WITHOUT INDIVIDUAL STATISTICS
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {core
                    .filter((m) => !knownHandles.has(m.handle))
                    .map((m) => (
                      <span key={m.code} className="mono border border-line px-3 py-1.5 text-[9px] text-ash">
                        @{m.handle}
                      </span>
                    ))}
                </div>
                <p className="mono mt-3 text-[8px] leading-relaxed tracked text-steel">
                  NO INDIVIDUAL SCORES OR SOLVE COUNTS ARE AVAILABLE FOR THESE
                  MEMBERS. NOTHING IS ESTIMATED ON THEIR BEHALF.
                </p>
              </div>
            )}
          </div>
        </Reveal>

        <Reveal>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/competitions" className="btn-signal">Competition records →</Link>
            <Link href="/team" className="btn-signal btn-ghost">Team record</Link>
          </div>
        </Reveal>
      </div>
    </>
  );
}

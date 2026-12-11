import { visibleOnly } from "@/lib/visibility";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VerificationBadge } from "@/components/CompetitionCard";
import { PageHeader } from "@/components/PageHeader";
import { Reveal } from "@/components/ui";
import {
  contributionPercent,
  getCompetition,
  percentile,
  solveRate,
} from "@/lib/competitions";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const c = await visibleOnly(getCompetition(decodeURIComponent(slug)));
  return {
    title: c ? c.name : "Competition not found",
    description: c
      ? `${c.name} — Professional Guessers recorded result and individual contributions.`
      : "Unknown competition.",
  };
}

export default async function CompetitionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const c = await visibleOnly(getCompetition(decodeURIComponent(slug)));
  if (!c || !c.visible) notFound();

  const rate = solveRate(c);
  const pct = percentile(c);

  const facts: [string, string][] = [
    ["Organizer", c.organizer ?? "Not recorded"],
    ["Type", c.competitionType ?? "Not recorded"],
    ["Date", c.eventDate ?? c.year ?? "Not recorded"],
    ["Duration", c.durationHours ? `${c.durationHours} hours` : "Not recorded"],
    ["Registration", c.registrationPlatform ?? "Not recorded"],
    ["Participating teams", c.participatingTeams ? String(c.participatingTeams) : "Not recorded"],
  ];

  return (
    <>
      <PageHeader
        code="CTF"
        label={c.competitionType ?? "Competition record"}
        title={
          <span className="flex flex-wrap items-center gap-4">
            {c.name}
            <VerificationBadge value={c.verification} />
          </span>
        }
        description={c.achievement ?? undefined}
        meta={[c.organizer ?? "ORGANIZER NOT RECORDED", c.year, c.scoreUnit.toUpperCase()].filter(Boolean)}
      />

      <div className="mx-auto max-w-[1360px] px-5 py-12 sm:px-8">
        <div className="mono mb-8 flex flex-wrap items-center gap-3 text-[9px] tracked text-steel">
          <Link href="/" className="hover:text-blood">HOME</Link>
          <span className="text-blood">/</span>
          <Link href="/competitions" className="hover:text-blood">COMPETITIONS</Link>
          <span className="text-blood">/</span>
          <span className="text-ash">{c.name}</span>
        </div>

        {/* team result */}
        <Reveal>
          <div className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["GLOBAL RANK", c.placement ? `#${c.placement}` : "NOT RECORDED"],
              ["TEAM SCORE", c.teamScore ? `${c.teamScore} ${c.scoreUnit}` : "NOT RECORDED"],
              [
                "CHALLENGES SOLVED",
                c.solvedCount != null
                  ? c.totalChallenges
                    ? `${c.solvedCount} / ${c.totalChallenges}`
                    : String(c.solvedCount)
                  : "NOT RECORDED",
              ],
              ["SOLVE RATE", rate != null ? `${rate}%` : "NOT AVAILABLE"],
            ].map(([k, v]) => (
              <div key={k} className="bg-coal px-5 py-6">
                <div className="condensed text-[26px] leading-none text-bone">{v}</div>
                <div className="mono mt-2 text-[7px] tracked text-steel">{k}</div>
              </div>
            ))}
          </div>
        </Reveal>

        {pct != null && (
          <p className="mono mt-3 text-[9px] tracked text-steel">
            APPROXIMATE PERCENTILE: TOP {pct}% OF {c.participatingTeams} TEAMS
          </p>
        )}

        {c.verificationNote && (
          <Reveal>
            <div
              className={`mt-6 border p-4 ${
                c.verification === "VERIFIED"
                  ? "border-line bg-panel/30"
                  : "border-amber/35 bg-amber/[0.04]"
              }`}
            >
              <div className={`mono text-[8px] tracked ${c.verification === "VERIFIED" ? "text-steel" : "text-amber"}`}>
                VERIFICATION NOTE
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-ash">{c.verificationNote}</p>
            </div>
          </Reveal>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          {/* facts + qualification */}
          <Reveal>
            <div className="border border-line bg-coal p-6">
              <div className="mono text-[9px] tracked text-blood">EVENT RECORD</div>
              <dl className="mt-4 divide-y divide-line">
                {facts.map(([k, v]) => (
                  <div key={k} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:gap-6">
                    <dt className="mono w-[150px] shrink-0 text-[8px] tracked text-steel">
                      {k.toUpperCase()}
                    </dt>
                    <dd className="text-[13px] text-bone">{v}</dd>
                  </div>
                ))}
              </dl>

              {c.qualification && (
                <div className="mt-5 border-t border-line pt-4">
                  <div className="mono text-[8px] tracked text-blood">QUALIFICATION</div>
                  <p className="mt-2 text-[13px] leading-relaxed text-bone">{c.qualification}</p>
                  {(c.finalsLocation || c.finalsInstitution) && (
                    <div className="mono mt-3 space-y-1 text-[9px] tracked text-steel">
                      {c.finalsLocation && <div>FINALS LOCATION · {c.finalsLocation}</div>}
                      {c.finalsInstitution && <div>INSTITUTION · {c.finalsInstitution}</div>}
                      {c.finalsAttended && (
                        <div>
                          ATTENDED ·{" "}
                          <span className={c.finalsAttended === "NO" ? "text-amber" : "text-signal"}>
                            {c.finalsAttended === "NO" ? "DID NOT ATTEND" : c.finalsAttended}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                {c.resultsUrl && (
                  <a href={c.resultsUrl} target="_blank" rel="noreferrer noopener" className="btn-signal">
                    OFFICIAL LEADERBOARD ↗
                  </a>
                )}
                {c.certificateUrl && (
                  <a href={c.certificateUrl} target="_blank" rel="noreferrer noopener" className="btn-signal btn-ghost">
                    CERTIFICATE ↗
                  </a>
                )}
                {!c.resultsUrl && !c.certificateUrl && (
                  <span className="mono text-[9px] tracked text-steel">
                    NO PUBLIC PROOF LINK RECORDED YET.
                  </span>
                )}
              </div>
            </div>
          </Reveal>

          {/* individuals */}
          <Reveal delay={60}>
            <div className="border border-line bg-coal p-6">
              <div className="mono text-[9px] tracked text-blood">INDIVIDUAL CONTRIBUTIONS</div>
              {c.results.length === 0 ? (
                <p className="mono mt-4 text-[9px] leading-relaxed tracked text-steel">
                  NO INDIVIDUAL RESULTS RECORDED FOR THIS EVENT.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-line">
                  {c.results.map((r) => {
                    const contribution = contributionPercent(c, r);
                    return (
                      <li key={r.id} className="py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="mono text-[12px] text-bone">@{r.handle}</span>
                          <span
                            className={`mono border px-1.5 py-0.5 text-[7px] tracked ${
                              r.verified ? "border-signal/40 text-signal" : "border-line text-steel"
                            }`}
                          >
                            {r.verified ? "VERIFIED" : "UNVERIFIED"}
                          </span>
                        </div>
                        <div className="mono mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[9px] tracked text-steel">
                          <span>
                            SCORE ·{" "}
                            <span className="text-bone">
                              {r.score ? `${r.score} ${c.scoreUnit}` : "NOT RECORDED"}
                            </span>
                          </span>
                          <span>
                            SOLVED ·{" "}
                            <span className="text-bone">
                              {r.solved != null ? r.solved : "NOT RECORDED"}
                            </span>
                          </span>
                          {contribution != null && (
                            <span>
                              SHARE · <span className="text-bone">{contribution}%</span>
                            </span>
                          )}
                          {r.individualRank && <span>RANK · #{r.individualRank}</span>}
                        </div>
                        {r.note && (
                          <p className="mono mt-1.5 text-[8px] leading-relaxed text-steel">{r.note}</p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mono mt-4 border-t border-line pt-3 text-[8px] leading-relaxed tracked text-steel">
                CONTRIBUTION SHARE IS ONLY SHOWN WHEN THE INDIVIDUAL AND TEAM
                SCORES USE THE SAME UNIT.
              </p>
            </div>
          </Reveal>
        </div>

        {/* historical positions */}
        {(c.historicalPlacements?.length ?? 0) > 0 && (
          <Reveal>
            <div className="mt-6 border border-line bg-coal p-6">
              <div className="mono text-[9px] tracked text-blood">
                HISTORICAL LEADERBOARD SNAPSHOTS
              </div>
              <p className="mono mt-2 text-[8px] tracked text-steel">
                THESE ARE PROGRESS SNAPSHOTS — NOT SEPARATE FINAL PLACEMENTS.
              </p>
              <div className="mt-4 grid gap-px border border-line bg-line sm:grid-cols-3">
                {(c.historicalPlacements ?? []).map((h, i) => (
                  <div key={i} className="bg-coal px-4 py-4">
                    <div className="mono text-[8px] tracked text-steel">{h.label}</div>
                    <div className="condensed mt-1 text-[22px] leading-none text-ash">{h.value}</div>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        )}

        {/* channels */}
        {(c.channels?.length ?? 0) > 0 && (
          <Reveal>
            <div className="mt-6 border border-line bg-coal p-6">
              <div className="mono text-[9px] tracked text-blood">RECORDED STRUCTURE</div>
              <div className="mt-4 flex flex-wrap gap-2">
                {(c.channels ?? []).map((ch, i) => (
                  <span key={i} className="mono border border-line px-3 py-2 text-[9px] tracked-sm text-ash">
                    {ch.name}
                    <span className={ch.completion ? "ml-2 text-signal" : "ml-2 text-steel"}>
                      {ch.completion ?? "NOT RECORDED"}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </Reveal>
        )}

        {/* challenges */}
        {c.challenges.length > 0 && (
          <Reveal>
            <div className="mt-6 overflow-x-auto border border-line">
              <table className="w-full min-w-[560px] border-collapse">
                <thead>
                  <tr className="mono border-b border-line text-left text-[8px] tracked text-steel">
                    <th className="px-4 py-3 font-normal">CHALLENGE</th>
                    <th className="px-4 py-3 font-normal">CATEGORY</th>
                    <th className="px-4 py-3 font-normal">POINTS</th>
                    <th className="px-4 py-3 font-normal">SOLVER</th>
                    <th className="px-4 py-3 font-normal">WRITEUP</th>
                  </tr>
                </thead>
                <tbody>
                  {c.challenges.map((ch) => (
                    <tr key={ch.id} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-3 text-[13px] text-bone">{ch.name}</td>
                      <td className="mono px-4 py-3 text-[9px] tracked text-ash">{ch.category ?? "—"}</td>
                      <td className="mono px-4 py-3 text-[9px] text-ash">{ch.points ?? "—"}</td>
                      <td className="mono px-4 py-3 text-[9px] text-blood">
                        {ch.solverHandle ? `@${ch.solverHandle}` : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {ch.writeupUrl ? (
                          <a href={ch.writeupUrl} target="_blank" rel="noreferrer noopener" className="mono text-[8px] tracked text-blood hover:underline">
                            READ ↗
                          </a>
                        ) : (
                          <span className="mono text-[8px] tracked text-steel">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        )}

        <Reveal>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/competitions" className="btn-signal btn-ghost">← All competitions</Link>
            <Link href="/performance" className="btn-signal">Individual performance →</Link>
          </div>
        </Reveal>
      </div>
    </>
  );
}

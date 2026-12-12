import Link from "next/link";
import { ArchiveExplorer } from "@/components/ArchiveExplorer";
import { EgyptMap } from "@/components/EgyptMap";
import { Avatar } from "@/components/IdCard";
import { Counter, Reveal, SectionFrame, SectionTag } from "@/components/ui";
import { evidenceTotals } from "@/lib/domains";
import { listCompetitionViews, teamDashboard } from "@/lib/competitions";
import { CompetitionCard } from "@/components/CompetitionCard";
import { getTeamProfile } from "@/lib/site";
import { getTimeline, listMemberCards, memberEvidence, rosterStats } from "@/lib/members";
import { getSiteSettings, resolveMetric } from "@/lib/site";

export const dynamic = "force-dynamic";

const METHOD = [
  { n: "01", title: "Reconnaissance", body: "Map the surface before touching it — headers, metadata, endpoints, habits. The answer is usually already exposed." },
  { n: "02", title: "Investigation", body: "Turn noise into a testable hypothesis, and write down what would prove us wrong." },
  { n: "03", title: "Exploitation", body: "Test hard and fast. One clean chain beats twenty payloads fired at a wall." },
  { n: "04", title: "Analysis", body: "Reproduce the result and explain it to somebody who was not in the room." },
  { n: "05", title: "Documentation", body: "Every solve becomes a writeup, so the next operator starts where we stopped." },
];

const HERO_STATS = [
  { label: "CORE MEMBERS" },
  { label: "COMPETITIONS" },
  { label: "CHALLENGES SOLVED" },
  { label: "VERIFIED RESULTS" },
];

export default async function HomePage() {
  const [stats, members, settings, timeline, competitions, evidence, counts, team, dashboard] =
    await Promise.all([
      rosterStats(),
      listMemberCards(),
      getSiteSettings(),
      getTimeline(),
      listCompetitionViews({ publicOnly: true, withChildren: false }),
      evidenceTotals(),
      memberEvidence(),
      getTeamProfile(),
      teamDashboard(),
    ]);

  const active = members.filter((m) => m.status !== "retired");
  const preview = active.slice(0, 6);
  const metrics = [
    resolveMetric(settings.stats.activeOperators, dashboard.coreMembers),
    dashboard.competitions,
    dashboard.solved,
    dashboard.verified,
  ];

  const credible = [...members]
    .map((m) => ({
      ...m,
      achievements: counts[m.id]?.achievements ?? 0,
      links: counts[m.id]?.links ?? 0,
    }))
    .sort(
      (a, b) =>
        (b.solvedFlags ?? 0) + (b.firstBloods ?? 0) * 3 - ((a.solvedFlags ?? 0) + (a.firstBloods ?? 0) * 3),
    )
    .slice(0, 5);

  return (
    <>
      {/* ============================ HERO ============================ */}
      <section id="hero" className="relative overflow-hidden pt-[64px]">
        <div className="pointer-events-none absolute inset-0 grid-lines opacity-35" />
        <div className="relative mx-auto max-w-[1360px] px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
            <div>
              <Reveal>
                <div className="mono flex flex-wrap items-center gap-3 text-[9px] tracked text-steel">
                  <span className="flex items-center gap-2 text-blood">
                    <span className="led-red" /> EGYPT
                  </span>
                  <span className="h-px w-8 bg-line" />
                  <span>CTF COMMUNITY · EST. 2021</span>
                </div>
              </Reveal>

              <Reveal delay={70}>
                <h1 className="mt-7 max-w-[640px] text-[clamp(2.3rem,5.1vw,4.1rem)] font-semibold leading-[1.04] tracking-[-0.02em] text-bone">
                  We are just <span className="text-blood">guessing</span>{" "}
                  professionally<span className="text-blood">.</span>
                </h1>
              </Reveal>

              <Reveal delay={120}>
                <p className="mt-6 max-w-[520px] text-[16px] leading-[1.8] text-ash sm:text-[17px]">
                  The first CTF team established at Sohag National University —
                  a university-based competitive cybersecurity team competing in
                  local and international Capture The Flag competitions.
                </p>
              </Reveal>

              <Reveal delay={170}>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link href="#crew" className="btn-signal">Explore the crew →</Link>
                  <Link href="/archive" className="btn-signal btn-ghost">Enter the archive</Link>
                </div>
              </Reveal>

              <Reveal delay={220}>
                <div className="mt-11 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-6 sm:grid-cols-4">
                  {HERO_STATS.map((s, i) => (
                    <div key={s.label}>
                      <div className="condensed text-[30px] leading-none text-bone">
                        <Counter value={metrics[i]} />
                      </div>
                      <div className="mono mt-2 text-[8px] tracked text-steel">{s.label}</div>
                    </div>
                  ))}
                </div>
              </Reveal>
            </div>

            {/* crew artwork, static — the characters ARE the hero visual */}
            <Reveal delay={140}>
              <div className="relative border border-line bg-coal">
                <div className="relative aspect-[4/3] overflow-hidden">
                  <img
                    src="images/crew-wide.jpg"
                    alt="The Professional Guessers crew"
                    className="h-full w-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-coal via-transparent to-transparent" />
                  <div className="mono absolute left-4 top-4 flex items-center gap-2 border border-line bg-ink/80 px-2.5 py-1.5 text-[8px] tracked text-ash backdrop-blur-sm">
                    <span className="led-red" /> PROFESSIONAL GUESSERS
                  </div>
                  <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-4">
                    <p className="max-w-[300px] text-[15px] leading-snug text-bone">
                      Solve. Exploit. Guess. Repeat.
                    </p>
                    <EgyptMap className="hidden h-[64px] w-[44px] shrink-0 sm:block" />
                  </div>
                </div>
                <div className="mono flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-[8px] tracked text-steel">
                  <span>30.0444° N · 31.2357° E</span>
                  <span>CTF · RESEARCH · FORENSICS · CRYPTO</span>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ============================ 01 BRIEF ============================ */}
      <SectionFrame
        id="brief"
        index="01"
        label="The Brief"
        title={<>A collective that treats every wrong guess as reconnaissance.</>}
        description="Professional Guessers is an Egyptian CTF community. We compete internationally, publish technical writeups, and turn each challenge into shared knowledge."
      >
        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <Reveal>
            <div className="border border-line bg-coal p-7 sm:p-9">
              <div className="mono text-[9px] tracked text-steel">IDENTITY / PROFESSIONAL GUESSERS</div>
              <p className="mt-6 text-[19px] leading-[1.8] text-bone/90">
                {team.summary}
              </p>
              <p className="mt-5 text-[14px] leading-[1.85] text-ash">
                Captain {team.captain} (@{team.captainHandle}) leads the core
                competitive team from {team.university}, {team.faculty}. The team
                develops practical offensive security skills through competitive
                challenges, collaborative learning and international participation.
              </p>
              <div className="mt-8 grid gap-px border border-line bg-line sm:grid-cols-3">
                {[
                  ["WEB EXPLOITATION", "Focus area"],
                  ["REVERSE ENGINEERING", "Focus area"],
                  ["CRYPTOGRAPHY", "Focus area"],
                ].map(([k, v]) => (
                  <div key={k} className="bg-coal px-4 py-5">
                    <div className="mono text-[10px] tracked text-blood">{k}</div>
                    <div className="mono mt-2 text-[9px] tracked text-steel">{v}</div>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>

          <Reveal delay={80}>
            <div className="h-full border border-line bg-coal p-7">
              <div className="mono flex items-center justify-between text-[9px] tracked text-steel">
                <span>TEAM LOG</span>
                <span className="text-blood">{timeline.length} ENTRIES</span>
              </div>
              <h3 className="mt-3 text-[17px] font-semibold text-bone">
                {settings.sections.timelineHeading}
              </h3>
              <p className="mono mt-2 text-[9px] leading-relaxed tracked text-steel">
                {settings.sections.timelineDescription}
              </p>
              <ol className="mt-6 space-y-4">
                {timeline.map((t) => (
                  <li key={t.id} className="border-l border-line pl-4">
                    <div className="mono text-[9px] text-blood">{t.year}</div>
                    <div className="mt-1 text-[13px] leading-snug text-bone">{t.title}</div>
                    {t.codeSnippet && (
                      <code className="mono mt-1.5 block truncate text-[8px] text-steel">
                        {t.codeSnippet}
                      </code>
                    )}
                  </li>
                ))}
                {timeline.length === 0 && (
                  <li className="mono text-[10px] tracked text-steel">NO LOG ENTRIES YET.</li>
                )}
              </ol>
            </div>
          </Reveal>
        </div>
      </SectionFrame>

      {/* ============================ 02 MEMBERS ============================ */}
      <SectionFrame
        id="crew"
        index="02"
        label="The People"
        title={<>Members of Professional Guessers.</>}
        description="Active players competing now, and retired legends who built the team. Every profile lists real domains, results and public work."
        className="border-y border-line/70 bg-panel/25"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {preview.map((m, i) => (
            <Reveal key={m.code} delay={i * 50}>
              <Link
                href={`/members/${encodeURIComponent(m.code)}`}
                className="group flex h-full flex-col border border-line bg-coal p-5 transition-colors hover:border-blood/50 hover:bg-panel"
              >
                <div className="flex items-start gap-4">
                  <Avatar member={m} className="h-14 w-14 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-semibold text-bone">{m.realName}</div>
                    <div className="mono mt-1 truncate text-[10px] text-blood">@{m.handle}</div>
                    <div className="mono mt-2 truncate text-[8px] tracked text-steel">{m.code}</div>
                  </div>
                  <span className="mono text-[10px] text-steel transition-colors group-hover:text-blood">→</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {m.domains.slice(0, 2).map((d) => (
                    <span key={d.slug} className="mono border border-line px-2 py-1 text-[8px] tracked-sm text-ash">
                      {d.label}
                    </span>
                  ))}
                </div>
                <div className="mono mt-auto flex gap-5 border-t border-line pt-3 text-[8px] tracked text-steel">
                  <span><span className="text-[12px] text-bone">{m.solvedFlags ?? 0}</span> FLAGS</span>
                  <span><span className="text-[12px] text-bone">{m.ctfsPlayed ?? 0}</span> CTFS</span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>

        <Reveal>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <span className="mono text-[9px] tracked text-steel">
              {active.length} ACTIVE · {members.length - active.length} RETIRED
            </span>
            <div className="flex gap-2">
              <Link href="/team" className="btn-signal btn-ghost">Official team record</Link>
              <Link href="/members" className="btn-signal">All members →</Link>
            </div>
          </div>
        </Reveal>
      </SectionFrame>

      {/* ============================ 03 EVIDENCE ============================ */}
      <SectionFrame
        id="evidence"
        index="03"
        label="Ranked by evidence, not vibes"
        title={<>Every claim on this page can be checked.</>}
        description="No decorative score bars. This table lists recorded solves, first bloods, published achievements and public work — all verifiable through member profiles and competition results."
      >
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <Reveal>
            <div className="border border-line bg-panel/40 p-6">
              <div className="mono text-[9px] tracked text-steel">TEAM EVIDENCE</div>
              <div className="mt-5 space-y-5">
                {[
                  ["FLAGS SOLVED", evidence.solved],
                  ["CTF ENTRIES", evidence.ctfs],
                  ["FIRST BLOODS", evidence.bloods],
                  ["PUBLIC EVENTS", evidence.events],
                  ["PODIUM FINISHES", evidence.podium],
                ].map(([k, v]) => (
                  <div key={String(k)} className="flex items-end justify-between border-b border-line pb-3 last:border-0">
                    <span className="mono text-[8px] tracked text-steel">{k}</span>
                    <span className="condensed text-[24px] leading-none text-bone">
                      <Counter value={Number(v)} />
                    </span>
                  </div>
                ))}
              </div>
              <p className="mono mt-5 text-[8px] leading-relaxed tracked text-steel">
                RECORDED BY THE TEAM. INDIVIDUAL BREAKDOWNS ARE PUBLIC ON EACH
                MEMBER PROFILE.
              </p>
            </div>
          </Reveal>

          <Reveal delay={80}>
            <div className="overflow-x-auto border border-line">
              <table className="w-full min-w-[620px] border-collapse">
                <thead>
                  <tr className="mono border-b border-line text-left text-[8px] tracked text-steel">
                    <th className="px-4 py-3 font-normal">MEMBER</th>
                    <th className="px-4 py-3 text-right font-normal">SOLVED</th>
                    <th className="px-4 py-3 text-right font-normal">FIRST BLOODS</th>
                    <th className="px-4 py-3 text-right font-normal">ACHIEVEMENTS</th>
                    <th className="px-4 py-3 text-right font-normal">PUBLIC LINKS</th>
                  </tr>
                </thead>
                <tbody>
                  {credible.map((m) => (
                    <tr key={m.code} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-3">
                        <Link href={`/members/${encodeURIComponent(m.code)}`} className="group flex items-center gap-3">
                          <Avatar member={m} className="h-9 w-9 shrink-0" />
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] text-bone group-hover:text-white">
                              {m.realName}
                            </span>
                            <span className="mono block truncate text-[8px] tracked text-steel">
                              @{m.handle} · {m.domains[0]?.label ?? "GENERALIST"}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="mono tnum px-4 py-3 text-right text-[12px] text-bone">{m.solvedFlags ?? 0}</td>
                      <td className="mono tnum px-4 py-3 text-right text-[12px] text-ash">{m.firstBloods ?? 0}</td>
                      <td className="mono tnum px-4 py-3 text-right text-[12px] text-ash">{m.achievements}</td>
                      <td className="mono tnum px-4 py-3 text-right text-[12px] text-blood">{m.links}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mono flex items-center justify-between border-t border-line px-4 py-3 text-[8px] tracked text-steel">
                <span>EVIDENCE SOURCE: MEMBER RECORDS + PUBLIC PROFILES</span>
                <Link href="/members" className="text-blood hover:underline">OPEN ROSTER →</Link>
              </div>
            </div>
          </Reveal>
        </div>
      </SectionFrame>

      {/* ============================ 04 COMPETITIONS ============================ */}
      <SectionFrame
        id="competitions"
        index="04"
        label="Competitions"
        title={<>Competitions we have competed in.</>}
        description="Recorded results from the events the team competed in. Verified results, unverified historical figures and participation-only entries are labelled separately."
        className="border-y border-line/70 bg-panel/25"
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {competitions.slice(0, 6).map((c, i) => (
            <Reveal key={c.id} delay={i * 50}>
              <CompetitionCard competition={c} />
            </Reveal>
          ))}
        </div>
        {competitions.length === 0 && (
          <div className="mono border border-dashed border-line px-6 py-14 text-center text-[10px] tracked text-steel">
            NO COMPETITION RECORDS PUBLISHED YET.
          </div>
        )}
        <Reveal>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <span className="mono text-[9px] tracked text-steel">
              SCORES ARE COMPETITION-SPECIFIC — POINTS AND TRP ARE NEVER COMBINED.
            </span>
            <div className="flex gap-2">
              <Link href="/performance" className="btn-signal btn-ghost">Performance</Link>
              <Link href="/competitions" className="btn-signal">All competitions →</Link>
            </div>
          </div>
        </Reveal>
      </SectionFrame>

      {/* ============================ 05 METHOD ============================ */}
      <SectionFrame
        id="method"
        index="05"
        label="The Method"
        title={<>Five stages between confusion and flag.</>}
        description={settings.sections.methodIntro}
      >
        <div className="grid gap-px border border-line bg-line lg:grid-cols-5">
          {METHOD.map((m, i) => (
            <Reveal key={m.n} delay={i * 50}>
              <div className="h-full bg-coal p-5">
                <div className="mono flex items-center justify-between text-[9px]">
                  <span className="text-blood">{m.n}</span>
                  <span className="h-1.5 w-1.5 border border-line" />
                </div>
                <h3 className="mt-6 text-[15px] font-semibold text-bone">{m.title}</h3>
                <p className="mt-3 text-[12px] leading-[1.8] text-ash">{m.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </SectionFrame>

      {/* ============================ 06 ARCHIVE ============================ */}
      <SectionFrame
        id="archive"
        index="06"
        label="The Archive"
        title={<>Writeups, indexed and searchable.</>}
        description="Category, difficulty, platform, author — and the exact idea that unlocked the challenge."
        className="border-y border-line/70 bg-panel/25"
      >
        <Reveal>
          <ArchiveExplorer limit={5} embedded />
        </Reveal>
        <Reveal>
          <div className="mt-5 flex justify-end">
            <Link href="/archive" className="btn-signal btn-ghost">Full archive →</Link>
          </div>
        </Reveal>
      </SectionFrame>

      {/* ============================ 07 JOIN ============================ */}
      <section id="join" className="relative py-20 sm:py-24">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8">
          <Reveal>
            <div className="grid gap-8 border border-line bg-coal p-7 sm:p-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
              <div>
                <SectionTag>Join the crew</SectionTag>
                <h2 className="mt-4 max-w-[520px] text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold leading-[1.1] text-bone">
                  Bring a challenge.
                  <br />
                  <span className="text-blood">Not a CV.</span>
                </h2>
                <p className="mt-5 max-w-[500px] text-[14px] leading-[1.85] text-ash">
                  {settings.branding.ctaDescription}
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link href="/join" className="btn-signal">Apply to join →</Link>
                  <Link href="/engine" className="btn-signal btn-ghost">Try the guess engine</Link>
                </div>
              </div>
              <div className="border border-line bg-ink/50 p-6">
                <div className="mono text-[9px] tracked text-steel">WHAT WE ASK FOR</div>
                <ul className="mt-4 space-y-3 text-[13px] leading-relaxed text-ash">
                  {[
                    "A real handle and a couple of domains you actually enjoy.",
                    "Any public work — writeups, repositories, research.",
                    "Two honest paragraphs about why you are here.",
                  ].map((line) => (
                    <li key={line} className="flex gap-3">
                      <span className="mono text-blood">—</span>
                      {line}
                    </li>
                  ))}
                </ul>
                <div className="mono mt-6 border-t border-line pt-4 text-[8px] tracked text-steel">
                  APPLICATIONS REVIEWED BY THE CORE TEAM · RESPONSE WITHIN 14 DAYS
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

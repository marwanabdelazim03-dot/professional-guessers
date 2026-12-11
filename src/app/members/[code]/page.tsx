import { visibleOnly } from "@/lib/visibility";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar, IdCard } from "@/components/IdCard";
import { Counter, Reveal } from "@/components/ui";
import { listCompetitionViews, contributionPercent } from "@/lib/competitions";
import { getMemberProfile, listMemberCards } from "@/lib/members";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const member = await visibleOnly(getMemberProfile(decodeURIComponent(code)));
  return {
    title: member ? `${member.realName} (@${member.handle})` : "Member not found",
    description: member
      ? `${member.realName} — ${member.domains.map((d) => d.label).join(", ") || member.role} at Professional Guessers.`
      : "Unknown member.",
  };
}

const monthYear = (iso?: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" }).toUpperCase();
};

const LINK_ICON: Record<string, string> = {
  SOCIAL: "◈",
  CODE: "⌘",
  WRITEUPS: "▤",
  RESEARCH: "◉",
  PROJECT: "◆",
  OTHER: "→",
};

export default async function MemberProfilePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const member = await visibleOnly(getMemberProfile(decodeURIComponent(code)));
  if (!member) notFound();

  const [all, competitions] = await Promise.all([
    listMemberCards(),
    listCompetitionViews({ publicOnly: true }),
  ]);
  const participation = competitions
    .map((c) => ({ c, r: c.results.find((x) => x.handle === member.handle) }))
    .filter((x): x is { c: (typeof competitions)[number]; r: NonNullable<typeof x.r> } => Boolean(x.r));
  const hasRecordedStats =
    (member.solvedFlags ?? 0) > 0 ||
    (member.totalPoints ?? 0) > 0 ||
    (member.ctfsPlayed ?? 0) > 0 ||
    (member.firstBloods ?? 0) > 0;
  const others = all.filter((m) => m.code !== member.code).slice(0, 3);
  const retired = member.status === "retired";

  const links = [
    ...(member.github
      ? [{ id: -1, label: "GitHub", category: "CODE", url: member.github }]
      : []),
    ...(member.linkedin
      ? [{ id: -2, label: "LinkedIn", category: "SOCIAL", url: member.linkedin }]
      : []),
    ...(member.writeupsUrl
      ? [{ id: -3, label: "Writeups", category: "WRITEUPS", url: member.writeupsUrl }]
      : []),
    ...member.links.map((l) => ({
      id: l.id,
      label: l.label,
      category: l.category,
      url: l.url,
    })),
  ];

  return (
    <div className="relative">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[320px] grid-lines opacity-40" />

      <div className="relative mx-auto max-w-[1360px] px-5 pb-16 pt-[110px] sm:px-8 sm:pt-[130px]">
        <div className="mono mb-8 flex flex-wrap items-center gap-3 text-[9px] tracked text-steel">
          <Link href="/" className="hover:text-blood">HOME</Link>
          <span className="text-blood">/</span>
          <Link href="/members" className="hover:text-blood">MEMBERS</Link>
          <span className="text-blood">/</span>
          <span className="text-ash">{member.code}</span>
        </div>

        {/* identity header */}
        <Reveal>
          <div className="flex flex-col gap-8 border-b border-line pb-10 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
              <Avatar
                member={member}
                className="h-24 w-24 shrink-0 border-2 border-line sm:h-28 sm:w-28"
              />
              <div>
                <div className="mono flex flex-wrap items-center gap-3 text-[9px] tracked">
                  <span
                    className={`flex items-center gap-2 border px-2 py-1 ${
                      retired ? "border-line text-ash" : "border-signal/40 text-signal"
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: retired ? "#9ca3ad" : "#8fe3a2" }}
                    />
                    {retired ? "RETIRED LEGEND" : "ACTIVE PLAYER"}
                  </span>
                  <span className="text-steel">{member.code}</span>
                  {member.coreTeam && (
                    <span className="border border-blood/40 px-2 py-1 text-blood">CORE TEAM</span>
                  )}
                </div>
                <h1 className="mt-4 text-[clamp(2rem,4.4vw,3.2rem)] font-semibold leading-[1.05] text-bone">
                  {member.realName}
                </h1>
                <div className="mono mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px]">
                  <span className="text-blood">@{member.handle}</span>
                  <span className="text-steel">{member.position ?? member.role}</span>
                  <span className="text-steel">{member.location || member.affiliation || "CAIRO, EG"}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link href={`/members/${encodeURIComponent(member.code)}/badge`} className="btn-signal btn-ghost">
                PRINTABLE ID
              </Link>
              <Link href={`/verify?code=${encodeURIComponent(member.code)}`} className="btn-signal">
                VERIFY ID
              </Link>
            </div>
          </div>
        </Reveal>

        {/* domains */}
        <Reveal delay={60}>
          <div className="mt-8 flex flex-wrap items-center gap-2">
            <span className="mono mr-2 text-[9px] tracked text-steel">DOMAINS</span>
            {member.domains.length > 0 ? (
              member.domains.map((d) => (
                <Link
                  key={d.slug}
                  href={`/members?domain=${d.slug}`}
                  className="mono border border-blood/35 bg-blood/[0.06] px-3 py-1.5 text-[9px] tracked-sm text-hot transition-colors hover:bg-blood/15"
                >
                  {d.label}
                </Link>
              ))
            ) : (
              <span className="mono text-[10px] text-steel">NOT ASSIGNED YET</span>
            )}
            <span className="mono ml-auto text-[9px] tracked text-steel">
              MEMBER SINCE {monthYear(member.joinedAt)}
            </span>
          </div>
        </Reveal>

        <div className="mt-10 grid gap-8 lg:grid-cols-[380px_minmax(0,1fr)]">
          {/* digital ID */}
          <Reveal>
            <div className="lg:sticky lg:top-24">
              <div className="mono mb-3 flex items-center justify-between text-[9px] tracked text-steel">
                <span>DIGITAL MEMBERSHIP ID</span>
                <span className="text-blood">PG://ID</span>
              </div>
              <IdCard member={member} headingLevel={2} />
              <div className="mono mt-3 flex items-center justify-between border border-line bg-panel/40 px-3 py-2.5 text-[8px] tracked text-steel">
                <span>PHYSICAL BADGE AVAILABLE</span>
                <Link
                  href={`/members/${encodeURIComponent(member.code)}/badge`}
                  className="text-blood hover:underline"
                >
                  OPEN PRINT VIEW →
                </Link>
              </div>
            </div>
          </Reveal>

          <div className="space-y-8">
            {/* record */}
            <Reveal delay={80}>
              <section className="border border-line bg-coal p-6 sm:p-7">
                <div className="mono text-[9px] tracked text-blood">SERVICE RECORD</div>
                {!hasRecordedStats && (
                  <p className="mono mt-3 border-l-2 border-line pl-3 text-[9px] leading-relaxed tracked text-steel">
                    NO AGGREGATE STATISTICS HAVE BEEN RECORDED FOR THIS MEMBER.
                    VALUES BELOW ARE PLACEHOLDERS, NOT ESTIMATES.
                  </p>
                )}
                <p className="mt-4 max-w-[640px] text-[15px] leading-[1.85] text-ash">
                  {member.bio || "This member has not published a biography yet."}
                </p>
                <div className="mt-6 grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
                  {[
                    { k: "SOLVED FLAGS", v: member.solvedFlags ?? 0 },
                    { k: "TOTAL POINTS", v: member.totalPoints ?? 0 },
                    { k: "CTFS PLAYED", v: member.ctfsPlayed ?? 0 },
                    { k: "FIRST BLOODS", v: member.firstBloods ?? 0 },
                  ].map((s) => (
                    <div key={s.k} className="bg-coal px-4 py-5">
                      <div className="condensed text-[28px] leading-none text-bone">
                        <Counter value={s.v} />
                      </div>
                      <div className="mono mt-2 text-[7px] tracked text-steel">{s.k}</div>
                    </div>
                  ))}
                </div>
              </section>
            </Reveal>

            {/* achievements */}
            <Reveal delay={100}>
              <section>
                <div className="mb-4 flex items-baseline justify-between border-b border-line pb-3">
                  <h2 className="text-[15px] font-semibold text-bone">Achievements &amp; contributions</h2>
                  <span className="mono text-[8px] tracked text-steel">
                    {member.achievements.length} RECORDS
                  </span>
                </div>
                {member.achievements.length === 0 ? (
                  <p className="mono text-[10px] leading-relaxed tracked text-steel">
                    NO PUBLIC ACHIEVEMENTS RECORDED YET.
                  </p>
                ) : (
                  <ol className="divide-y divide-line border-y border-line">
                    {member.achievements.map((a) => (
                      <li key={a.id} className="flex gap-4 py-4">
                        <span className="mono mt-0.5 w-[58px] shrink-0 text-[8px] tracked text-steel">
                          {a.year || "—"}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13px] text-bone">{a.title}</span>
                            <span className="mono border border-line px-1.5 py-0.5 text-[7px] tracked text-ash">
                              {a.kind}
                            </span>
                          </div>
                          {a.detail && (
                            <p className="mt-1.5 text-[12px] leading-relaxed text-ash">{a.detail}</p>
                          )}
                          {a.evidenceUrl && (
                            <a
                              href={a.evidenceUrl}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="mono mt-1.5 inline-block text-[8px] tracked text-blood hover:underline"
                            >
                              EVIDENCE →
                            </a>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </Reveal>

            {/* links */}
            <Reveal delay={120}>
              <section>
                <div className="mb-4 flex items-baseline justify-between border-b border-line pb-3">
                  <h2 className="text-[15px] font-semibold text-bone">Public work &amp; links</h2>
                  <span className="mono text-[8px] tracked text-steel">
                    {links.length} LINKS
                  </span>
                </div>
                {links.length === 0 ? (
                  <p className="mono text-[10px] leading-relaxed tracked text-steel">
                    THIS MEMBER HAS NOT PUBLISHED EXTERNAL LINKS YET.
                  </p>
                ) : (
                  <div className="grid gap-px border border-line bg-line sm:grid-cols-2">
                    {links.map((l) => {
                      const external = l.url.startsWith("http");
                      const content = (
                        <>
                          <span className="mono w-4 shrink-0 text-blood">
                            {LINK_ICON[l.category] ?? "→"}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] text-bone">{l.label}</span>
                            <span className="mono block truncate text-[8px] tracked text-steel">
                              {l.category} · {external ? new URL(l.url).hostname : l.url}
                            </span>
                          </span>
                          <span className="mono shrink-0 text-[10px] text-steel">↗</span>
                        </>
                      );
                      return external ? (
                        <a
                          key={`${l.category}-${l.id}-${l.label}`}
                          href={l.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="flex items-center gap-3 bg-coal p-4 transition-colors hover:bg-panel"
                        >
                          {content}
                        </a>
                      ) : (
                        <Link
                          key={`${l.category}-${l.id}-${l.label}`}
                          href={l.url || "/archive"}
                          className="flex items-center gap-3 bg-coal p-4 transition-colors hover:bg-panel"
                        >
                          {content}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            </Reveal>

            {/* competition participation */}
            <Reveal delay={140}>
              <section>
                <div className="mb-4 flex items-baseline justify-between border-b border-line pb-3">
                  <h2 className="text-[15px] font-semibold text-bone">Competition participation</h2>
                  <span className="mono text-[8px] tracked text-steel">
                    {participation.length} RECORDED ENTRIES
                  </span>
                </div>
                {participation.length === 0 ? (
                  <p className="mono text-[10px] leading-relaxed tracked text-steel">
                    NO INDIVIDUAL COMPETITION RESULTS RECORDED FOR THIS MEMBER YET.
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-line">
                    <table className="w-full min-w-[560px] border-collapse">
                      <thead>
                        <tr className="mono border-b border-line text-left text-[8px] tracked text-steel">
                          <th className="px-4 py-2.5 font-normal">COMPETITION</th>
                          <th className="px-4 py-2.5 font-normal">SCORE</th>
                          <th className="px-4 py-2.5 font-normal">SOLVED</th>
                          <th className="px-4 py-2.5 font-normal">SHARE</th>
                          <th className="px-4 py-2.5 font-normal">STATUS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {participation.map(({ c, r }) => {
                          const share = contributionPercent(c, r);
                          return (
                            <tr key={c.id} className="border-b border-line/70 last:border-0">
                              <td className="px-4 py-3 text-[12px] text-bone">
                                <Link href={`/competitions/${c.slug ?? c.id}`} className="hover:text-white">
                                  {c.name}
                                </Link>
                              </td>
                              <td className="mono px-4 py-3 text-[10px] text-ash">
                                {r.score ? `${r.score} ${c.scoreUnit}` : "NOT RECORDED"}
                              </td>
                              <td className="mono px-4 py-3 text-[10px] text-ash">
                                {r.solved != null ? r.solved : "NOT RECORDED"}
                              </td>
                              <td className="mono px-4 py-3 text-[10px] text-ash">
                                {share != null ? `${share}%` : "N/A"}
                              </td>
                              <td className="px-4 py-3">
                                <span className={`mono border px-1.5 py-0.5 text-[7px] tracked ${r.verified ? "border-signal/40 text-signal" : "border-line text-steel"}`}>
                                  {r.verified ? "VERIFIED" : "UNVERIFIED"}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="mono mt-3 text-[8px] leading-relaxed tracked text-steel">
                  CONTRIBUTION SHARE IS ONLY SHOWN WHEN INDIVIDUAL AND TEAM SCORES
                  USE THE SAME UNIT.
                </p>
              </section>
            </Reveal>
          </div>
        </div>

        {others.length > 0 && (
          <div className="mt-16">
            <div className="flex items-end justify-between border-b border-line pb-4">
              <h2 className="text-[15px] font-semibold text-bone">More members</h2>
              <Link href="/members" className="mono text-[9px] tracked text-steel hover:text-blood">
                FULL ROSTER →
              </Link>
            </div>
            <div className="mt-5 grid gap-px border border-line bg-line sm:grid-cols-3">
              {others.map((m) => (
                <Link
                  key={m.code}
                  href={`/members/${encodeURIComponent(m.code)}`}
                  className="group flex items-center gap-3 bg-coal p-4 transition-colors hover:bg-panel"
                >
                  <Avatar member={m} className="h-12 w-12 shrink-0" />
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] text-bone">{m.realName}</span>
                    <span className="mono block truncate text-[9px] text-blood">@{m.handle}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

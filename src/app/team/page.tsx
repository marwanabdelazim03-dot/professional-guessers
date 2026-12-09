import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/IdCard";
import { PageHeader } from "@/components/PageHeader";
import { Counter, Reveal } from "@/components/ui";
import { coreTeam } from "@/lib/members";
import { getTeamProfile } from "@/lib/site";
import { teamDashboard } from "@/lib/competitions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "The Team",
  description:
    "Professional Guessers — the first CTF team established at Sohag National University. Captain, core team, focus areas and development strategy.",
};

export default async function TeamPage() {
  const [team, members, dashboard] = await Promise.all([
    getTeamProfile(),
    coreTeam(),
    teamDashboard(),
  ]);
  const captain = members.find((m) => m.handle === team.captainHandle);

  return (
    <>
      <PageHeader
        code="02"
        label="Official team record"
        title={<>Professional Guessers.</>}
        description={team.summary}
        meta={[team.type, "SOHAG NATIONAL UNIVERSITY", "EGYPT"]}
      />

      <div className="mx-auto max-w-[1360px] px-5 py-12 sm:px-8">
        {/* identity card */}
        <Reveal>
          <div className="grid gap-px border border-line bg-line lg:grid-cols-[1.2fr_1fr]">
            <div className="bg-coal p-6 sm:p-8">
              <div className="mono text-[9px] tracked text-blood">TEAM IDENTITY</div>
              <dl className="mt-5 divide-y divide-line">
                {[
                  ["Team name", team.name],
                  ["Team captain", `${team.captain} — @${team.captainHandle}`],
                  ["Position", team.position],
                  ["University", team.university],
                  ["Faculty", team.faculty],
                  ["Team status", team.status],
                  ["Team type", team.type],
                ].map(([k, v]) => (
                  <div key={k} className="flex flex-col gap-1 py-3 sm:flex-row sm:gap-6">
                    <dt className="mono w-[150px] shrink-0 text-[9px] tracked text-steel">
                      {k.toUpperCase()}
                    </dt>
                    <dd className="text-[13px] leading-relaxed text-bone">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="bg-coal p-6 sm:p-8">
              <div className="mono text-[9px] tracked text-blood">AT A GLANCE</div>
              <div className="mt-5 grid grid-cols-2 gap-px border border-line bg-line">
                {[
                  ["CORE MEMBERS", dashboard.coreMembers],
                  ["COMPETITIONS", dashboard.competitions],
                  ["VERIFIED RESULTS", dashboard.verified],
                  ["QUALIFICATIONS", dashboard.qualifications],
                ].map(([k, v]) => (
                  <div key={String(k)} className="bg-coal px-4 py-5">
                    <div className="condensed text-[28px] leading-none text-bone">
                      <Counter value={Number(v)} />
                    </div>
                    <div className="mono mt-2 text-[7px] tracked text-steel">{k}</div>
                  </div>
                ))}
              </div>
              {captain && (
                <Link
                  href={`/members/${encodeURIComponent(captain.code)}`}
                  className="mt-5 flex items-center gap-3 border border-line p-3 transition-colors hover:border-blood/50"
                >
                  <Avatar member={captain} className="h-11 w-11 shrink-0" />
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] text-bone">{captain.realName}</span>
                    <span className="mono block text-[9px] text-blood">@{captain.handle}</span>
                  </span>
                  <span className="mono ml-auto text-[10px] text-steel">→</span>
                </Link>
              )}
            </div>
          </div>
        </Reveal>

        {/* core team */}
        <Reveal>
          <div className="mt-12">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
              <h2 className="text-[17px] font-semibold text-bone">Core team members</h2>
              <span className="mono text-[8px] tracked text-steel">
                {members.length} RECORDED · TARGET CORE SIZE {team.strategy.coreSize}
              </span>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {members.map((m) => (
                <Link
                  key={m.code}
                  href={`/members/${encodeURIComponent(m.code)}`}
                  className="group flex h-full flex-col border border-line bg-coal p-5 transition-colors hover:border-blood/50"
                >
                  <Avatar member={m} className="h-14 w-14" />
                  <div className="mt-4 text-[14px] font-semibold text-bone">{m.realName}</div>
                  <div className="mono mt-1 text-[10px] text-blood">@{m.handle}</div>
                  <div className="mono mt-3 text-[8px] tracked text-steel">
                    {m.position ?? m.role}
                  </div>
                  {m.domains.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1">
                      {m.domains.slice(0, 2).map((d) => (
                        <span key={d.slug} className="mono border border-line px-1.5 py-0.5 text-[7px] tracked text-ash">
                          {d.label}
                        </span>
                      ))}
                    </div>
                  )}
                </Link>
              ))}
            </div>
            <p className="mono mt-4 text-[8px] leading-relaxed tracked text-steel">
              INDIVIDUAL BIOGRAPHIES AND STATISTICS ARE ONLY SHOWN WHERE THEY HAVE
              BEEN RECORDED. NOTHING IS INVENTED FOR MEMBERS WITHOUT DATA.
            </p>
          </div>
        </Reveal>

        {/* focus + strategy */}
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <Reveal>
            <div className="h-full border border-line bg-coal p-6">
              <div className="mono text-[9px] tracked text-blood">TECHNICAL FOCUS AREAS</div>
              <div className="mt-4 flex flex-wrap gap-2">
                {team.focusAreas.map((f) => (
                  <span key={f} className="mono border border-blood/30 bg-blood/[0.05] px-3 py-1.5 text-[9px] tracked-sm text-hot">
                    {f}
                  </span>
                ))}
              </div>
              <p className="mono mt-4 text-[8px] leading-relaxed tracked text-steel">
                THESE ARE TEAM FOCUS AREAS — NOT VERIFIED INDIVIDUAL SPECIALISATIONS.
              </p>
            </div>
          </Reveal>

          <Reveal delay={60}>
            <div className="h-full border border-line bg-coal p-6">
              <div className="mono text-[9px] tracked text-blood">DEVELOPMENT STRATEGY</div>
              <ul className="mt-4 space-y-3 text-[13px] leading-relaxed text-ash">
                <li className="flex gap-3">
                  <span className="mono text-blood">—</span>
                  Core competitive team: {team.strategy.coreSize} members.
                </li>
                <li className="flex gap-3">
                  <span className="mono text-blood">—</span>
                  Extended team: {team.strategy.extended}
                </li>
                {team.strategy.goals.map((g) => (
                  <li key={g} className="flex gap-3">
                    <span className="mono text-blood">—</span>
                    {g}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>

        {/* presence */}
        <Reveal>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="border border-line bg-coal p-6">
              <div className="mono text-[9px] tracked text-blood">COMMUNITY PRESENCE</div>
              <div className="mt-4 flex flex-wrap gap-2">
                {team.presence.map((p) => (
                  <span key={p} className="mono border border-line px-3 py-1.5 text-[9px] tracked-sm text-ash">
                    {p}
                  </span>
                ))}
              </div>
              <div className="mono mt-5 text-[8px] tracked text-steel">LINKEDIN IS USED FOR</div>
              <ul className="mt-2 space-y-1.5 text-[12px] text-ash">
                {team.linkedinPurpose.map((p) => (
                  <li key={p}>· {p}</li>
                ))}
              </ul>
            </div>

            <div className="border border-line bg-coal p-6">
              <div className="mono text-[9px] tracked text-blood">AMBASSADOR INITIATIVE</div>
              <div className="mt-3 text-[14px] text-bone">{team.ambassador.program}</div>
              <div className="mono mt-1 text-[10px] text-steel">@{team.ambassador.holder}</div>
              <p className="mt-4 text-[13px] leading-[1.85] text-ash">
                {team.ambassador.contribution}
              </p>
            </div>
          </div>
        </Reveal>

        <Reveal>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/competitions" className="btn-signal">Competition history →</Link>
            <Link href="/performance" className="btn-signal btn-ghost">Performance dashboard</Link>
            <Link href="/members" className="btn-signal btn-ghost">Full roster</Link>
          </div>
        </Reveal>
      </div>
    </>
  );
}

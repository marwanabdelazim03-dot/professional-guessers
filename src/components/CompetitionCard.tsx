import Link from "next/link";
import { percentile, solveRate, type CompetitionView } from "@/lib/competitions";

export const VERIFICATION_STYLE: Record<string, { label: string; cls: string }> = {
  VERIFIED: { label: "VERIFIED", cls: "border-signal/40 text-signal" },
  UNVERIFIED: { label: "UNVERIFIED", cls: "border-amber/40 text-amber" },
  PARTICIPATION: { label: "PARTICIPATION ONLY", cls: "border-line text-ash" },
};

export function VerificationBadge({ value }: { value: string }) {
  const v = VERIFICATION_STYLE[value] ?? VERIFICATION_STYLE.UNVERIFIED;
  return (
    <span className={`mono border px-2 py-0.5 text-[7px] tracked ${v.cls}`}>
      {v.label}
    </span>
  );
}

export function CompetitionCard({
  competition: c,
  headingLevel = 3,
}: {
  competition: CompetitionView;
  /** Use 2 when the card list sits directly under the page title (h1). */
  headingLevel?: 2 | 3;
}) {
  const rate = solveRate(c);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const pct = percentile(c);
  const href = `/competitions/${c.slug ?? c.id}`;
  const hasStats = c.teamScore != null || c.solvedCount != null || c.placement;

  return (
    <article className="flex h-full flex-col border border-line bg-coal transition-colors hover:border-blood/40">
      <div className="flex items-start justify-between gap-3 border-b border-line p-4">
        <div className="min-w-0">
          <div className="mono flex flex-wrap items-center gap-2 text-[8px] tracked text-steel">
            <span className="text-blood">{c.year}</span>
            {c.organizer && <span>· {c.organizer}</span>}
          </div>
          <Heading className="mt-1.5 text-[15px] font-semibold leading-snug text-bone">
            <Link href={href} className="hover:text-white">{c.name}</Link>
          </Heading>
          {c.competitionType && (
            <div className="mono mt-1 text-[8px] tracked text-steel">
              {c.competitionType.toUpperCase()}
            </div>
          )}
        </div>
        <VerificationBadge value={c.verification} />
      </div>

      <div className="grid grid-cols-3 gap-px border-b border-line bg-line">
        {[
          ["RANK", c.placement ? `#${c.placement}` : "—"],
          ["SCORE", c.teamScore ? `${c.teamScore}` : "—"],
          ["SOLVED", c.solvedCount != null ? String(c.solvedCount) : "—"],
        ].map(([k, v]) => (
          <div key={k} className="bg-coal px-3 py-3">
            <div className="mono tnum text-[14px] text-bone">{v}</div>
            <div className="mono mt-1 text-[7px] tracked text-steel">
              {k}
              {k === "SCORE" && c.teamScore ? ` (${c.scoreUnit})` : ""}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-1 flex-col p-4">
        {!hasStats && (
          <p className="mono text-[9px] leading-relaxed tracked text-steel">
            PARTICIPATION RECORDED — STATISTICS NOT YET AVAILABLE.
          </p>
        )}
        {c.achievement && (
          <p className="text-[12px] leading-relaxed text-ash">{c.achievement}</p>
        )}
        <div className="mono mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[8px] tracked text-steel">
          {rate != null && <span>SOLVE RATE {rate}%</span>}
          {pct != null && <span>TOP {pct}%</span>}
          {c.totalChallenges != null && <span>{c.solvedCount ?? 0}/{c.totalChallenges} CHALLENGES</span>}
          {c.participatingTeams != null && <span>{c.participatingTeams} TEAMS</span>}
          {c.durationHours != null && <span>{c.durationHours}H</span>}
        </div>
        {c.verification === "UNVERIFIED" && c.verificationNote && (
          <p className="mono mt-3 border-l-2 border-amber/50 pl-3 text-[8px] leading-relaxed text-amber/90">
            {c.verificationNote}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <Link href={href} className="mono text-[9px] tracked text-blood hover:underline">
            FULL RECORD →
          </Link>
          {c.resultsUrl && (
            <a
              href={c.resultsUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="mono text-[8px] tracked text-steel hover:text-bone"
            >
              OFFICIAL RESULTS ↗
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

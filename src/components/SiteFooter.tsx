import Link from "next/link";
import { EgyptMap } from "./EgyptMap";

const COLUMNS = [
  {
    title: "NAVIGATION",
    links: [
      { href: "/#brief", label: "The Brief" },
      { href: "/#crew", label: "The Crew" },
      { href: "/members", label: "Roster" },
      { href: "/archive", label: "Archive" },
      { href: "/competitions", label: "Competitions" },
      { href: "/performance", label: "Performance" },
      { href: "/team", label: "Team record" },
    ],
  },
  {
    title: "OPERATIONS",
    links: [
      { href: "/engine", label: "Guess Engine" },
      { href: "/verify", label: "Verify credential" },
      { href: "/join", label: "Apply to join" },
      { href: "/login", label: "Sign in" },
      { href: "/admin", label: "Admin console" },
      { href: "/#method", label: "Method" },
    ],
  },
  {
    title: "CHANNELS",
    links: [
      { href: "#", label: "Discord" },
      { href: "#", label: "GitHub" },
      { href: "#", label: "CTFtime" },
      { href: "#", label: "Writeups" },
    ],
  },
];

export function SiteFooter({ slogan }: { slogan: string }) {
  return (
    <footer className="relative overflow-hidden border-t border-line bg-coal/70">
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-50" />
      <div className="pointer-events-none absolute -left-40 -top-40 h-[480px] w-[480px] rounded-full bg-blood/[0.07] blur-[130px]" />

      <div className="relative mx-auto max-w-[1360px] px-5 py-16 sm:px-8 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_1fr_1fr_1fr_150px]">
          <div>
            <div className="case-tag mb-6">END OF TRANSMISSION</div>
            <p className="display text-[clamp(1.7rem,3vw,2.5rem)] leading-[1.05] text-bone">
              {slogan}
            </p>
            <p className="mt-5 max-w-[330px] text-[13px] leading-relaxed text-ash">
              An Egyptian CTF community built around curiosity, competition, and
              the art of solving what others can&apos;t.
            </p>
            <div className="mono mt-6 flex items-center gap-2 text-[9px] tracked text-steel">
              <span className="led" /> ALL SYSTEMS NOMINAL · EST. 2021
            </div>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title}>
              <div className="mono text-[9px] tracked text-blood">{col.title}</div>
              <ul className="mt-5 space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link
                      href={l.href}
                      className="link-underline text-[13px] text-ash transition-colors hover:text-bone"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="hidden lg:block">
            <EgyptMap className="h-[168px] w-full" />
          </div>
        </div>

        <div className="mono mt-14 flex flex-col gap-3 border-t border-line pt-6 text-[9px] tracked text-steel sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} PROFESSIONAL GUESSERS · CAIRO, EGYPT</span>
          <span className="flex gap-5">
            <span>PG-FORMAT: PG&#123;...&#125;</span>
            <span className="text-blood">SIGNAL: ACTIVE</span>
          </span>
        </div>
      </div>
    </footer>
  );
}

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const LINKS = [
  { href: "/team", label: "Team", code: "01" },
  { href: "/members", label: "Members", code: "02" },
  { href: "/competitions", label: "Competitions", code: "03" },
  { href: "/performance", label: "Performance", code: "04" },
  { href: "/archive", label: "Archive", code: "05" },
];

const COMMANDS = [
  ...LINKS,
  { href: "/engine", label: "Guess Engine", code: "06" },
  { href: "/verify", label: "Verify a credential", code: "07" },
  { href: "/join", label: "Join the crew", code: "08" },
  { href: "/login", label: "Sign in / register", code: "09" },
  { href: "/account", label: "My account", code: "10" },
  { href: "/admin", label: "Admin console", code: "11" },
];

function LogoMark({ path }: { path: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="leading-none">
        <span className="block text-[12px] font-bold tracking-[0.12em] text-bone">
          PROFESSIONAL
        </span>
        <span className="block text-[12px] font-bold tracking-[0.12em] text-blood">
          GUESSERS
        </span>
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={path}
      alt="Professional Guessers"
      width={120}
      height={50}
      onError={() => setFailed(true)}
      className="h-7 w-auto max-w-[104px] object-contain transition-opacity group-hover:opacity-75 sm:h-8 sm:max-w-[124px]"
    />
  );
}

export function SiteHeader({ logoPath }: { logoPath: string }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setPaletteOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "/" && !/INPUT|TEXTAREA/.test((e.target as HTMLElement)?.tagName)) ||
          ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        setPaletteOpen(true);
      }
      if (e.key === "Escape") {
        setPaletteOpen(false);
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (paletteOpen) setTimeout(() => inputRef.current?.focus(), 40);
    else setQuery("");
  }, [paletteOpen]);

  const commands = COMMANDS.filter((c) =>
    c.label.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-[80] transition-all duration-500 ${
          scrolled
            ? "border-b border-line/80 bg-ink/85 backdrop-blur-xl"
            : "border-b border-transparent"
        }`}
      >
        <div className="mx-auto flex h-[64px] max-w-[1360px] items-center gap-5 px-5 sm:px-8">
          <Link href="/" className="group flex shrink-0 items-center" aria-label="Professional Guessers — home">
            {/* The logo file is swappable via Admin → Page content → logo path.
                If the asset is missing, the wordmark fallback keeps the brand readable. */}
            <LogoMark path={logoPath} />
          </Link>

          <div className="mono hidden items-center gap-2 border-l border-line pl-5 text-[9px] tracked text-steel xl:flex">
            <span className="led" />
            CAIRO / EGYPT
          </div>

          <nav aria-label="Primary" className="ml-auto hidden items-center gap-1 lg:flex">
            {LINKS.slice(0, 5).map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="mono group relative px-2.5 py-2.5 text-[10px] tracked-sm text-ash transition-colors hover:text-bone"
              >
                {l.label}
                <span className="absolute inset-x-3 bottom-1 h-px origin-left scale-x-0 bg-blood transition-transform duration-300 group-hover:scale-x-100" />
              </Link>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open command palette"
            className="mono ml-auto hidden items-center gap-3 border border-line px-3 py-2 text-[9px] tracked text-steel transition-colors hover:border-blood/60 hover:text-bone lg:ml-2 lg:flex"
          >
            <span>⌘</span>
            <span className="w-20 text-left">QUICK JUMP</span>
            <span className="border border-line px-1.5 py-0.5 text-[8px]">/</span>
          </button>

          <Link href="/login" className="mono hidden border border-line px-3 py-2.5 text-[9px] tracked text-ash transition-colors hover:border-blood/50 hover:text-bone md:inline-flex">
            SIGN IN
          </Link>
          <Link href="/join" className="btn-signal hidden py-2.5 md:inline-flex">
            JOIN THE CREW <span aria-hidden>→</span>
          </Link>

          <button
            type="button"
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="flex h-9 w-9 flex-col items-center justify-center gap-[5px] border border-line lg:hidden"
          >
            <span className={`h-px w-4 bg-bone transition-transform ${menuOpen ? "translate-y-[6px] rotate-45" : ""}`} />
            <span className={`h-px w-4 bg-bone transition-opacity ${menuOpen ? "opacity-0" : ""}`} />
            <span className={`h-px w-4 bg-bone transition-transform ${menuOpen ? "-translate-y-[6px] -rotate-45" : ""}`} />
          </button>
        </div>

        <div className={`overflow-hidden border-t border-line/60 bg-coal/95 backdrop-blur-xl transition-[max-height] duration-500 lg:hidden ${menuOpen ? "max-h-[520px]" : "max-h-0"}`}>
          <ul className="grid gap-px bg-line/60 sm:grid-cols-2">
            {COMMANDS.map((l) => (
              <li key={l.href} className="bg-coal">
                <Link href={l.href} className="flex items-center gap-3 px-6 py-4">
                  <span className="mono text-[9px] text-blood">[{l.code}]</span>
                  <span className="text-[13px] text-bone">{l.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </header>

      {/* command palette */}
      {paletteOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-start justify-center bg-ink/85 px-4 pt-[14vh] backdrop-blur-md"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPaletteOpen(false);
          }}
        >
          <div className="hud-panel hud-corner w-full max-w-[560px] overflow-hidden shadow-[0_30px_100px_rgba(0,0,0,.8)]">
            <div className="mono flex items-center gap-3 border-b border-line px-5 py-4">
              <span className="text-blood">›</span>
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && commands[0]) {
                    router.push(commands[0].href);
                    setPaletteOpen(false);
                  }
                }}
                placeholder="jump to section…"
                className="w-full bg-transparent text-[12px] text-bone placeholder:text-steel focus:outline-none"
              />
              <span className="border border-line px-1.5 py-0.5 text-[8px] text-steel">ESC</span>
            </div>
            <ul className="max-h-[50vh] overflow-y-auto">
              {commands.map((c) => (
                <li key={c.href}>
                  <button
                    type="button"
                    onClick={() => {
                      router.push(c.href);
                      setPaletteOpen(false);
                    }}
                    className="flex w-full items-center gap-4 border-b border-line/50 px-5 py-3.5 text-left transition-colors hover:bg-blood/10"
                  >
                    <span className="mono text-[9px] text-blood">[{c.code}]</span>
                    <span className="text-[13px] text-bone">{c.label}</span>
                    <span className="mono ml-auto text-[9px] text-steel">↵</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="mono border-t border-line px-5 py-2.5 text-[8px] tracked text-steel">
              PG://COMMAND-PALETTE · TYPE TO FILTER
            </div>
          </div>
        </div>
      )}
    </>
  );
}

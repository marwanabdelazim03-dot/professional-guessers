"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const SECTIONS = [
  { id: "hero", label: "INTRO" },
  { id: "brief", label: "BRIEF" },
  { id: "crew", label: "MEMBERS" },
  { id: "evidence", label: "EVIDENCE" },
  { id: "competitions", label: "EVENTS" },
  { id: "method", label: "METHOD" },
  { id: "archive", label: "ARCHIVE" },
  { id: "join", label: "JOIN" },
];

export function ScrollRail() {
  const pathname = usePathname();
  const [active, setActive] = useState("hero");
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (pathname !== "/") return;
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? window.scrollY / max : 0);
      let current = "hero";
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.4) {
          current = s.id;
        }
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  if (pathname !== "/") return null;

  return (
    <nav aria-label="Page sections" className="pointer-events-none fixed right-5 top-1/2 z-40 hidden -translate-y-1/2 2xl:block">
      <div className="flex flex-col items-end gap-3">
        {SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="mono pointer-events-auto group flex items-center gap-2 text-[8px] tracked"
          >
            <span
              className={`transition-all duration-300 ${
                active === s.id
                  ? "w-8 text-blood opacity-100"
                  : "w-0 text-steel opacity-0 group-hover:w-6 group-hover:opacity-80"
              }`}
            >
              {s.label}
            </span>
            <span
              className={`h-1.5 w-1.5 border transition-all ${
                active === s.id
                  ? "rotate-45 border-blood bg-blood"
                  : "border-steel group-hover:border-bone"
              }`}
            />
          </a>
        ))}
        <div className="mt-2 h-16 w-px bg-line">
          <div
            className="w-full bg-blood transition-[height] duration-150"
            style={{ height: `${progress * 100}%` }}
          />
        </div>
      </div>
    </nav>
  );
}

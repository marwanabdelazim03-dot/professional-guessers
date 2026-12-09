"use client";

import { useMemo, useState } from "react";
import {
  CATEGORIES,
  WRITEUPS,
  type Category,
  type Writeup,
} from "@/lib/archive";

const DIFFICULTY_STYLE: Record<Writeup["difficulty"], string> = {
  EASY: "text-signal",
  MEDIUM: "text-bone",
  HARD: "text-amber",
  INSANE: "text-hot",
};

const CATEGORY_GLYPH: Record<Category, string> = {
  WEB: "◇",
  PWN: "◆",
  REV: "⌁",
  CRYPTO: "§",
  FORENSICS: "⊕",
  RECON: "◈",
};

export function ArchiveExplorer({
  limit,
  embedded = false,
  initialQuery = "",
}: {
  limit?: number;
  embedded?: boolean;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<Category | "ALL">("ALL");
  const [openId, setOpenId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = WRITEUPS.filter((w) => {
      const matchCategory = category === "ALL" || w.category === category;
      const matchQuery =
        !needle ||
        [w.title, w.category, w.platform, w.event, w.author, ...w.tags]
          .join(" ")
          .toLowerCase()
          .includes(needle);
      return matchCategory && matchQuery;
    });
    return limit ? rows.slice(0, limit) : rows;
  }, [query, category, limit]);

  return (
    <div>
      {/* search + filters as a single instrument bar */}
      <div className="hud-panel flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
        <label className="flex flex-1 items-center gap-3 border border-line/70 bg-ink/60 px-4 py-3 focus-within:border-blood/60 lg:max-w-[420px]">
          <span className="mono text-xs text-blood">/</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="search writeups, tags, authors…"
            aria-label="Search writeups"
            className="w-full bg-transparent mono text-[11px] text-bone placeholder:text-steel focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mono text-[9px] text-steel hover:text-blood"
            >
              CLR
            </button>
          )}
        </label>

        <div className="flex flex-wrap gap-1.5">
          {(["ALL", ...CATEGORIES] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`tag-chip transition-colors ${
                category === c ? "is-hot" : "hover:border-blood/50"
              }`}
            >
              {c !== "ALL" && (
                <span className="mr-1.5 text-[11px]">{CATEGORY_GLYPH[c]}</span>
              )}
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* log table */}
      <div className="mt-5 border border-line/80 bg-ink/40 backdrop-blur-sm">
        <div className="mono hidden grid-cols-[70px_1fr_110px_100px_80px_30px] gap-4 border-b border-line px-5 py-3 text-[9px] tracked text-steel md:grid">
          <span>ID</span>
          <span>CHALLENGE / DOCUMENT</span>
          <span>CATEGORY</span>
          <span>PLATFORM</span>
          <span className="text-right">POINTS</span>
          <span />
        </div>

        {filtered.length === 0 && (
          <div className="px-6 py-16 text-center">
            <div className="display text-2xl text-bone/70">NO MATCHING DOCUMENTS</div>
            <p className="mono mt-2 text-[10px] tracked text-steel">
              REFINE THE QUERY OR RESET THE FILTER
            </p>
          </div>
        )}

        {filtered.map((w) => {
          const open = openId === w.id;
          return (
            <div key={w.id} className="border-b border-line/60 last:border-0">
              <button
                type="button"
                onClick={() => setOpenId(open ? null : w.id)}
                className="group grid w-full grid-cols-[1fr_auto] items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-white/[0.025] md:grid-cols-[70px_1fr_110px_100px_80px_30px] md:gap-4"
              >
                <span className="mono hidden text-[10px] text-steel md:block">{w.id}</span>
                <span className="min-w-0">
                  <span className="mono block text-[9px] tracked text-blood md:hidden">
                    {w.id} · {w.category}
                  </span>
                  <span className="mt-1 block truncate text-[15px] text-bone transition-colors group-hover:text-white">
                    {w.title}
                  </span>
                  <span className="mono mt-1 block truncate text-[9px] tracked text-steel">
                    {w.event} · {w.date}
                  </span>
                </span>
                <span className="mono hidden text-[10px] text-ash md:block">
                  {CATEGORY_GLYPH[w.category]} {w.category}
                </span>
                <span className="mono hidden text-[10px] text-ash md:block">{w.platform}</span>
                <span className="mono hidden text-right text-[10px] text-ash md:block">
                  {w.points}
                </span>
                <span
                  className={`mono justify-self-end text-[10px] text-steel transition-transform ${open ? "rotate-90" : ""}`}
                >
                  →
                </span>
              </button>

              {open && (
                <div className="grid gap-5 border-t border-line/60 bg-panel/40 px-5 py-6 lg:grid-cols-[1fr_1fr]">
                  <div>
                    <div className="flex flex-wrap gap-2">
                      <span className={`mono text-[9px] tracked ${DIFFICULTY_STYLE[w.difficulty]}`}>
                        ◆ {w.difficulty}
                      </span>
                      <span className="mono text-[9px] tracked text-steel">BY @{w.author}</span>
                      <span className="mono text-[9px] tracked text-steel">{w.points} PTS</span>
                    </div>
                    <p className="mt-4 text-[13px] leading-[1.85] text-ash">{w.summary}</p>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {w.tags.map((tag) => (
                        <span key={tag} className="tag-chip">#{tag}</span>
                      ))}
                    </div>
                  </div>
                  <div className="hud-corner self-start border border-line bg-ink/80">
                    <div className="mono border-b border-line px-3 py-2 text-[9px] tracked text-steel">
                      TECHNICAL NOTE / {w.id}
                    </div>
                    <pre className="mono overflow-x-auto px-4 py-4 text-[11px] leading-relaxed text-signal">
                      {w.snippet}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mono mt-3 flex items-center justify-between text-[9px] tracked text-steel">
        <span>
          {filtered.length} DOCUMENT{filtered.length === 1 ? "" : "S"} INDEXED
        </span>
        {!embedded && <span>ARCHIVE STATUS: <span className="text-signal">ONLINE</span></span>}
      </div>
    </div>
  );
}

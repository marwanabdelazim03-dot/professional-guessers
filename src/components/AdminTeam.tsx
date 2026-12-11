"use client";

import { useState } from "react";
import type { TeamProfile } from "@/lib/site";
import { safeFetch as fetch } from "@/lib/api-client";

const input =
  "w-full border border-line bg-ink/60 px-3 py-2 text-[12px] text-bone placeholder:text-steel focus:border-blood/60 focus:outline-none";
const labelCls = "mono block text-[8px] tracked text-steel";
const btn = "mono border border-line px-3 py-2 text-[9px] tracked text-bone transition-colors hover:border-blood/60";
const btnPrimary =
  "mono border border-blood bg-blood/10 px-4 py-2.5 text-[9px] tracked text-bone transition-colors hover:bg-blood hover:text-ink disabled:opacity-40";

export function AdminTeam({
  initial,
  onNotice,
}: {
  initial: TeamProfile;
  onNotice: (m: string) => void;
}) {
  const [team, setTeam] = useState<TeamProfile>(initial);
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof TeamProfile>(k: K, v: TeamProfile[K]) =>
    setTeam((prev) => ({ ...prev, [k]: v }));

  const save = async () => {
    setBusy(true);
    const res = await fetch("/api/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: "team", value: team }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) onNotice("Team profile saved.");
    else onNotice(d.message || "Could not save the team profile.");
    setBusy(false);
  };

  const listField = (
    key: "focusAreas" | "presence" | "linkedinPurpose",
    title: string,
  ) => (
    <div>
      <span className={labelCls}>{title}</span>
      <div className="mt-2 space-y-2">
        {team[key].map((v, i) => (
          <div key={i} className="flex gap-2">
            <input
              className={input}
              value={v}
              onChange={(e) =>
                set(key, team[key].map((x, j) => (j === i ? e.target.value : x)))
              }
            />
            <button type="button" className={btn} onClick={() => set(key, team[key].filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
        <button type="button" className={btn} onClick={() => set(key, [...team[key], ""])}>+ ADD</button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <h2 className="mono text-[9px] tracked text-blood">OFFICIAL TEAM PROFILE</h2>
        <button type="button" className={btnPrimary} disabled={busy} onClick={save}>
          {busy ? "SAVING…" : "SAVE TEAM PROFILE"}
        </button>
      </div>

      <section className="border border-line bg-coal p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["name", "TEAM NAME"],
              ["captain", "CAPTAIN NAME"],
              ["captainHandle", "CAPTAIN USERNAME"],
              ["position", "POSITION"],
              ["university", "UNIVERSITY"],
              ["faculty", "FACULTY"],
              ["type", "TEAM TYPE"],
              ["status", "TEAM STATUS"],
            ] as const
          ).map(([k, l]) => (
            <label key={k} className="block">
              <span className={labelCls}>{l}</span>
              <input className={`${input} mt-1.5`} value={team[k]} onChange={(e) => set(k, e.target.value)} />
            </label>
          ))}
          <div className="sm:col-span-2">
            <span className={labelCls}>SUMMARY</span>
            <textarea rows={3} className={`${input} mt-1.5 resize-none`} value={team.summary} onChange={(e) => set("summary", e.target.value)} />
          </div>
        </div>
      </section>

      <section className="grid gap-4 border border-line bg-coal p-4 sm:grid-cols-2">
        {listField("focusAreas", "TECHNICAL FOCUS AREAS (TEAM-WIDE)")}
        {listField("presence", "COMMUNITY PRESENCE")}
        {listField("linkedinPurpose", "LINKEDIN CONTENT PURPOSES")}
        <div>
          <span className={labelCls}>DEVELOPMENT STRATEGY</span>
          <label className="mt-2 block">
            <span className="mono text-[8px] tracked text-steel">CORE TEAM SIZE</span>
            <input
              type="number"
              className={`${input} mt-1.5`}
              value={team.strategy.coreSize}
              onChange={(e) => set("strategy", { ...team.strategy, coreSize: Number(e.target.value) || 0 })}
            />
          </label>
          <label className="mt-2 block">
            <span className="mono text-[8px] tracked text-steel">EXTENDED TEAM</span>
            <input
              className={`${input} mt-1.5`}
              value={team.strategy.extended}
              onChange={(e) => set("strategy", { ...team.strategy, extended: e.target.value })}
            />
          </label>
          <div className="mt-2 space-y-2">
            {team.strategy.goals.map((g, i) => (
              <div key={i} className="flex gap-2">
                <input className={input} value={g} onChange={(e) => set("strategy", { ...team.strategy, goals: team.strategy.goals.map((x, j) => j === i ? e.target.value : x) })} />
                <button type="button" className={btn} onClick={() => set("strategy", { ...team.strategy, goals: team.strategy.goals.filter((_, j) => j !== i) })}>✕</button>
              </div>
            ))}
            <button type="button" className={btn} onClick={() => set("strategy", { ...team.strategy, goals: [...team.strategy.goals, ""] })}>+ ADD GOAL</button>
          </div>
        </div>
      </section>

      <section className="border border-line bg-coal p-4">
        <h4 className="mono mb-3 border-b border-line pb-2 text-[9px] tracked text-blood">AMBASSADOR INITIATIVE</h4>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={labelCls}>PROGRAM</span>
            <input className={`${input} mt-1.5`} value={team.ambassador.program} onChange={(e) => set("ambassador", { ...team.ambassador, program: e.target.value })} />
          </label>
          <label className="block">
            <span className={labelCls}>HOLDER</span>
            <input className={`${input} mt-1.5`} value={team.ambassador.holder} onChange={(e) => set("ambassador", { ...team.ambassador, holder: e.target.value })} />
          </label>
          <div className="sm:col-span-2">
            <span className={labelCls}>CONTRIBUTION</span>
            <textarea rows={3} className={`${input} mt-1.5 resize-none`} value={team.ambassador.contribution} onChange={(e) => set("ambassador", { ...team.ambassador, contribution: e.target.value })} />
          </div>
        </div>
      </section>
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import type { CompetitionView } from "@/lib/competitions";
import { safeFetch as fetch } from "@/lib/api-client";

const input =
  "w-full border border-line bg-ink/60 px-3 py-2 text-[12px] text-bone placeholder:text-steel focus:border-blood/60 focus:outline-none";
const labelCls = "mono block text-[8px] tracked text-steel";
const btn = "mono border border-line px-3 py-2 text-[9px] tracked text-bone transition-colors hover:border-blood/60";
const btnPrimary =
  "mono border border-blood bg-blood/10 px-4 py-2.5 text-[9px] tracked text-bone transition-colors hover:bg-blood hover:text-ink disabled:opacity-40";

type Draft = {
  name: string;
  slug: string;
  organizer: string;
  year: string;
  competitionType: string;
  eventDate: string;
  durationHours: string;
  registrationPlatform: string;
  placement: string;
  participatingTeams: string;
  teamScore: string;
  scoreUnit: string;
  solvedCount: string;
  totalChallenges: string;
  achievement: string;
  qualification: string;
  finalsLocation: string;
  finalsInstitution: string;
  finalsAttended: string;
  resultsUrl: string;
  logoUrl: string;
  certificateUrl: string;
  verification: string;
  verificationNote: string;
  notes: string;
  sortOrder: string;
  visible: boolean;
  historicalPlacements: { label: string; value: string }[];
  channels: { name: string; completion: string }[];
  results: { handle: string; score: string; solved: string; individualRank: string; verified: boolean; note: string }[];
  challenges: { name: string; category: string; points: string; solverHandle: string; writeupUrl: string }[];
};

const EMPTY: Draft = {
  name: "", slug: "", organizer: "", year: String(new Date().getFullYear()),
  competitionType: "International CTF", eventDate: "", durationHours: "",
  registrationPlatform: "", placement: "", participatingTeams: "", teamScore: "",
  scoreUnit: "points", solvedCount: "", totalChallenges: "", achievement: "",
  qualification: "", finalsLocation: "", finalsInstitution: "", finalsAttended: "",
  resultsUrl: "", logoUrl: "", certificateUrl: "", verification: "UNVERIFIED",
  verificationNote: "", notes: "", sortOrder: "0", visible: true,
  historicalPlacements: [], channels: [], results: [], challenges: [],
};

function toDraft(c: CompetitionView): Draft {
  return {
    name: c.name, slug: c.slug ?? "", organizer: c.organizer ?? "", year: c.year,
    competitionType: c.competitionType ?? "", eventDate: c.eventDate ?? "",
    durationHours: c.durationHours != null ? String(c.durationHours) : "",
    registrationPlatform: c.registrationPlatform ?? "", placement: c.placement,
    participatingTeams: c.participatingTeams != null ? String(c.participatingTeams) : "",
    teamScore: c.teamScore ?? "", scoreUnit: c.scoreUnit,
    solvedCount: c.solvedCount != null ? String(c.solvedCount) : "",
    totalChallenges: c.totalChallenges != null ? String(c.totalChallenges) : "",
    achievement: c.achievement ?? "", qualification: c.qualification ?? "",
    finalsLocation: c.finalsLocation ?? "", finalsInstitution: c.finalsInstitution ?? "",
    finalsAttended: c.finalsAttended ?? "", resultsUrl: c.resultsUrl ?? "",
    logoUrl: c.logoUrl ?? "", certificateUrl: c.certificateUrl ?? "",
    verification: c.verification, verificationNote: c.verificationNote ?? "",
    notes: c.notes ?? "", sortOrder: String(c.sortOrder), visible: c.visible,
    historicalPlacements: (c.historicalPlacements ?? []).map((h) => ({ label: h.label, value: h.value })),
    channels: (c.channels ?? []).map((ch) => ({ name: ch.name, completion: ch.completion ?? "" })),
    results: c.results.map((r) => ({
      handle: r.handle, score: r.score ?? "", solved: r.solved != null ? String(r.solved) : "",
      individualRank: r.individualRank ?? "", verified: r.verified, note: r.note ?? "",
    })),
    challenges: c.challenges.map((ch) => ({
      name: ch.name, category: ch.category ?? "", points: ch.points ?? "",
      solverHandle: ch.solverHandle ?? "", writeupUrl: ch.writeupUrl ?? "",
    })),
  };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border border-line bg-coal p-4">
      <h4 className="mono mb-3 border-b border-line pb-2 text-[9px] tracked text-blood">{title}</h4>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function AdminCompetitions({
  initial,
  onNotice,
}: {
  initial: CompetitionView[];
  onNotice: (m: string) => void;
}) {
  const [rows, setRows] = useState(initial);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const save = async () => {
    if (!draft || !draft.name.trim()) {
      onNotice("A competition name is required.");
      return;
    }
    setBusy(true);
    const url = editingId ? `/api/competitions/${editingId}` : "/api/competitions";
    const res = await fetch(url, {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      onNotice(data.message || "Could not save the competition.");
      setBusy(false);
      return;
    }
    const refreshed = await fetch("/api/competitions?scope=all");
    if (refreshed.ok) setRows((await refreshed.json()).competitions);
    onNotice(editingId ? "Competition updated." : "Competition added.");
    setDraft(null);
    setEditingId(null);
    setBusy(false);
  };

  const remove = async (id: number) => {
    const res = await fetch(`/api/competitions/${id}`, { method: "DELETE" });
    if (res.ok) {
      setRows((prev) => prev.filter((r) => r.id !== id));
      onNotice("Competition deleted.");
    } else onNotice("Could not delete the competition.");
    setConfirmDelete(null);
  };

  const toggleVisible = async (c: CompetitionView) => {
    const res = await fetch(`/api/competitions/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visible: !c.visible }),
    });
    if (res.ok) {
      setRows((prev) => prev.map((r) => (r.id === c.id ? { ...r, visible: !c.visible } : r)));
      onNotice("Visibility updated.");
    }
  };

  if (draft) {
    const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft({ ...draft, [k]: v });
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <div>
            <div className="mono text-[8px] tracked text-blood">
              {editingId ? `EDITING #${editingId}` : "NEW COMPETITION"}
            </div>
            <h3 className="mt-1 text-[16px] font-semibold text-bone">
              {draft.name || "Untitled competition"}
            </h3>
          </div>
          <div className="flex gap-2">
            <button type="button" className={btn} onClick={() => { setDraft(null); setEditingId(null); }}>CANCEL</button>
            <button type="button" className={btnPrimary} disabled={busy} onClick={save}>
              {busy ? "SAVING…" : "SAVE COMPETITION"}
            </button>
          </div>
        </div>

        <Block title="EVENT">
          <Field label="NAME *"><input className={input} value={draft.name} onChange={(e) => set("name", e.target.value)} /></Field>
          <Field label="SLUG (URL)"><input className={input} value={draft.slug} onChange={(e) => set("slug", e.target.value)} placeholder="auto from name" /></Field>
          <Field label="ORGANIZER"><input className={input} value={draft.organizer} onChange={(e) => set("organizer", e.target.value)} /></Field>
          <Field label="TYPE"><input className={input} value={draft.competitionType} onChange={(e) => set("competitionType", e.target.value)} /></Field>
          <Field label="YEAR"><input className={input} value={draft.year} onChange={(e) => set("year", e.target.value)} /></Field>
          <Field label="DATE"><input className={input} value={draft.eventDate} onChange={(e) => set("eventDate", e.target.value)} placeholder="2026-11-28" /></Field>
          <Field label="DURATION (HOURS)"><input className={input} value={draft.durationHours} onChange={(e) => set("durationHours", e.target.value)} /></Field>
          <Field label="REGISTRATION PLATFORM"><input className={input} value={draft.registrationPlatform} onChange={(e) => set("registrationPlatform", e.target.value)} /></Field>
          <Field label="SORT ORDER"><input className={input} value={draft.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} /></Field>
          <Field label="LOGO URL"><input className={input} value={draft.logoUrl} onChange={(e) => set("logoUrl", e.target.value)} /></Field>
        </Block>

        <Block title="TEAM RESULT">
          <Field label="GLOBAL RANK"><input className={input} value={draft.placement} onChange={(e) => set("placement", e.target.value)} placeholder="leave empty if unavailable" /></Field>
          <Field label="PARTICIPATING TEAMS"><input className={input} value={draft.participatingTeams} onChange={(e) => set("participatingTeams", e.target.value)} /></Field>
          <Field label="TEAM SCORE"><input className={input} value={draft.teamScore} onChange={(e) => set("teamScore", e.target.value)} /></Field>
          <Field label="SCORE UNIT">
            <select className={input} value={draft.scoreUnit} onChange={(e) => set("scoreUnit", e.target.value)}>
              {["points", "TRP", "pts"].map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </Field>
          <Field label="CHALLENGES SOLVED"><input className={input} value={draft.solvedCount} onChange={(e) => set("solvedCount", e.target.value)} /></Field>
          <Field label="TOTAL CHALLENGES"><input className={input} value={draft.totalChallenges} onChange={(e) => set("totalChallenges", e.target.value)} /></Field>
          <div className="sm:col-span-2">
            <Field label="ACHIEVEMENT / SUMMARY">
              <textarea rows={2} className={`${input} resize-none`} value={draft.achievement} onChange={(e) => set("achievement", e.target.value)} />
            </Field>
          </div>
        </Block>

        <Block title="VERIFICATION & PROOF">
          <Field label="VERIFICATION STATUS">
            <select className={input} value={draft.verification} onChange={(e) => set("verification", e.target.value)}>
              <option value="VERIFIED">VERIFIED</option>
              <option value="UNVERIFIED">UNVERIFIED</option>
              <option value="PARTICIPATION">PARTICIPATION ONLY</option>
            </select>
          </Field>
          <Field label="OFFICIAL LEADERBOARD URL"><input className={input} value={draft.resultsUrl} onChange={(e) => set("resultsUrl", e.target.value)} /></Field>
          <Field label="CERTIFICATE / PROOF URL"><input className={input} value={draft.certificateUrl} onChange={(e) => set("certificateUrl", e.target.value)} /></Field>
          <label className="flex items-end gap-2 pb-2">
            <input type="checkbox" checked={draft.visible} onChange={(e) => set("visible", e.target.checked)} className="accent-[#ff2d2d]" />
            <span className="mono text-[9px] tracked text-ash">VISIBLE PUBLICLY</span>
          </label>
          <div className="sm:col-span-2">
            <Field label="VERIFICATION NOTE">
              <textarea rows={2} className={`${input} resize-none`} value={draft.verificationNote} onChange={(e) => set("verificationNote", e.target.value)} />
            </Field>
          </div>
        </Block>

        <Block title="QUALIFICATION & FINALS">
          <div className="sm:col-span-2">
            <Field label="QUALIFICATION">
              <textarea rows={2} className={`${input} resize-none`} value={draft.qualification} onChange={(e) => set("qualification", e.target.value)} />
            </Field>
          </div>
          <Field label="FINALS LOCATION"><input className={input} value={draft.finalsLocation} onChange={(e) => set("finalsLocation", e.target.value)} /></Field>
          <Field label="FINALS INSTITUTION"><input className={input} value={draft.finalsInstitution} onChange={(e) => set("finalsInstitution", e.target.value)} /></Field>
          <Field label="ATTENDED FINALS">
            <select className={input} value={draft.finalsAttended} onChange={(e) => set("finalsAttended", e.target.value)}>
              <option value="">Not applicable</option>
              <option value="YES">YES</option>
              <option value="NO">NO</option>
            </select>
          </Field>
        </Block>

        {/* historical snapshots */}
        <section className="border border-line bg-coal p-4">
          <h4 className="mono mb-3 border-b border-line pb-2 text-[9px] tracked text-blood">
            HISTORICAL SNAPSHOTS (NOT FINAL PLACEMENTS)
          </h4>
          <div className="space-y-2">
            {draft.historicalPlacements.map((h, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_140px_36px]">
                <input className={input} placeholder="Label" value={h.label} onChange={(e) => set("historicalPlacements", draft.historicalPlacements.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} />
                <input className={input} placeholder="Value" value={h.value} onChange={(e) => set("historicalPlacements", draft.historicalPlacements.map((x, j) => j === i ? { ...x, value: e.target.value } : x))} />
                <button type="button" className={btn} onClick={() => set("historicalPlacements", draft.historicalPlacements.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
            <button type="button" className={btn} onClick={() => set("historicalPlacements", [...draft.historicalPlacements, { label: "", value: "" }])}>+ ADD SNAPSHOT</button>
          </div>
        </section>

        {/* channels */}
        <section className="border border-line bg-coal p-4">
          <h4 className="mono mb-3 border-b border-line pb-2 text-[9px] tracked text-blood">CHANNELS / STRUCTURE</h4>
          <div className="space-y-2">
            {draft.channels.map((ch, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_140px_36px]">
                <input className={input} placeholder="CH00" value={ch.name} onChange={(e) => set("channels", draft.channels.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
                <input className={input} placeholder="100% or empty" value={ch.completion} onChange={(e) => set("channels", draft.channels.map((x, j) => j === i ? { ...x, completion: e.target.value } : x))} />
                <button type="button" className={btn} onClick={() => set("channels", draft.channels.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
            <button type="button" className={btn} onClick={() => set("channels", [...draft.channels, { name: "", completion: "" }])}>+ ADD CHANNEL</button>
          </div>
        </section>

        {/* individual results */}
        <section className="border border-line bg-coal p-4">
          <h4 className="mono mb-3 border-b border-line pb-2 text-[9px] tracked text-blood">INDIVIDUAL RESULTS</h4>
          <div className="space-y-2">
            {draft.results.map((r, i) => (
              <div key={i} className="grid gap-2 border border-line p-2 lg:grid-cols-[1fr_100px_80px_80px_90px_36px]">
                <input className={input} placeholder="Handle" value={r.handle} onChange={(e) => set("results", draft.results.map((x, j) => j === i ? { ...x, handle: e.target.value } : x))} />
                <input className={input} placeholder="Score" value={r.score} onChange={(e) => set("results", draft.results.map((x, j) => j === i ? { ...x, score: e.target.value } : x))} />
                <input className={input} placeholder="Solved" value={r.solved} onChange={(e) => set("results", draft.results.map((x, j) => j === i ? { ...x, solved: e.target.value } : x))} />
                <input className={input} placeholder="Rank" value={r.individualRank} onChange={(e) => set("results", draft.results.map((x, j) => j === i ? { ...x, individualRank: e.target.value } : x))} />
                <label className="mono flex items-center gap-2 text-[8px] tracked text-ash">
                  <input type="checkbox" checked={r.verified} onChange={(e) => set("results", draft.results.map((x, j) => j === i ? { ...x, verified: e.target.checked } : x))} className="accent-[#ff2d2d]" />
                  VERIFIED
                </label>
                <button type="button" className={btn} onClick={() => set("results", draft.results.filter((_, j) => j !== i))}>✕</button>
                <input className={`${input} lg:col-span-6`} placeholder="Note (e.g. statistics unavailable)" value={r.note} onChange={(e) => set("results", draft.results.map((x, j) => j === i ? { ...x, note: e.target.value } : x))} />
              </div>
            ))}
            <button type="button" className={btn} onClick={() => set("results", [...draft.results, { handle: "", score: "", solved: "", individualRank: "", verified: false, note: "" }])}>+ ADD PLAYER RESULT</button>
          </div>
        </section>

        {/* challenges */}
        <section className="border border-line bg-coal p-4">
          <h4 className="mono mb-3 border-b border-line pb-2 text-[9px] tracked text-blood">CHALLENGES & WRITEUPS</h4>
          <div className="space-y-2">
            {draft.challenges.map((ch, i) => (
              <div key={i} className="grid gap-2 border border-line p-2 lg:grid-cols-[1.3fr_1fr_80px_1fr_1.3fr_36px]">
                <input className={input} placeholder="Challenge name" value={ch.name} onChange={(e) => set("challenges", draft.challenges.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
                <input className={input} placeholder="Category" value={ch.category} onChange={(e) => set("challenges", draft.challenges.map((x, j) => j === i ? { ...x, category: e.target.value } : x))} />
                <input className={input} placeholder="Points" value={ch.points} onChange={(e) => set("challenges", draft.challenges.map((x, j) => j === i ? { ...x, points: e.target.value } : x))} />
                <input className={input} placeholder="Solver handle" value={ch.solverHandle} onChange={(e) => set("challenges", draft.challenges.map((x, j) => j === i ? { ...x, solverHandle: e.target.value } : x))} />
                <input className={input} placeholder="Writeup URL" value={ch.writeupUrl} onChange={(e) => set("challenges", draft.challenges.map((x, j) => j === i ? { ...x, writeupUrl: e.target.value } : x))} />
                <button type="button" className={btn} onClick={() => set("challenges", draft.challenges.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
            <button type="button" className={btn} onClick={() => set("challenges", [...draft.challenges, { name: "", category: "", points: "", solverHandle: "", writeupUrl: "" }])}>+ ADD CHALLENGE</button>
          </div>
        </section>

        <section className="border border-line bg-coal p-4">
          <span className={labelCls}>INTERNAL NOTES</span>
          <textarea rows={3} className={`${input} mt-1.5 resize-none`} value={draft.notes} onChange={(e) => set("notes", e.target.value)} />
        </section>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="mono text-[9px] tracked text-steel">
          {rows.length} RECORDS · {rows.filter((r) => r.verification === "VERIFIED").length} VERIFIED
        </div>
        <button type="button" className={btnPrimary} onClick={() => { setDraft({ ...EMPTY }); setEditingId(null); }}>
          + ADD COMPETITION
        </button>
      </div>

      <div className="mt-4 divide-y divide-line border border-line">
        {rows.map((c) => (
          <div key={c.id} className="grid gap-3 bg-coal p-4 lg:grid-cols-[1.6fr_90px_110px_90px_auto] lg:items-center">
            <div className="min-w-0">
              <div className="truncate text-[13px] text-bone">{c.name}</div>
              <div className="mono mt-1 text-[8px] tracked text-steel">
                {c.organizer ?? "—"} · {c.year} · {c.results.length} PLAYER RESULTS · {c.challenges.length} CHALLENGES
              </div>
            </div>
            <div className="mono text-[9px] text-ash">{c.placement ? `#${c.placement}` : "—"}</div>
            <div className="mono text-[9px] text-ash">{c.teamScore ? `${c.teamScore} ${c.scoreUnit}` : "—"}</div>
            <span className={`mono border px-1.5 py-0.5 text-[7px] tracked ${
              c.verification === "VERIFIED" ? "border-signal/40 text-signal"
              : c.verification === "UNVERIFIED" ? "border-amber/40 text-amber"
              : "border-line text-steel"}`}>
              {c.verification}
            </span>
            <div className="flex flex-wrap gap-1">
              <button type="button" className={btn} onClick={() => { setDraft(toDraft(c)); setEditingId(c.id); }}>EDIT</button>
              <button type="button" className={btn} onClick={() => toggleVisible(c)}>{c.visible ? "HIDE" : "SHOW"}</button>
              <Link href={`/competitions/${c.slug ?? c.id}`} target="_blank" className={btn}>VIEW</Link>
              {confirmDelete === c.id ? (
                <>
                  <button type="button" className="mono border border-hot bg-hot/10 px-3 py-2 text-[9px] tracked text-hot" onClick={() => remove(c.id)}>CONFIRM</button>
                  <button type="button" className={btn} onClick={() => setConfirmDelete(null)}>NO</button>
                </>
              ) : (
                <button type="button" className={btn} onClick={() => setConfirmDelete(c.id)}>DELETE</button>
              )}
            </div>
          </div>
        ))}
        {rows.length === 0 && (
          <div className="mono bg-coal p-8 text-center text-[10px] tracked text-steel">NO COMPETITIONS YET</div>
        )}
      </div>
      <p className="mono mt-3 text-[8px] leading-relaxed tracked text-steel">
        DELETE REQUIRES CONFIRMATION. LEAVE UNAVAILABLE STATISTICS EMPTY — THEY ARE
        SHOWN AS “NOT RECORDED” RATHER THAN ESTIMATED.
      </p>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import type { Application } from "@/lib/models";
import { safeFetch as fetch } from "@/lib/api-client";

const STATUSES = ["PENDING", "UNDER REVIEW", "ACCEPTED", "REJECTED"] as const;

const STATUS_STYLE: Record<string, string> = {
  PENDING: "border-amber/40 text-amber",
  "UNDER REVIEW": "border-line text-ash",
  ACCEPTED: "border-signal/40 text-signal",
  REJECTED: "border-hot/40 text-hot",
};

export function AdminApplications({
  initial,
  onNotice,
}: {
  initial: Application[];
  onNotice: (message: string) => void;
}) {
  const [apps, setApps] = useState<Application[]>(initial);
  const [filter, setFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<number | null>(initial[0]?.id ?? null);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return apps
      .filter((a) => filter === "ALL" || a.status === filter)
      .filter((a) =>
        needle
          ? [a.fullName, a.email, a.handle, a.domains?.join(" "), a.university]
              .join(" ")
              .toLowerCase()
              .includes(needle)
          : true,
      );
  }, [apps, filter, query]);

  const counts = STATUSES.reduce<Record<string, number>>((acc, s) => {
    acc[s] = apps.filter((a) => a.status === s).length;
    return acc;
  }, {});

  const update = async (id: number, body: Record<string, unknown>) => {
    setBusy(id);
    const res = await fetch(`/api/applications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.application) {
      setApps((prev) => prev.map((a) => (a.id === id ? data.application : a)));
      onNotice(`Application PG-APP-${String(id).padStart(4, "0")} updated.`);
    } else {
      onNotice(data.message || "Could not update the application.");
    }
    setBusy(null);
  };

  const remove = async (id: number) => {
    const res = await fetch(`/api/applications/${id}`, { method: "DELETE" });
    if (res.ok) {
      setApps((prev) => prev.filter((a) => a.id !== id));
      onNotice("Application deleted.");
    } else onNotice("Could not delete the application.");
  };

  const opened = apps.find((a) => a.id === openId) ?? null;

  return (
    <div>
      <div className="flex flex-col gap-3 border-b border-line pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(["ALL", ...STATUSES] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={`mono border px-3 py-2 text-[9px] tracked transition-colors ${
                filter === s ? "border-blood bg-blood/10 text-bone" : "border-line text-ash hover:text-bone"
              }`}
            >
              {s}
              <span className="ml-2 text-steel">
                {s === "ALL" ? apps.length : counts[s] ?? 0}
              </span>
            </button>
          ))}
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="search name, email, handle…"
          aria-label="Search applications"
          className="mono border border-line bg-ink/60 px-3 py-2 text-[10px] text-bone placeholder:text-steel focus:border-blood/60 focus:outline-none lg:w-[260px]"
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        {/* table */}
        <div className="overflow-x-auto border border-line">
          <table className="w-full min-w-[520px] border-collapse">
            <thead>
              <tr className="mono border-b border-line text-left text-[8px] tracked text-steel">
                <th className="px-3 py-2.5 font-normal">APPLICANT</th>
                <th className="px-3 py-2.5 font-normal">DOMAINS</th>
                <th className="px-3 py-2.5 font-normal">STATUS</th>
                <th className="px-3 py-2.5 font-normal">DATE</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr
                  key={a.id}
                  onClick={() => setOpenId(a.id)}
                  className={`cursor-pointer border-b border-line/70 last:border-0 ${
                    openId === a.id ? "bg-blood/[0.06]" : "hover:bg-white/[0.02]"
                  }`}
                >
                  <td className="px-3 py-3">
                    <div className="text-[13px] text-bone">{a.fullName}</div>
                    <div className="mono text-[8px] tracked text-steel">
                      @{a.handle || "—"} · PG-APP-{String(a.id).padStart(4, "0")}
                    </div>
                  </td>
                  <td className="mono px-3 py-3 text-[8px] tracked text-ash">
                    {(a.domains ?? []).slice(0, 2).join(" · ") || "—"}
                  </td>
                  <td className="px-3 py-3">
                    <span className={`mono border px-1.5 py-0.5 text-[7px] tracked ${STATUS_STYLE[a.status] ?? "border-line text-ash"}`}>
                      {a.status}
                    </span>
                  </td>
                  <td className="mono px-3 py-3 text-[8px] text-steel">
                    {new Date(a.createdAt).toLocaleDateString("en-GB")}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={4} className="mono px-4 py-10 text-center text-[10px] tracked text-steel">
                    NO APPLICATIONS MATCH
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* detail */}
        {opened ? (
          <div className="border border-line bg-coal">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <div className="mono text-[8px] tracked text-blood">
                  PG-APP-{String(opened.id).padStart(4, "0")}
                </div>
                <h2 className="mt-1 text-[16px] font-semibold text-bone">{opened.fullName}</h2>
                <div className="mono mt-1 text-[9px] text-ash">
                  @{opened.handle || "—"} · {opened.email}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STATUSES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={busy === opened.id}
                    onClick={() => update(opened.id, { status: s })}
                    className={`mono border px-2 py-1.5 text-[8px] tracked transition-colors ${
                      opened.status === s
                        ? STATUS_STYLE[s]
                        : "border-line text-steel hover:text-bone"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4 px-5 py-5">
              <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
                {[
                  ["Location", [opened.city, opened.country].filter(Boolean).join(", ") || "—"],
                  ["University", opened.university || "—"],
                  ["Academic year", opened.academicYear || "—"],
                  ["Experience", opened.experienceLevel || "—"],
                  ["Platforms", (opened.platforms ?? []).join(", ") || "—"],
                  ["Domains", (opened.domains ?? []).join(", ") || "—"],
                  ["Time commitment", opened.timeCommitment || "—"],
                  ["Team CTFs", opened.teamAvailability || "—"],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="mono text-[8px] tracked text-steel">{k}</dt>
                    <dd className="mt-0.5 truncate text-[12px] text-bone">{v}</dd>
                  </div>
                ))}
              </dl>

              <div className="flex flex-wrap gap-2">
                {[
                  ["GitHub", opened.github],
                  ["LinkedIn", opened.linkedin],
                  ["Portfolio", opened.portfolio],
                  ["Writeups", opened.writeupsUrl],
                ].map(([label, url]) =>
                  url ? (
                    <a
                      key={label}
                      href={url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mono border border-line px-2 py-1.5 text-[8px] tracked text-ash hover:border-blood/50 hover:text-blood"
                    >
                      {label} ↗
                    </a>
                  ) : null,
                )}
              </div>

              {(
                [
                  ["Motivation", opened.motivation],
                  ["Contribution", opened.contribution],
                  ["Learning goals", opened.learningGoals],
                  ["Previous competitions", opened.previousCompetitions],
                  ["Previous teams", opened.previousTeams],
                  ["Projects", opened.projects],
                  ["Certifications", opened.certifications],
                  ["Other interests", opened.otherInterests],
                ] as const
              ).map(([label, value]) =>
                value ? (
                  <div key={label}>
                    <div className="mono text-[8px] tracked text-steel">{label.toUpperCase()}</div>
                    <p className="mt-1 whitespace-pre-wrap text-[12px] leading-relaxed text-ash">
                      {value}
                    </p>
                  </div>
                ) : null,
              )}

              <div className="border-t border-line pt-4">
                <label className="mono block text-[8px] tracked text-steel">
                  PRIVATE ADMIN NOTES
                </label>
                <textarea
                  value={notes[opened.id] ?? opened.adminNotes ?? ""}
                  onChange={(e) =>
                    setNotes((prev) => ({ ...prev, [opened.id]: e.target.value }))
                  }
                  rows={3}
                  className="mono mt-2 w-full resize-none border border-line bg-ink/60 px-3 py-2 text-[11px] text-bone focus:border-blood/60 focus:outline-none"
                  placeholder="Internal notes — never shown publicly."
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => remove(opened.id)}
                    className="mono border border-line px-3 py-2 text-[8px] tracked text-steel hover:border-hot/50 hover:text-hot"
                  >
                    DELETE APPLICATION
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      update(opened.id, {
                        adminNotes: notes[opened.id] ?? opened.adminNotes ?? "",
                      })
                    }
                    className="mono border border-line px-3 py-2 text-[8px] tracked text-bone hover:border-blood/60"
                  >
                    SAVE NOTES
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mono border border-dashed border-line p-8 text-center text-[10px] tracked text-steel">
            SELECT AN APPLICATION TO REVIEW
          </div>
        )}
      </div>
    </div>
  );
}

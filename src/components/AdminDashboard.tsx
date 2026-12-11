"use client";

import { useState } from "react";
import Link from "next/link";
import { Avatar } from "./IdCard";
import { AdminApplications } from "./AdminApplications";
import { AdminCompetitions } from "./AdminCompetitions";
import { AdminUsers } from "./AdminUsers";
import { AdminTeam } from "./AdminTeam";
import type { CompetitionView } from "@/lib/competitions";
import type { TeamProfile } from "@/lib/site";
import type { MemberWithDomains } from "@/lib/members";
import type {
  Application,
  Competition,
  Domain,
  MemberAchievement,
  MemberLink,
  TimelineEntry,
} from "@/lib/models";
import type { SiteSettings } from "@/lib/site";

type Tab =
  | "overview"
  | "members"
  | "domains"
  | "competitions"
  | "applications"
  | "users"
  | "team"
  | "content"
  | "timeline";

const NAV: { key: Tab; label: string; code: string }[] = [
  { key: "overview", label: "Overview", code: "01" },
  { key: "members", label: "Members", code: "02" },
  { key: "domains", label: "Domains", code: "03" },
  { key: "competitions", label: "Competitions", code: "04" },
  { key: "applications", label: "Applications", code: "05" },
  { key: "users", label: "Users & roles", code: "06" },
  { key: "team", label: "Team profile", code: "07" },
  { key: "content", label: "Page content", code: "08" },
  { key: "timeline", label: "History log", code: "09" },
];

const RANKS = ["FOUNDER", "CAPTAIN", "OPERATOR", "ANALYST", "MASCOT", "LEGEND"];
const LINK_CATEGORIES = ["SOCIAL", "CODE", "WRITEUPS", "RESEARCH", "PROJECT", "OTHER"];
const input =
  "w-full border border-line bg-ink/60 px-3 py-2 text-[12px] text-bone placeholder:text-steel focus:border-blood/60 focus:outline-none";
const label = "mono block text-[8px] tracked text-steel";
const btn = "mono border border-line px-3 py-2 text-[9px] tracked text-bone transition-colors hover:border-blood/60";
const btnPrimary =
  "mono border border-blood bg-blood/10 px-4 py-2.5 text-[9px] tracked text-bone transition-colors hover:bg-blood hover:text-ink disabled:opacity-40";

export function AdminDashboard({
  initialMembers,
  initialDomains,
  initialApplications,
  initialCompetitions,
  initialSettings,
  initialTimeline,
  initialTeam,
  passcodeSet,
  security,
  initiallyAuthed,
}: {
  initialMembers: MemberWithDomains[];
  initialDomains: Domain[];
  initialApplications: Application[];
  initialCompetitions: CompetitionView[];
  initialSettings: SiteSettings;
  initialTimeline: TimelineEntry[];
  initialTeam: TeamProfile;
  passcodeSet: boolean;
  security: { rateLimitEnabled: boolean; mfaEnabled: boolean; rolesConfigured: boolean };
  initiallyAuthed: boolean;
}) {
  // Server-resolved authorisation: an ADMIN account session, a valid passcode
  // session, or explicit development mode.
  const [authed, setAuthed] = useState(initiallyAuthed);
  const [passcode, setPasscode] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [notice, setNotice] = useState<string | null>(null);

  const [members, setMembers] = useState(initialMembers);
  const [domains, setDomains] = useState(initialDomains);
  const [competitions] = useState(initialCompetitions);
  const [applications] = useState(initialApplications);
  const [settings, setSettings] = useState(initialSettings);
  const [timeline, setTimeline] = useState(initialTimeline);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode }),
    });
    if (res.ok) setAuthed(true);
    else {
      const d = await res.json().catch(() => ({}));
      setAuthError(d.message || "Rejected.");
    }
  };

  if (!authed) {
    return (
      <div className="mx-auto max-w-[440px] border border-line bg-coal p-7 sm:p-9">
        <div className="mono flex items-center gap-2 text-[9px] tracked text-blood">
          <span className="led-red" /> RESTRICTED AREA
        </div>
        <h2 className="mt-3 text-[20px] font-semibold text-bone">Admin sign in</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-ash">
          The control room manages members, domains, competitions and applications.
        </p>
        {!passcodeSet && (
          <div className="mono mt-5 border border-amber/40 bg-amber/[0.05] p-3 text-[9px] leading-relaxed tracked text-amber">
            DEV MODE — NO PG_ADMIN_PASSCODE SET. THIS CONSOLE IS OPEN LOCALLY.
          </div>
        )}
        <a href="/login" className="mono mt-5 flex w-full items-center justify-center gap-2 border border-line bg-bone px-4 py-3 text-[11px] font-medium text-ink transition-opacity hover:opacity-90">
          CONTINUE WITH GOOGLE / SIGN IN
        </a>
        <div className="mono my-4 flex items-center gap-3 text-[8px] tracked text-steel">
          <span className="h-px flex-1 bg-line" /> OR TEAM PASSCODE <span className="h-px flex-1 bg-line" />
        </div>
        <form onSubmit={login}>
          <label className={label}>PASSCODE</label>
          <input
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            className={`${input} mt-2`}
            placeholder="••••••••"
            autoComplete="current-password"
          />
          {authError && <p className="mono mt-2 text-[9px] text-hot">{authError}</p>}
          <button type="submit" className={`${btnPrimary} mt-4 w-full`}>
            UNLOCK CONSOLE
          </button>
        </form>
        <div className="mono mt-5 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-4 text-[8px] tracked text-steel">
          <span>PASSCODE {passcodeSet ? "ON" : "DEV"}</span>
          <span>MFA {security.mfaEnabled ? "ON" : "OFF"}</span>
          <span>RATE LIMIT {security.rateLimitEnabled ? "ON" : "OFF"}</span>
        </div>
      </div>
    );
  }

  const pending = applications.filter((a) => a.status === "PENDING").length;

  return (
    <div className="grid gap-6 lg:grid-cols-[210px_minmax(0,1fr)]">
      {/* sidebar */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="mono mb-3 flex items-center gap-2 text-[8px] tracked text-steel">
          <span className="led" /> CONSOLE ACTIVE
        </div>
        <nav className="border border-line">
          {NAV.map((n) => (
            <button
              key={n.key}
              type="button"
              onClick={() => {
                setTab(n.key);
                setNotice(null);
              }}
              className={`flex w-full items-center gap-3 border-b border-line px-3 py-2.5 text-left transition-colors last:border-0 ${
                tab === n.key ? "bg-blood/10 text-bone" : "text-ash hover:bg-panel hover:text-bone"
              }`}
            >
              <span className="mono text-[8px] text-blood">{n.code}</span>
              <span className="text-[12px]">{n.label}</span>
              {n.key === "applications" && pending > 0 && (
                <span className="mono ml-auto border border-amber/40 px-1.5 py-0.5 text-[7px] text-amber">
                  {pending}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="mt-3 space-y-2">
          <Link href="/members" className="mono block border border-line px-3 py-2 text-[8px] tracked text-steel hover:text-bone">
            VIEW PUBLIC SITE ↗
          </Link>
          <button
            type="button"
            onClick={async () => {
              await fetch("/api/auth", { method: "DELETE" });
              setAuthed(false);
            }}
            className="mono block w-full border border-line px-3 py-2 text-left text-[8px] tracked text-steel hover:text-hot"
          >
            LOCK CONSOLE
          </button>
        </div>
      </aside>

      {/* content */}
      <div className="min-w-0">
        {notice && (
          <div className="mono mb-4 flex items-center gap-3 border border-blood/40 bg-blood/[0.06] px-4 py-2.5 text-[10px] text-bone">
            <span className="text-blood">SYS</span> {notice}
            <button type="button" onClick={() => setNotice(null)} className="ml-auto text-steel hover:text-bone">
              ✕
            </button>
          </div>
        )}

        {tab === "overview" && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ["MEMBERS", members.length, "members"],
                ["DOMAINS", domains.length, "domains"],
                ["COMPETITIONS", competitions.length, "competitions"],
                ["PENDING APPS", pending, "applications"],
              ].map(([k, v, target]) => (
                <button
                  key={String(k)}
                  type="button"
                  onClick={() => setTab(target as Tab)}
                  className="border border-line bg-coal p-4 text-left transition-colors hover:border-blood/40"
                >
                  <div className="mono text-[8px] tracked text-steel">{k}</div>
                  <div className="condensed mt-2 text-[30px] leading-none text-bone">{v}</div>
                </button>
              ))}
            </div>
            <div className="border border-line bg-coal p-5">
              <h3 className="text-[14px] font-semibold text-bone">Recent applications</h3>
              <div className="mt-3 divide-y divide-line">
                {applications.slice(0, 5).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setTab("applications")}
                    className="flex w-full items-center gap-3 py-2.5 text-left"
                  >
                    <span className="mono text-[8px] text-blood">PG-APP-{String(a.id).padStart(4, "0")}</span>
                    <span className="truncate text-[12px] text-bone">{a.fullName}</span>
                    <span className="mono ml-auto text-[8px] tracked text-steel">{a.status}</span>
                  </button>
                ))}
                {applications.length === 0 && (
                  <p className="mono py-4 text-[10px] tracked text-steel">NO APPLICATIONS YET.</p>
                )}
              </div>
            </div>
            <div className="mono border border-line bg-panel/30 p-4 text-[9px] leading-relaxed tracked text-steel">
              ALL CHANGES ARE SAVED TO POSTGRES AND APPLIED TO THE PUBLIC SITE
              IMMEDIATELY. MEMBER IDS, DOMAINS AND PRINT FORMATS ARE MANAGED FROM
              THE MEMBERS AREA.
            </div>
          </div>
        )}

        {tab === "members" && (
          <MemberManager
            members={members}
            domains={domains}
            setMembers={setMembers}
            onNotice={setNotice}
          />
        )}

        {tab === "domains" && (
          <DomainManager domains={domains} setDomains={setDomains} onNotice={setNotice} />
        )}

        {tab === "competitions" && (
          <AdminCompetitions initial={competitions} onNotice={setNotice} />
        )}

        {tab === "users" && <AdminUsers onNotice={setNotice} />}

        {tab === "team" && <AdminTeam initial={initialTeam} onNotice={setNotice} />}

        {tab === "applications" && (
          <AdminApplications initial={applications} onNotice={setNotice} />
        )}

        {tab === "content" && (
          <ContentManager settings={settings} setSettings={setSettings} onNotice={setNotice} />
        )}

        {tab === "timeline" && (
          <TimelineManager entries={timeline} setEntries={setTimeline} onNotice={setNotice} />
        )}
      </div>
    </div>
  );
}

/* ================================================================== */
/*  MEMBERS                                                            */
/* ================================================================== */
type EditorLink = Pick<MemberLink, "label" | "url" | "category">;
type EditorAch = Pick<MemberAchievement, "title" | "detail" | "year" | "kind">;

const blankMember = {
  handle: "",
  realName: "",
  role: "WEB EXPLOITATION",
  rank: "OPERATOR",
  status: "active",
  affiliation: "",
  location: "",
  bio: "",
  quote: "",
  avatarUrl: "",
  linkedin: "",
  github: "",
  writeupsUrl: "",
  solvedFlags: "0",
  totalPoints: "0",
  ctfsPlayed: "0",
  firstBloods: "0",
};

function MemberManager({
  members,
  domains,
  setMembers,
  onNotice,
}: {
  members: MemberWithDomains[];
  domains: Domain[];
  setMembers: React.Dispatch<React.SetStateAction<MemberWithDomains[]>>;
  onNotice: (m: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<MemberWithDomains | null>(null);
  const [form, setForm] = useState({ ...blankMember });
  const [domainsSel, setDomainsSel] = useState<string[]>([]);
  const [links, setLinks] = useState<EditorLink[]>([]);
  const [achievements, setAchievements] = useState<EditorAch[]>([]);
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);

  const filtered = members.filter((m) =>
    query
      ? [m.realName, m.handle, m.code, ...m.domains.map((d) => d.label)]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase())
      : true,
  );

  const openEditor = async (m: MemberWithDomains) => {
    setCreating(false);
    setEditing(m);
    setForm({
      handle: m.handle,
      realName: m.realName,
      role: m.role,
      rank: m.rank,
      status: m.status,
      affiliation: m.affiliation ?? "",
      location: m.location ?? "",
      bio: m.bio ?? "",
      quote: m.quote ?? "",
      avatarUrl: m.avatarUrl ?? "",
      linkedin: m.linkedin ?? "",
      github: m.github ?? "",
      writeupsUrl: m.writeupsUrl ?? "",
      solvedFlags: String(m.solvedFlags ?? 0),
      totalPoints: String(m.totalPoints ?? 0),
      ctfsPlayed: String(m.ctfsPlayed ?? 0),
      firstBloods: String(m.firstBloods ?? 0),
    });
    setDomainsSel(m.domains.map((d) => d.slug));
    setLinks([]);
    setAchievements([]);
    const res = await fetch(`/api/members/${encodeURIComponent(m.code)}`);
    if (res.ok) {
      const d = await res.json();
      setLinks(
        (d.member.links ?? []).map((l: MemberLink) => ({
          label: l.label,
          url: l.url,
          category: l.category,
        })),
      );
      setAchievements(
        (d.member.achievements ?? []).map((a: MemberAchievement) => ({
          title: a.title,
          detail: a.detail ?? "",
          year: a.year ?? "",
          kind: a.kind,
        })),
      );
    }
  };

  const openCreate = () => {
    setEditing(null);
    setCreating(true);
    setForm({ ...blankMember });
    setDomainsSel([]);
    setLinks([]);
    setAchievements([]);
  };

  const save = async () => {
    setBusy(true);
    try {
      const payload = {
        ...form,
        solvedFlags: Number(form.solvedFlags) || 0,
        totalPoints: Number(form.totalPoints) || 0,
        ctfsPlayed: Number(form.ctfsPlayed) || 0,
        firstBloods: Number(form.firstBloods) || 0,
        domains: domainsSel,
        links: links.map((l, i) => ({ ...l, sortOrder: i })),
        achievements: achievements.map((a, i) => ({ ...a, sortOrder: i })),
      };

      if (creating) {
        const res = await fetch("/api/members", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          onNotice(data.message || "Could not create the member.");
          return;
        }
        await fetch(`/api/members/${encodeURIComponent(data.member.code)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            domains: domainsSel,
            links: payload.links,
            achievements: payload.achievements,
          }),
        });
        const tagged = domains
          .filter((d) => domainsSel.includes(d.slug))
          .map((d) => ({ id: d.id, slug: d.slug, label: d.label }));
        setMembers((prev) => [
          { ...(data.member as MemberWithDomains), domains: tagged },
          ...prev,
        ]);
        onNotice(`Member @${data.member.handle} created with ID ${data.member.code}.`);
        setCreating(false);
      } else if (editing) {
        const res = await fetch(`/api/members/${encodeURIComponent(editing.code)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          onNotice(data.message || "Could not save the member.");
          return;
        }
        const tagged = domains
          .filter((d) => domainsSel.includes(d.slug))
          .map((d) => ({ id: d.id, slug: d.slug, label: d.label }));
        setMembers((prev) =>
          prev.map((m) =>
            m.id === editing.id ? { ...(data.member as MemberWithDomains), domains: tagged } : m,
          ),
        );
        onNotice(`@${editing.handle} updated.`);
        setEditing(null);
      }
    } finally {
      setBusy(false);
    }
  };

  if (editing || creating) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <div>
            <div className="mono text-[8px] tracked text-blood">
              {creating ? "NEW MEMBER" : `EDITING ${editing?.code}`}
            </div>
            <h2 className="mt-1 text-[17px] font-semibold text-bone">
              {creating ? "Add member" : editing?.realName}
            </h2>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setCreating(false);
              }}
              className={btn}
            >
              CANCEL
            </button>
            <button type="button" onClick={save} disabled={busy} className={btnPrimary}>
              {busy ? "SAVING…" : "SAVE MEMBER"}
            </button>
          </div>
        </div>

        <Section title="Identity">
          <Field label="FULL NAME *">
            <input className={input} value={form.realName} onChange={(e) => setForm({ ...form, realName: e.target.value })} />
          </Field>
          <Field label="CTF HANDLE *">
            <input className={input} value={form.handle} onChange={(e) => setForm({ ...form, handle: e.target.value })} />
          </Field>
          <Field label="SPECIALISATION / ROLE">
            <input className={input} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} />
          </Field>
          <Field label="RANK">
            <select className={input} value={form.rank} onChange={(e) => setForm({ ...form, rank: e.target.value })}>
              {RANKS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </Field>
          <Field label="MEMBERSHIP STATUS">
            <select className={input} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="active">Active player</option>
              <option value="retired">Retired legend</option>
            </select>
          </Field>
          <Field label="LOCATION">
            <input className={input} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Cairo, EG" />
          </Field>
          <Field label="UNIVERSITY / ORGANISATION">
            <input className={input} value={form.affiliation} onChange={(e) => setForm({ ...form, affiliation: e.target.value })} />
          </Field>
          <Field label="PHOTO URL">
            <input className={input} value={form.avatarUrl} onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })} placeholder="https://…" />
          </Field>
          <div className="sm:col-span-2">
            <span className={label}>BIO</span>
            <textarea rows={3} className={`${input} mt-1.5 resize-none`} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <span className={label}>QUOTE</span>
            <input className={`${input} mt-1.5`} value={form.quote} onChange={(e) => setForm({ ...form, quote: e.target.value })} />
          </div>
        </Section>

        <Section title="Technical domains">
          <div className="sm:col-span-2 flex flex-wrap gap-1.5">
            {domains.map((d) => {
              const on = domainsSel.includes(d.slug);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() =>
                    setDomainsSel((prev) =>
                      prev.includes(d.slug) ? prev.filter((s) => s !== d.slug) : [...prev, d.slug],
                    )
                  }
                  className={`mono border px-2.5 py-1.5 text-[8px] tracked-sm transition-colors ${
                    on ? "border-blood bg-blood/10 text-bone" : "border-line text-ash hover:border-blood/40"
                  }`}
                >
                  {on ? "✓ " : ""}{d.label}
                </button>
              );
            })}
            {domains.length === 0 && (
              <span className="mono text-[9px] text-steel">CREATE DOMAINS FIRST.</span>
            )}
          </div>
        </Section>

        <Section title="Service record">
          {(
            [
              ["solvedFlags", "SOLVED FLAGS"],
              ["totalPoints", "TOTAL POINTS"],
              ["ctfsPlayed", "CTFS PLAYED"],
              ["firstBloods", "FIRST BLOODS"],
            ] as const
          ).map(([key, l]) => (
            <Field key={key} label={l}>
              <input type="number" min={0} className={input} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </Field>
          ))}
        </Section>

        <Section title="External links">
          <div className="sm:col-span-2 grid gap-3 sm:grid-cols-3">
            <Field label="GITHUB"><input className={input} value={form.github} onChange={(e) => setForm({ ...form, github: e.target.value })} placeholder="https://github.com/…" /></Field>
            <Field label="LINKEDIN"><input className={input} value={form.linkedin} onChange={(e) => setForm({ ...form, linkedin: e.target.value })} placeholder="https://linkedin.com/in/…" /></Field>
            <Field label="WRITEUPS"><input className={input} value={form.writeupsUrl} onChange={(e) => setForm({ ...form, writeupsUrl: e.target.value })} placeholder="https://…" /></Field>
          </div>
          <div className="sm:col-span-2 space-y-2">
            {links.map((l, i) => (
              <div key={i} className="grid gap-2 border border-line p-2 sm:grid-cols-[1fr_1fr_130px_32px]">
                <input className={input} placeholder="Label" value={l.label} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <input className={input} placeholder="https://…" value={l.url} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                <select className={input} value={l.category} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, category: e.target.value } : x)))}>
                  {LINK_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <button type="button" className={btn} onClick={() => setLinks(links.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
            <button type="button" className={btn} onClick={() => setLinks([...links, { label: "", url: "", category: "OTHER" }])}>
              + ADD LINK
            </button>
          </div>
        </Section>

        <Section title="Achievements & contributions">
          <div className="sm:col-span-2 space-y-2">
            {achievements.map((a, i) => (
              <div key={i} className="grid gap-2 border border-line p-2 sm:grid-cols-[1.4fr_1fr_70px_120px_32px]">
                <input className={input} placeholder="Title" value={a.title} onChange={(e) => setAchievements(achievements.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                <input className={input} placeholder="Detail" value={a.detail ?? ""} onChange={(e) => setAchievements(achievements.map((x, j) => (j === i ? { ...x, detail: e.target.value } : x)))} />
                <input className={input} placeholder="Year" value={a.year ?? ""} onChange={(e) => setAchievements(achievements.map((x, j) => (j === i ? { ...x, year: e.target.value } : x)))} />
                <select className={input} value={a.kind} onChange={(e) => setAchievements(achievements.map((x, j) => (j === i ? { ...x, kind: e.target.value } : x)))}>
                  {["CTF", "ROSTER", "COMMUNITY", "RESEARCH", "WRITEUP"].map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
                <button type="button" className={btn} onClick={() => setAchievements(achievements.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
            <button type="button" className={btn} onClick={() => setAchievements([...achievements, { title: "", detail: "", year: "", kind: "CTF" }])}>
              + ADD ACHIEVEMENT
            </button>
          </div>
        </Section>

        {editing && (
          <div className="mono flex flex-wrap gap-3 border border-line bg-panel/30 p-4 text-[9px] tracked text-steel">
            <span>MEMBER ID: <span className="text-bone">{editing.code}</span></span>
            <Link href={`/members/${encodeURIComponent(editing.code)}`} className="hover:text-blood" target="_blank">DIGITAL ID ↗</Link>
            <Link href={`/members/${encodeURIComponent(editing.code)}/badge`} className="hover:text-blood" target="_blank">PRINTABLE ID ↗</Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="mono text-[9px] tracked text-steel">
          {members.length} MEMBERS · {members.filter((m) => m.status === "retired").length} RETIRED
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="search members…" className={`${input} sm:w-[200px]`} />
          <button type="button" onClick={openCreate} className={btnPrimary}>+ ADD MEMBER</button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto border border-line">
        <table className="w-full min-w-[720px] border-collapse">
          <thead>
            <tr className="mono border-b border-line text-left text-[8px] tracked text-steel">
              <th className="px-3 py-2.5 font-normal">MEMBER</th>
              <th className="px-3 py-2.5 font-normal">STATUS</th>
              <th className="px-3 py-2.5 font-normal">DOMAINS</th>
              <th className="px-3 py-2.5 text-right font-normal">FLAGS</th>
              <th className="px-3 py-2.5 text-right font-normal">POINTS</th>
              <th className="px-3 py-2.5 text-right font-normal">IDS</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((m) => (
              <tr key={m.code} className="border-b border-line/70 last:border-0 hover:bg-white/[0.02]">
                <td className="px-3 py-3">
                  <button type="button" onClick={() => openEditor(m)} className="flex items-center gap-3 text-left">
                    <Avatar member={m} className="h-9 w-9 shrink-0" />
                    <span>
                      <span className="block text-[12px] text-bone">{m.realName}</span>
                      <span className="mono block text-[8px] tracked text-steel">@{m.handle} · {m.code}</span>
                    </span>
                  </button>
                </td>
                <td className="px-3 py-3">
                  <span className={`mono border px-1.5 py-0.5 text-[7px] tracked ${m.status === "retired" ? "border-line text-steel" : "border-signal/40 text-signal"}`}>
                    {m.status.toUpperCase()}
                  </span>
                </td>
                <td className="mono px-3 py-3 text-[8px] tracked text-ash">
                  {m.domains.map((d) => d.label).join(" · ") || "—"}
                </td>
                <td className="mono px-3 py-3 text-right text-[11px] text-bone">{m.solvedFlags ?? 0}</td>
                <td className="mono px-3 py-3 text-right text-[11px] text-bone">{(m.totalPoints ?? 0).toLocaleString("en-US")}</td>
                <td className="px-3 py-3 text-right">
                  <Link href={`/members/${encodeURIComponent(m.code)}/badge`} target="_blank" className="mono text-[8px] tracked text-blood hover:underline">
                    PRINT ↗
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mono mt-3 text-[8px] tracked text-steel">
        CLICK A MEMBER TO EDIT PROFILE, DOMAINS, LINKS AND ACHIEVEMENTS.
      </p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border border-line bg-coal p-4 sm:p-5">
      <h3 className="mono mb-3 border-b border-line pb-2 text-[9px] tracked text-blood">
        {title.toUpperCase()}
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}
function Field({ label: l, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className={label}>{l}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

/* ================================================================== */
/*  DOMAINS                                                            */
/* ================================================================== */
function DomainManager({
  domains,
  setDomains,
  onNotice,
}: {
  domains: Domain[];
  setDomains: React.Dispatch<React.SetStateAction<Domain[]>>;
  onNotice: (m: string) => void;
}) {
  const [label, setLabel] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  const add = async () => {
    if (!label.trim()) return;
    setBusy(true);
    const res = await fetch("/api/domains", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label, description }),
    });
    const data = await res.json();
    if (res.ok) {
      setDomains((prev) => [...prev, data.domain]);
      setLabel("");
      setDescription("");
      onNotice(`Domain "${data.domain.label}" created.`);
    } else onNotice(data.message || "Could not create the domain.");
    setBusy(false);
  };

  const update = async (d: Domain, body: Record<string, unknown>) => {
    const res = await fetch(`/api/domains/${d.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (res.ok) {
      setDomains((prev) => prev.map((x) => (x.id === d.id ? data.domain : x)));
      onNotice("Domain updated.");
    } else onNotice("Could not update the domain.");
  };

  const remove = async (d: Domain) => {
    const res = await fetch(`/api/domains/${d.id}`, { method: "DELETE" });
    if (res.ok) {
      setDomains((prev) => prev.filter((x) => x.id !== d.id));
      onNotice(`Domain "${d.label}" removed and unassigned from members.`);
    } else onNotice("Could not delete the domain.");
  };

  return (
    <div className="space-y-5">
      <div className="border border-line bg-coal p-4 sm:p-5">
        <h3 className="mono text-[9px] tracked text-blood">ADD TECHNICAL DOMAIN</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1.6fr_auto]">
          <input className={input} placeholder="Domain label" value={label} onChange={(e) => setLabel(e.target.value)} />
          <input className={input} placeholder="Short description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
          <button type="button" onClick={add} disabled={busy} className={btnPrimary}>ADD DOMAIN</button>
        </div>
      </div>

      <div className="divide-y divide-line border border-line">
        {domains.map((d) => (
          <div key={d.id} className="grid gap-2 bg-coal p-3 sm:grid-cols-[1.2fr_2fr_70px_80px_36px] sm:items-center">
            <input
              className={input}
              defaultValue={d.label}
              onBlur={(e) => e.target.value !== d.label && update(d, { label: e.target.value })}
            />
            <input
              className={input}
              defaultValue={d.description ?? ""}
              placeholder="Description"
              onBlur={(e) => e.target.value !== (d.description ?? "") && update(d, { description: e.target.value })}
            />
            <input
              type="number"
              className={input}
              defaultValue={d.sortOrder}
              onBlur={(e) => Number(e.target.value) !== d.sortOrder && update(d, { sortOrder: Number(e.target.value) })}
            />
            <span className="mono text-[8px] tracked text-steel">{d.slug}</span>
            <button type="button" onClick={() => remove(d)} className={btn}>✕</button>
          </div>
        ))}
      </div>
      <p className="mono text-[8px] tracked text-steel">
        EDIT LABELS INLINE — CHANGES SAVE ON BLUR. REMOVING A DOMAIN UNASSIGNS IT FROM EVERY MEMBER.
      </p>
    </div>
  );
}

/* ================================================================== */
/*  COMPETITIONS                                                       */
/* ================================================================== */
const blankComp = {
  name: "",
  organizer: "",
  year: String(new Date().getFullYear()),
  placement: "",
  achievement: "",
  solvedCount: "",
  resultsUrl: "",
  sortOrder: "0",
  visible: true,
};

/* ================================================================== */
/*  CONTENT                                                            */
/* ================================================================== */
function ContentManager({
  settings,
  setSettings,
  onNotice,
}: {
  settings: SiteSettings;
  setSettings: React.Dispatch<React.SetStateAction<SiteSettings>>;
  onNotice: (m: string) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);

  const save = async (section: keyof SiteSettings) => {
    setBusy(section);
    const res = await fetch("/api/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: section, value: settings[section] }),
    });
    const data = await res.json();
    if (res.ok) {
      setSettings(data.settings);
      onNotice(`${section} saved.`);
    } else onNotice(data.message || "Could not save.");
    setBusy(null);
  };

  const reset = async (section: keyof SiteSettings) => {
    const res = await fetch(`/api/content?key=${section}`, { method: "DELETE" });
    if (res.ok) {
      const d = await res.json();
      setSettings(d.settings);
      onNotice(`${section} reset to defaults.`);
    }
  };

  const set = (section: keyof SiteSettings, key: string, value: string | number | null) =>
    setSettings((prev) => ({ ...prev, [section]: { ...prev[section], [key]: value } }));

  return (
    <div className="space-y-5">
      <div className="border border-line bg-coal p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="mono text-[9px] tracked text-blood">CORE METRICS & LABELS</h3>
          <div className="flex gap-2">
            <button type="button" onClick={() => reset("stats")} className={btn}>RESET</button>
            <button type="button" onClick={() => save("stats")} disabled={busy === "stats"} className={btnPrimary}>
              {busy === "stats" ? "SAVING…" : "SAVE METRICS"}
            </button>
          </div>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(
            [
              ["activeOperators", "Active operators"],
              ["flagCaptures", "Flag captures"],
              ["ctfBlades", "CTF blades"],
              ["firstBloods", "First bloods"],
            ] as const
          ).map(([key, l]) => (
            <label key={key} className="block">
              <span className={label}>{l.toUpperCase()}</span>
              <input
                type="number"
                className={`${input} mt-1.5`}
                value={settings.stats[key] ?? ""}
                placeholder="Auto from roster"
                onChange={(e) => set("stats", key, e.target.value === "" ? null : Number(e.target.value))}
              />
            </label>
          ))}
        </div>
        <p className="mono mt-2 text-[8px] tracked text-steel">LEAVE EMPTY TO DERIVE FROM LIVE DATA.</p>
      </div>

      <div className="border border-line bg-coal p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="mono text-[9px] tracked text-blood">BRANDING & HEADLINE</h3>
          <div className="flex gap-2">
            <button type="button" onClick={() => reset("branding")} className={btn}>RESET</button>
            <button type="button" onClick={() => save("branding")} disabled={busy === "branding"} className={btnPrimary}>
              {busy === "branding" ? "SAVING…" : "SAVE BRANDING"}
            </button>
          </div>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {(
            [
              ["logoPath", "Header logo path"],
              ["slogan", "Slogan"],
              ["heroLine1", "Hero line 1"],
              ["heroLine2", "Hero line 2"],
              ["heroLine3", "Hero line 3"],
            ] as const
          ).map(([key, l]) => (
            <label key={key} className="block">
              <span className={label}>{l.toUpperCase()}</span>
              <input className={`${input} mt-1.5`} value={String(settings.branding[key])} onChange={(e) => set("branding", key, e.target.value)} />
            </label>
          ))}
          <div className="sm:col-span-2">
            <span className={label}>HERO DESCRIPTION</span>
            <textarea rows={2} className={`${input} mt-1.5 resize-none`} value={settings.branding.heroDescription} onChange={(e) => set("branding", "heroDescription", e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <span className={label}>CTA DESCRIPTION</span>
            <textarea rows={2} className={`${input} mt-1.5 resize-none`} value={settings.branding.ctaDescription} onChange={(e) => set("branding", "ctaDescription", e.target.value)} />
          </div>
        </div>
      </div>

      <div className="border border-line bg-coal p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="mono text-[9px] tracked text-blood">SECTION COPY</h3>
          <div className="flex gap-2">
            <button type="button" onClick={() => reset("sections")} className={btn}>RESET</button>
            <button type="button" onClick={() => save("sections")} disabled={busy === "sections"} className={btnPrimary}>
              {busy === "sections" ? "SAVING…" : "SAVE COPY"}
            </button>
          </div>
        </div>
        <div className="mt-3 space-y-3">
          <input className={input} value={settings.sections.timelineHeading} onChange={(e) => set("sections", "timelineHeading", e.target.value)} />
          {(
            [
              ["briefLead", "Brief lead"],
              ["briefParagraph", "Brief paragraph"],
              ["methodIntro", "Methodology intro"],
            ] as const
          ).map(([key, l]) => (
            <label key={key} className="block">
              <span className={label}>{l.toUpperCase()}</span>
              <textarea rows={2} className={`${input} mt-1.5 resize-none`} value={settings.sections[key]} onChange={(e) => set("sections", key, e.target.value)} />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ================================================================== */
/*  TIMELINE                                                           */
/* ================================================================== */
function TimelineManager({
  entries,
  setEntries,
  onNotice,
}: {
  entries: TimelineEntry[];
  setEntries: React.Dispatch<React.SetStateAction<TimelineEntry[]>>;
  onNotice: (m: string) => void;
}) {
  const [form, setForm] = useState({ year: "", title: "", description: "", codeSnippet: "", sortOrder: "1", status: "published", visible: true });
  const [busy, setBusy] = useState(false);

  const add = async () => {
    if (!form.year.trim() || !form.title.trim()) return;
    setBusy(true);
    const res = await fetch("/api/timeline", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, sortOrder: Number(form.sortOrder) || 0 }),
    });
    const data = await res.json();
    if (res.ok) {
      setEntries((prev) => [...prev, data.entry]);
      setForm({ year: "", title: "", description: "", codeSnippet: "", sortOrder: "1", status: "published", visible: true });
      onNotice("Log entry added.");
    } else onNotice(data.message || "Could not add the entry.");
    setBusy(false);
  };

  const patch = async (id: number, body: Record<string, unknown>) => {
    const res = await fetch(`/api/timeline/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (res.ok) {
      setEntries((prev) => prev.map((e) => (e.id === id ? data.entry : e)));
      onNotice("Log entry updated.");
    } else onNotice("Could not update the entry.");
  };

  const remove = async (id: number) => {
    const res = await fetch(`/api/timeline/${id}`, { method: "DELETE" });
    if (res.ok) {
      setEntries((prev) => prev.filter((e) => e.id !== id));
      onNotice("Log entry removed.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="border border-line bg-coal p-4 sm:p-5">
        <h3 className="mono text-[9px] tracked text-blood">ADD HISTORY ENTRY</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <input className={input} placeholder="Year" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} />
          <input className={input} placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className={input} placeholder="Code / snippet (optional)" value={form.codeSnippet} onChange={(e) => setForm({ ...form, codeSnippet: e.target.value })} />
          <input className={input} placeholder="Sort order" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
          <div className="sm:col-span-2">
            <textarea rows={2} className={`${input} resize-none`} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <button type="button" onClick={add} disabled={busy} className={btnPrimary}>ADD ENTRY</button>
        </div>
      </div>

      <div className="divide-y divide-line border border-line">
        {entries.map((e) => (
          <div key={e.id} className="grid gap-2 bg-coal p-3 lg:grid-cols-[70px_1.2fr_2fr_70px_auto] lg:items-center">
            <input className={input} defaultValue={e.year} onBlur={(ev) => ev.target.value !== e.year && patch(e.id, { year: ev.target.value })} />
            <input className={input} defaultValue={e.title} onBlur={(ev) => ev.target.value !== e.title && patch(e.id, { title: ev.target.value })} />
            <input className={input} defaultValue={e.description} onBlur={(ev) => ev.target.value !== e.description && patch(e.id, { description: ev.target.value })} />
            <input className={input} type="number" defaultValue={e.sortOrder} onBlur={(ev) => Number(ev.target.value) !== e.sortOrder && patch(e.id, { sortOrder: Number(ev.target.value) })} />
            <div className="flex gap-1">
              <button type="button" onClick={() => patch(e.id, { visible: !e.visible })} className={btn}>{e.visible ? "HIDE" : "SHOW"}</button>
              <button type="button" onClick={() => patch(e.id, { status: e.status === "published" ? "draft" : "published" })} className={btn}>
                {e.status === "published" ? "DRAFT" : "PUBLISH"}
              </button>
              <button type="button" onClick={() => remove(e.id)} className={btn}>✕</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

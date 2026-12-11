/**
 * PostgreSQL → Firestore field mapping. PURE module (no I/O) so it can be
 * unit-tested and reused by the dry-run, the apply step and the validator.
 */
import { COMPETITION_DEFAULTS, MEMBER_DEFAULTS } from "../../src/lib/firebase/defaults";

export type Row = Record<string, unknown>;

export type RawTables = {
  members: Row[];
  domains: Row[];
  member_domains: Row[];
  member_links: Row[];
  member_achievements: Row[];
  competitions: Row[];
  competition_results: Row[];
  competition_challenges: Row[];
  users: Row[];
  admin_allowlist: Row[];
  applications: Row[];
  site_settings: Row[];
  timeline_entries: Row[];
  /** Ephemeral tables: counted, never migrated. */
  sessions: Row[];
  oauth_states: Row[];
};

export type PlannedDoc = { path: string; data: Record<string, unknown> };

export type TableReport = { source: number; planned: number; skipped: number };

export type Plan = {
  docs: PlannedDoc[];
  /** Next numeric id per counter (max legacy id + 1). */
  counters: Record<string, number>;
  warnings: string[];
  report: Record<string, TableReport>;
  /** users/legacy-N docs, flagged so the runner can skip adopted accounts. */
  legacyUserPaths: Set<string>;
};

const snakeToCamel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

/** snake_case row → camelCase object (values untouched). */
export function camel(row: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) out[snakeToCamel(k)] = v === undefined ? null : v;
  return out;
}

const safeId = (v: unknown) => typeof v === "string" && v.length > 0 && v.length <= 200 && !v.includes("/");

export function buildPlan(t: RawTables): Plan {
  const docs: PlannedDoc[] = [];
  const warnings: string[] = [];
  const report: Record<string, TableReport> = {};
  const counters: Record<string, number> = {};
  const legacyUserPaths = new Set<string>();

  const rep = (name: string, source: number) => (report[name] = { source, planned: 0, skipped: 0 });
  const bump = (name: string, id: unknown) => {
    const n = Number(id);
    if (Number.isFinite(n)) counters[name] = Math.max(counters[name] ?? 1, n + 1);
  };
  const push = (r: TableReport, path: string, data: Record<string, unknown>) => {
    docs.push({ path, data });
    r.planned += 1;
  };

  /* ---- domains ---- */
  const rDomains = rep("domains", t.domains.length);
  const slugByDomainId = new Map<number, { slug: string; sortOrder: number }>();
  for (const raw of t.domains) {
    const d = camel(raw);
    if (!d.slug || d.id == null) {
      warnings.push(`domains: row without id/slug skipped (${JSON.stringify(raw).slice(0, 80)})`);
      rDomains.skipped += 1;
      continue;
    }
    slugByDomainId.set(Number(d.id), { slug: String(d.slug), sortOrder: Number(d.sortOrder ?? 0) });
    bump("domains", d.id);
    push(rDomains, `domains/${d.id}`, { description: null, sortOrder: 0, visible: true, ...d });
  }

  /* ---- member → domain slugs (join table folded into the member) ---- */
  const rJoin = rep("member_domains", t.member_domains.length);
  const slugsByMemberId = new Map<number, string[]>();
  for (const raw of t.member_domains) {
    const j = camel(raw);
    const dom = slugByDomainId.get(Number(j.domainId));
    if (!dom) {
      warnings.push(`member_domains: domain ${j.domainId} not found (member ${j.memberId}) — link skipped`);
      rJoin.skipped += 1;
      continue;
    }
    const arr = slugsByMemberId.get(Number(j.memberId)) ?? [];
    if (!arr.includes(dom.slug)) arr.push(dom.slug);
    slugsByMemberId.set(Number(j.memberId), arr);
    rJoin.planned += 1; // folded into members.domainSlugs
  }
  const orderOf = (slug: string) =>
    [...slugByDomainId.values()].find((d) => d.slug === slug)?.sortOrder ?? 0;
  for (const [id, arr] of slugsByMemberId) slugsByMemberId.set(id, arr.sort((a, b) => orderOf(a) - orderOf(b)));

  /* ---- members (doc id = member code) ---- */
  const rMembers = rep("members", t.members.length);
  const codeByMemberId = new Map<number, string>();
  for (const raw of t.members) {
    const m = camel(raw);
    if (!safeId(m.code) || m.id == null) {
      warnings.push(`members: id ${m.id} has an unusable code — skipped`);
      rMembers.skipped += 1;
      continue;
    }
    codeByMemberId.set(Number(m.id), String(m.code));
    bump("members", m.id);
    push(rMembers, `members/${m.code}`, {
      ...MEMBER_DEFAULTS,
      ...m,
      specialties: Array.isArray(m.specialties) ? m.specialties : [],
      domainSlugs: slugsByMemberId.get(Number(m.id)) ?? [],
    });
  }

  /* ---- member subcollections ---- */
  const sub = (table: "member_links" | "member_achievements", name: "links" | "achievements") => {
    const r = rep(table, t[table].length);
    for (const raw of t[table]) {
      const row = camel(raw);
      const code = codeByMemberId.get(Number(row.memberId));
      if (!code) {
        warnings.push(`${table}: id ${row.id} references missing member ${row.memberId} — skipped`);
        r.skipped += 1;
        continue;
      }
      bump(name, row.id);
      push(r, `members/${code}/${name}/${row.id}`, row);
    }
  };
  sub("member_links", "links");
  sub("member_achievements", "achievements");

  /* ---- competitions + subcollections ---- */
  const rComp = rep("competitions", t.competitions.length);
  const compIds = new Set<number>();
  for (const raw of t.competitions) {
    const c = camel(raw);
    if (c.id == null) {
      rComp.skipped += 1;
      continue;
    }
    compIds.add(Number(c.id));
    bump("competitions", c.id);
    push(rComp, `competitions/${c.id}`, {
      ...COMPETITION_DEFAULTS,
      ...c,
      historicalPlacements: Array.isArray(c.historicalPlacements) ? c.historicalPlacements : [],
      channels: Array.isArray(c.channels) ? c.channels : [],
    });
  }
  const csub = (table: "competition_results" | "competition_challenges", name: "results" | "challenges") => {
    const r = rep(table, t[table].length);
    for (const raw of t[table]) {
      const row = camel(raw);
      if (!compIds.has(Number(row.competitionId))) {
        warnings.push(`${table}: id ${row.id} references missing competition ${row.competitionId} — skipped`);
        r.skipped += 1;
        continue;
      }
      bump(name, row.id);
      push(r, `competitions/${row.competitionId}/${name}/${row.id}`, row);
    }
  };
  csub("competition_results", "results");
  csub("competition_challenges", "challenges");

  /* ---- users (become legacy-N docs; adopted on first Firebase sign-in) ---- */
  const rUsers = rep("users", t.users.length);
  for (const raw of t.users) {
    const u = camel(raw);
    const email = String(u.email ?? "").trim().toLowerCase();
    if (!email || u.id == null) {
      rUsers.skipped += 1;
      warnings.push(`users: id ${u.id} has no email — skipped`);
      continue;
    }
    const id = `legacy-${u.id}`;
    legacyUserPaths.add(`users/${id}`);
    push(rUsers, `users/${id}`, {
      id,
      email,
      emailVerified: u.emailVerified === true,
      displayName: u.displayName ?? null,
      avatarUrl: u.avatarUrl ?? null,
      googleSub: u.googleSub ?? null,
      role: u.role ?? "USER",
      handle: u.handle ?? null,
      createdAt: u.createdAt ?? new Date(),
      lastLoginAt: u.lastLoginAt ?? null,
      legacyId: Number(u.id),
    });
  }

  /* ---- admin allowlist (doc id = email) ---- */
  const rAllow = rep("admin_allowlist", t.admin_allowlist.length);
  for (const raw of t.admin_allowlist) {
    const a = camel(raw);
    const email = String(a.email ?? "").trim().toLowerCase();
    if (!safeId(email)) {
      rAllow.skipped += 1;
      continue;
    }
    push(rAllow, `adminAllowlist/${email}`, { email, role: a.role ?? "ADMIN", note: a.note ?? null, createdAt: a.createdAt ?? new Date() });
  }

  /* ---- applications ---- */
  const rApp = rep("applications", t.applications.length);
  for (const raw of t.applications) {
    const a = camel(raw);
    if (a.id == null) {
      rApp.skipped += 1;
      continue;
    }
    bump("applications", a.id);
    push(rApp, `applications/${a.id}`, {
      ...a,
      platforms: Array.isArray(a.platforms) ? a.platforms : [],
      domains: Array.isArray(a.domains) ? a.domains : [],
    });
  }

  /* ---- site settings (doc id = key) ---- */
  const rSet = rep("site_settings", t.site_settings.length);
  for (const raw of t.site_settings) {
    const s = camel(raw);
    if (!safeId(s.key)) {
      rSet.skipped += 1;
      continue;
    }
    push(rSet, `siteSettings/${s.key}`, { key: s.key, value: s.value, updatedAt: s.updatedAt ?? new Date() });
  }

  /* ---- timeline ---- */
  const rTl = rep("timeline_entries", t.timeline_entries.length);
  for (const raw of t.timeline_entries) {
    const e = camel(raw);
    if (e.id == null) {
      rTl.skipped += 1;
      continue;
    }
    bump("timeline", e.id);
    push(rTl, `timeline/${e.id}`, e);
  }

  /* ---- ephemeral ---- */
  report.sessions = { source: t.sessions.length, planned: 0, skipped: t.sessions.length };
  report.oauth_states = { source: t.oauth_states.length, planned: 0, skipped: t.oauth_states.length };

  return { docs, counters, warnings, report, legacyUserPaths };
}

/** Canonical comparable form (Dates/Timestamps → ISO, sorted keys, no undefined). */
export function comparable(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === "object" && "toDate" in (value as object) && typeof (value as { toDate: unknown }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (Array.isArray(value)) return value.map(comparable);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value as object).sort()) {
      const v = (value as Record<string, unknown>)[k];
      if (v !== undefined) out[k] = comparable(v);
    }
    return out;
  }
  return value;
}

export const sameDoc = (a: unknown, b: unknown) =>
  JSON.stringify(comparable(a)) === JSON.stringify(comparable(b));

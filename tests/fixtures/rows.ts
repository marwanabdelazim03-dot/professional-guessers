import type { RawTables } from "../../scripts/lib/mapping";

const d = (s: string) => new Date(s);

/** Small but representative legacy dataset (incl. an orphan row and ephemeral tables). */
export const FIXTURE: RawTables = {
  domains: [
    { id: 1, slug: "web", label: "Web Exploitation", description: "x", sort_order: 1, visible: true, created_at: d("2026-01-01T00:00:00Z") },
    { id: 2, slug: "crypto", label: "Cryptography", description: null, sort_order: 2, visible: true, created_at: d("2026-01-01T00:00:00Z") },
  ],
  members: [
    { id: 7, code: "PG-AAAA-BBBB-CC", handle: "alpha", real_name: "Alpha One", role: "WEB", rank: "OPERATOR", status: "active", visible: true, core_team: true, flags_captured: 5, solved_flags: 4, total_points: 900, ctfs_played: 3, first_bloods: 1, specialties: ["web", "osint"], accent: "#FF2D2D", joined_at: d("2026-01-01T00:00:00Z"), retired_at: null, created_at: d("2026-01-02T10:00:00Z") },
    { id: 9, code: "PG-DDDD-EEEE-FF", handle: "beta", real_name: "Beta Two", role: "CRYPTO", status: "retired", visible: false, core_team: false, specialties: null, joined_at: d("2025-05-05T05:05:05Z"), retired_at: d("2026-02-02T00:00:00Z"), created_at: d("2025-05-05T05:05:05Z") },
  ],
  member_domains: [
    { id: 1, member_id: 7, domain_id: 2 },
    { id: 2, member_id: 7, domain_id: 1 },
    { id: 3, member_id: 9, domain_id: 99 }, // dangling domain
  ],
  member_links: [
    { id: 4, member_id: 7, label: "GitHub", category: "CODE", url: "https://github.com/alpha", sort_order: 1 },
    { id: 5, member_id: 404, label: "Orphan", category: "OTHER", url: "https://x.y", sort_order: 1 },
  ],
  member_achievements: [
    { id: 2, member_id: 7, title: "Top 10", detail: null, year: "2026", kind: "CTF", evidence_url: null, sort_order: 1 },
  ],
  competitions: [
    { id: 3, slug: "spooky-2026", name: "SpookyCTF 2026", year: "2026", placement: "50", team_score: "6019", score_unit: "points", verification: "VERIFIED", visible: true, sort_order: 1, historical_placements: [{ label: "Day 1", value: "70" }], channels: [], created_at: d("2026-03-03T03:03:03Z") },
    { id: 4, slug: null, name: "TRP Event", year: "2026", placement: "", team_score: "12", score_unit: "TRP", verification: "UNVERIFIED", visible: false, sort_order: 2, historical_placements: null, channels: null, created_at: d("2026-03-04T00:00:00Z") },
  ],
  competition_results: [
    { id: 11, competition_id: 3, handle: "alpha", member_id: 7, score: "300", solved: 4, individual_rank: "2", verified: true, note: null, sort_order: 1 },
    { id: 12, competition_id: 77, handle: "ghost", member_id: null, score: null, solved: null, individual_rank: null, verified: false, note: null, sort_order: 1 }, // orphan
  ],
  competition_challenges: [
    { id: 21, competition_id: 3, name: "baby-web", category: "web", points: "100", solver_handle: "alpha", writeup_url: null, sort_order: 1 },
  ],
  users: [
    { id: 1, email: "Admin@Example.com", email_verified: true, display_name: "Admin", avatar_url: null, google_sub: "sub-1", role: "ADMIN", handle: null, created_at: d("2026-01-10T00:00:00Z"), last_login_at: d("2026-12-01T00:00:00Z") },
    { id: 2, email: "user@example.com", email_verified: false, display_name: null, avatar_url: null, google_sub: null, role: "USER", handle: "u", created_at: d("2026-02-10T00:00:00Z"), last_login_at: null },
  ],
  admin_allowlist: [{ email: "Boss@Example.com", role: "ADMIN", note: "captain", created_at: d("2026-01-01T00:00:00Z") }],
  applications: [
    { id: 5, full_name: "App Licant", email: "a@b.co", country: "EG", city: "Sohag", university: "SNU", academic_year: "2", handle: "al", platforms: ["htb"], domains: ["web"], motivation: "because", status: "PENDING", experience_level: "beginner", created_at: d("2026-04-01T00:00:00Z"), updated_at: d("2026-04-01T00:00:00Z") },
  ],
  site_settings: [{ key: "branding", value: { name: "PG", tags: ["a", "b"] }, updated_at: d("2026-05-05T00:00:00Z") }],
  timeline_entries: [
    { id: 6, year: "2021", title: "Start", description: "hello", code_snippet: "PG{x}", sort_order: 1, status: "published", visible: true, created_at: d("2026-01-01T00:00:00Z"), updated_at: d("2026-01-01T00:00:00Z") },
  ],
  sessions: [{ id: 1, token_hash: "h", user_id: 1 }],
  oauth_states: [],
};

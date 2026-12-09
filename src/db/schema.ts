import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export const members = pgTable("pg_members", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 24 }).notNull().unique(),
  handle: varchar("handle", { length: 40 }).notNull().unique(),
  realName: varchar("real_name", { length: 80 }).notNull(),
  role: varchar("role", { length: 48 }).notNull(),
  rank: varchar("rank", { length: 32 }).notNull().default("OPERATOR"),
  status: varchar("status", { length: 12 }).notNull().default("active"),
  affiliation: varchar("affiliation", { length: 120 }),
  location: varchar("location", { length: 120 }),
  quote: text("quote"),
  bio: text("bio"),
  specialties: jsonb("specialties").$type<string[]>().default([]),
  avatarUrl: text("avatar_url"),
  accent: varchar("accent", { length: 7 }).notNull().default("#E01818"),
  linkedin: text("linkedin"),
  github: text("github"),
  writeupsUrl: text("writeups_url"),
  flagsCaptured: integer("flags_captured").notNull().default(0),
  solvedFlags: integer("solved_flags").notNull().default(0),
  totalPoints: integer("total_points").notNull().default(0),
  ctfsPlayed: integer("ctfs_played").notNull().default(0),
  firstBloods: integer("first_bloods").notNull().default(0),
  /** Public roster visibility. Demo/sample rows are retained but hidden. */
  visible: boolean("visible").notNull().default(true),
  /** Marks the official core competitive team. */
  coreTeam: boolean("core_team").notNull().default(false),
  position: varchar("position", { length: 80 }),
  joinedAt: timestamp("joined_at").notNull().defaultNow(),
  retiredAt: timestamp("retired_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Reusable technical domain taxonomy (admin managed). */
export const domains = pgTable("pg_domains", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  label: varchar("label", { length: 80 }).notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
  visible: boolean("visible").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Many-to-many: a member can belong to several domains. */
export const memberDomains = pgTable("pg_member_domains", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull(),
  domainId: integer("domain_id").notNull(),
});

export type LinkCategory =
  | "SOCIAL"
  | "CODE"
  | "WRITEUPS"
  | "RESEARCH"
  | "PROJECT"
  | "OTHER";

export const memberLinks = pgTable("pg_member_links", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull(),
  label: varchar("label", { length: 80 }).notNull(),
  category: varchar("category", { length: 24 }).notNull().default("OTHER"),
  url: text("url").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const memberAchievements = pgTable("pg_member_achievements", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  detail: text("detail"),
  year: varchar("year", { length: 12 }),
  kind: varchar("kind", { length: 24 }).notNull().default("CTF"),
  evidenceUrl: text("evidence_url"),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** Competition history shown publicly + managed in admin. */
export const competitions = pgTable("pg_competitions", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 120 }),
  name: varchar("name", { length: 160 }).notNull(),
  organizer: varchar("organizer", { length: 160 }),
  year: varchar("year", { length: 12 }).notNull().default(""),
  competitionType: varchar("competition_type", { length: 80 }),
  eventDate: varchar("event_date", { length: 40 }),
  durationHours: integer("duration_hours"),
  registrationPlatform: varchar("registration_platform", { length: 80 }),
  placement: varchar("placement", { length: 32 }).notNull().default(""),
  participatingTeams: integer("participating_teams"),
  /** Stored as text so non-numeric units (e.g. TRP) are never coerced. */
  teamScore: varchar("team_score", { length: 40 }),
  scoreUnit: varchar("score_unit", { length: 24 }).notNull().default("points"),
  achievement: text("achievement"),
  solvedCount: integer("solved_count"),
  totalChallenges: integer("total_challenges"),
  qualification: text("qualification"),
  finalsLocation: varchar("finals_location", { length: 160 }),
  finalsInstitution: varchar("finals_institution", { length: 200 }),
  finalsAttended: varchar("finals_attended", { length: 24 }),
  resultsUrl: text("results_url"),
  logoUrl: text("logo_url"),
  certificateUrl: text("certificate_url"),
  /** VERIFIED | UNVERIFIED | PARTICIPATION */
  verification: varchar("verification", { length: 16 }).notNull().default("UNVERIFIED"),
  verificationNote: text("verification_note"),
  /** Non-final leaderboard snapshots, kept separate from the final placement. */
  historicalPlacements: jsonb("historical_placements")
    .$type<{ label: string; value: string }[]>()
    .default([]),
  channels: jsonb("channels")
    .$type<{ name: string; completion: string | null }[]>()
    .default([]),
  notes: text("notes"),
  sortOrder: integer("sort_order").notNull().default(0),
  visible: boolean("visible").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Per-player results inside one competition. Units stay competition-specific. */
export const competitionResults = pgTable("pg_competition_results", {
  id: serial("id").primaryKey(),
  competitionId: integer("competition_id").notNull(),
  handle: varchar("handle", { length: 80 }).notNull(),
  memberId: integer("member_id"),
  score: varchar("score", { length: 40 }),
  solved: integer("solved"),
  individualRank: varchar("individual_rank", { length: 32 }),
  verified: boolean("verified").notNull().default(false),
  note: text("note"),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** Challenge-level records, solvers and writeups. */
export const competitionChallenges = pgTable("pg_competition_challenges", {
  id: serial("id").primaryKey(),
  competitionId: integer("competition_id").notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  category: varchar("category", { length: 60 }),
  points: varchar("points", { length: 24 }),
  solverHandle: varchar("solver_handle", { length: 80 }),
  writeupUrl: text("writeup_url"),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** Platform accounts. Roles live here — never in the browser. */
export const users = pgTable("pg_users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 200 }).notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  displayName: varchar("display_name", { length: 120 }),
  avatarUrl: text("avatar_url"),
  googleSub: varchar("google_sub", { length: 120 }).unique(),
  /** USER | ADMIN */
  role: varchar("role", { length: 16 }).notNull().default("USER"),
  handle: varchar("handle", { length: 80 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at"),
});

/** Server-side sessions; only a hash of the token is stored. */
export const sessions = pgTable("pg_sessions", {
  id: serial("id").primaryKey(),
  tokenHash: varchar("token_hash", { length: 80 }).notNull().unique(),
  userId: integer("user_id").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Short-lived OAuth state + PKCE verifier (single use). */
export const oauthStates = pgTable("pg_oauth_states", {
  state: varchar("state", { length: 80 }).primaryKey(),
  codeVerifier: varchar("code_verifier", { length: 160 }).notNull(),
  nonce: varchar("nonce", { length: 80 }).notNull(),
  redirectTo: varchar("redirect_to", { length: 200 }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Server-side admin bootstrap allowlist (verified emails only). */
export const adminAllowlist = pgTable("pg_admin_allowlist", {
  email: varchar("email", { length: 200 }).primaryKey(),
  role: varchar("role", { length: 16 }).notNull().default("ADMIN"),
  note: varchar("note", { length: 200 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Recruitment applications (private; admin only). */
export const applications = pgTable("pg_applications", {
  id: serial("id").primaryKey(),
  fullName: varchar("full_name", { length: 120 }).notNull(),
  email: varchar("email", { length: 160 }).notNull(),
  country: varchar("country", { length: 80 }).notNull().default(""),
  city: varchar("city", { length: 80 }).notNull().default(""),
  university: varchar("university", { length: 160 }).notNull().default(""),
  academicYear: varchar("academic_year", { length: 60 }).notNull().default(""),
  handle: varchar("handle", { length: 80 }).notNull().default(""),
  platforms: jsonb("platforms").$type<string[]>().default([]),
  domains: jsonb("domains").$type<string[]>().default([]),
  otherInterests: text("other_interests"),
  experienceLevel: varchar("experience_level", { length: 40 }).notNull().default(""),
  previousCompetitions: text("previous_competitions"),
  previousTeams: text("previous_teams"),
  github: text("github"),
  linkedin: text("linkedin"),
  portfolio: text("portfolio"),
  writeupsUrl: text("writeups_url"),
  projects: text("projects"),
  certifications: text("certifications"),
  motivation: text("motivation").notNull(),
  contribution: text("contribution"),
  learningGoals: text("learning_goals"),
  teamAvailability: varchar("team_availability", { length: 40 }),
  timeCommitment: varchar("time_commitment", { length: 60 }),
  status: varchar("status", { length: 20 }).notNull().default("PENDING"),
  adminNotes: text("admin_notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Editable platform metrics, labels and dynamic copy blocks. */
export const siteSettings = pgTable("pg_site_settings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const timelineEntries = pgTable("pg_timeline_entries", {
  id: serial("id").primaryKey(),
  year: varchar("year", { length: 8 }).notNull(),
  title: varchar("title", { length: 180 }).notNull(),
  description: text("description").notNull().default(""),
  codeSnippet: text("code_snippet"),
  sortOrder: integer("sort_order").notNull().default(0),
  status: varchar("status", { length: 16 }).notNull().default("published"),
  visible: boolean("visible").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type Member = typeof members.$inferSelect;
export type NewMember = typeof members.$inferInsert;
export type Domain = typeof domains.$inferSelect;
export type MemberLink = typeof memberLinks.$inferSelect;
export type MemberAchievement = typeof memberAchievements.$inferSelect;
export type Competition = typeof competitions.$inferSelect;
export type Application = typeof applications.$inferSelect;
export type TimelineEntry = typeof timelineEntries.$inferSelect;
export type SiteSetting = typeof siteSettings.$inferSelect;
export type CompetitionResult = typeof competitionResults.$inferSelect;
export type CompetitionChallenge = typeof competitionChallenges.$inferSelect;
export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;

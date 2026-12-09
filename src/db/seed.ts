import { inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  adminAllowlist,
  competitionResults,
  competitions,
  domains,
  memberAchievements,
  memberDomains,
  memberLinks,
  members,
  siteSettings,
  timelineEntries,
} from "@/db/schema";
import { SITE_SETTINGS_DEFAULTS } from "@/lib/site";

/**
 * Idempotent bootstrap. New deployments get the full tables; existing ones
 * receive additive columns only. No data is ever dropped or rewritten.
 */
const DDL = `
CREATE TABLE IF NOT EXISTS pg_members (
  id serial PRIMARY KEY,
  code varchar(24) NOT NULL UNIQUE,
  handle varchar(40) NOT NULL UNIQUE,
  real_name varchar(80) NOT NULL,
  role varchar(48) NOT NULL,
  rank varchar(32) NOT NULL DEFAULT 'OPERATOR',
  status varchar(12) NOT NULL DEFAULT 'active',
  affiliation varchar(120),
  quote text,
  bio text,
  specialties jsonb DEFAULT '[]'::jsonb,
  avatar_url text,
  accent varchar(7) NOT NULL DEFAULT '#E01818',
  flags_captured integer NOT NULL DEFAULT 0,
  solved_flags integer NOT NULL DEFAULT 0,
  total_points integer NOT NULL DEFAULT 0,
  ctfs_played integer NOT NULL DEFAULT 0,
  first_bloods integer NOT NULL DEFAULT 0,
  joined_at timestamp NOT NULL DEFAULT now(),
  retired_at timestamp,
  created_at timestamp NOT NULL DEFAULT now()
);

ALTER TABLE pg_members ADD COLUMN IF NOT EXISTS solved_flags integer NOT NULL DEFAULT 0;
ALTER TABLE pg_members ADD COLUMN IF NOT EXISTS total_points integer NOT NULL DEFAULT 0;

ALTER TABLE pg_members ADD COLUMN IF NOT EXISTS location varchar(120);
ALTER TABLE pg_members ADD COLUMN IF NOT EXISTS linkedin text;
ALTER TABLE pg_members ADD COLUMN IF NOT EXISTS github text;
ALTER TABLE pg_members ADD COLUMN IF NOT EXISTS writeups_url text;

CREATE TABLE IF NOT EXISTS pg_domains (
  id serial PRIMARY KEY,
  slug varchar(64) NOT NULL UNIQUE,
  label varchar(80) NOT NULL,
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pg_member_domains (
  id serial PRIMARY KEY,
  member_id integer NOT NULL,
  domain_id integer NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS pg_member_domains_pair ON pg_member_domains (member_id, domain_id);

CREATE TABLE IF NOT EXISTS pg_member_links (
  id serial PRIMARY KEY,
  member_id integer NOT NULL,
  label varchar(80) NOT NULL,
  category varchar(24) NOT NULL DEFAULT 'OTHER',
  url text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pg_member_achievements (
  id serial PRIMARY KEY,
  member_id integer NOT NULL,
  title varchar(160) NOT NULL,
  detail text,
  year varchar(12),
  kind varchar(24) NOT NULL DEFAULT 'CTF',
  evidence_url text,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pg_competitions (
  id serial PRIMARY KEY,
  name varchar(160) NOT NULL,
  organizer varchar(160),
  year varchar(12) NOT NULL DEFAULT '',
  placement varchar(32) NOT NULL DEFAULT '',
  achievement text,
  solved_count integer,
  results_url text,
  sort_order integer NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pg_applications (
  id serial PRIMARY KEY,
  full_name varchar(120) NOT NULL,
  email varchar(160) NOT NULL,
  country varchar(80) NOT NULL DEFAULT '',
  city varchar(80) NOT NULL DEFAULT '',
  university varchar(160) NOT NULL DEFAULT '',
  academic_year varchar(60) NOT NULL DEFAULT '',
  handle varchar(80) NOT NULL DEFAULT '',
  platforms jsonb DEFAULT '[]'::jsonb,
  domains jsonb DEFAULT '[]'::jsonb,
  other_interests text,
  experience_level varchar(40) NOT NULL DEFAULT '',
  previous_competitions text,
  previous_teams text,
  github text,
  linkedin text,
  portfolio text,
  writeups_url text,
  projects text,
  certifications text,
  motivation text NOT NULL,
  contribution text,
  learning_goals text,
  team_availability varchar(40),
  time_commitment varchar(60),
  status varchar(20) NOT NULL DEFAULT 'PENDING',
  admin_notes text,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

ALTER TABLE pg_members ADD COLUMN IF NOT EXISTS visible boolean NOT NULL DEFAULT true;
ALTER TABLE pg_members ADD COLUMN IF NOT EXISTS core_team boolean NOT NULL DEFAULT false;
ALTER TABLE pg_members ADD COLUMN IF NOT EXISTS position varchar(80);

ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS slug varchar(120);
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS competition_type varchar(80);
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS event_date varchar(40);
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS duration_hours integer;
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS registration_platform varchar(80);
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS participating_teams integer;
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS team_score varchar(40);
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS score_unit varchar(24) NOT NULL DEFAULT 'points';
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS total_challenges integer;
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS qualification text;
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS finals_location varchar(160);
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS finals_institution varchar(200);
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS finals_attended varchar(24);
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS certificate_url text;
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS verification varchar(16) NOT NULL DEFAULT 'UNVERIFIED';
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS verification_note text;
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS historical_placements jsonb DEFAULT '[]'::jsonb;
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS channels jsonb DEFAULT '[]'::jsonb;
ALTER TABLE pg_competitions ADD COLUMN IF NOT EXISTS notes text;

CREATE TABLE IF NOT EXISTS pg_competition_results (
  id serial PRIMARY KEY,
  competition_id integer NOT NULL,
  handle varchar(80) NOT NULL,
  member_id integer,
  score varchar(40),
  solved integer,
  individual_rank varchar(32),
  verified boolean NOT NULL DEFAULT false,
  note text,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pg_competition_challenges (
  id serial PRIMARY KEY,
  competition_id integer NOT NULL,
  name varchar(160) NOT NULL,
  category varchar(60),
  points varchar(24),
  solver_handle varchar(80),
  writeup_url text,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pg_users (
  id serial PRIMARY KEY,
  email varchar(200) NOT NULL UNIQUE,
  email_verified boolean NOT NULL DEFAULT false,
  display_name varchar(120),
  avatar_url text,
  google_sub varchar(120) UNIQUE,
  role varchar(16) NOT NULL DEFAULT 'USER',
  handle varchar(80),
  created_at timestamp NOT NULL DEFAULT now(),
  last_login_at timestamp
);

CREATE TABLE IF NOT EXISTS pg_sessions (
  id serial PRIMARY KEY,
  token_hash varchar(80) NOT NULL UNIQUE,
  user_id integer NOT NULL,
  expires_at timestamp NOT NULL,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pg_oauth_states (
  state varchar(80) PRIMARY KEY,
  code_verifier varchar(160) NOT NULL,
  nonce varchar(80) NOT NULL,
  redirect_to varchar(200),
  expires_at timestamp NOT NULL,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pg_admin_allowlist (
  email varchar(200) PRIMARY KEY,
  role varchar(16) NOT NULL DEFAULT 'ADMIN',
  note varchar(200),
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pg_site_settings (
  key varchar(64) PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pg_timeline_entries (
  id serial PRIMARY KEY,
  year varchar(8) NOT NULL,
  title varchar(180) NOT NULL,
  description text NOT NULL DEFAULT '',
  code_snippet text,
  sort_order integer NOT NULL DEFAULT 0,
  status varchar(16) NOT NULL DEFAULT 'published',
  visible boolean NOT NULL DEFAULT true,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);`;

type Seed = {
  code: string;
  handle: string;
  realName: string;
  role: string;
  rank: string;
  status: string;
  affiliation: string;
  quote: string;
  bio: string;
  specialties: string[];
  accent: string;
  flagsCaptured: number;
  ctfsPlayed: number;
  firstBloods: number;
  joinedAt: string;
  retiredAt: string | null;
};

const SEEDS: Seed[] = [
  {
    code: "PG-8K3M-2QX7-VA",
    handle: "0xOracle",
    realName: "Youssef Adel",
    role: "WEB EXPLOITATION",
    rank: "FOUNDER",
    status: "active",
    affiliation: "Cairo, EG",
    quote: "The flag is a lie until proven otherwise.",
    bio: "Started Professional Guessers in a university lab with one broken laptop and a whiteboard full of wrong answers. Still convinced every challenge is a conversation with the author.",
    specialties: ["IDOR hunting", "SSRF chains", "Auth bypass"],
    accent: "#FF3434",
    flagsCaptured: 412,
    ctfsPlayed: 63,
    firstBloods: 41,
    joinedAt: "2021-09-14",
    retiredAt: null,
  },
  {
    code: "PG-4R9T-6BN1-KE",
    handle: "nullbyte_ghost",
    realName: "Mahmoud Sherif",
    role: "BINARY EXPLOITATION",
    rank: "CAPTAIN",
    status: "active",
    affiliation: "Alexandria, EG",
    quote: "I don't break binaries. I convince them they were never closed.",
    bio: "Heap whisperer. Wrote the team's pwntools automation layer at 3am during a 48-hour CTF and refuses to document it.",
    specialties: ["Heap feng shui", "ROP", "Kernel pwn"],
    accent: "#FF3434",
    flagsCaptured: 288,
    ctfsPlayed: 51,
    firstBloods: 33,
    joinedAt: "2021-11-02",
    retiredAt: null,
  },
  {
    code: "PG-7H2W-5DL8-XC",
    handle: "Sherlock_404",
    realName: "Nour El-Din Hassan",
    role: "FORENSICS & OSINT",
    rank: "OPERATOR",
    status: "active",
    affiliation: "Sohag National University",
    quote: "Nothing is deleted. It is only politely hidden.",
    bio: "Memory dumps, broken disks, and a suspicious amount of metadata. Finds the flag in the place everyone agreed to stop looking.",
    specialties: ["Memory forensics", "Timeline analysis", "Geoint"],
    accent: "#FF3434",
    flagsCaptured: 196,
    ctfsPlayed: 38,
    firstBloods: 19,
    joinedAt: "2022-03-19",
    retiredAt: null,
  },
  {
    code: "PG-1Z6C-9PJ3-RM",
    handle: "MapX",
    realName: "Ahmed Kamal",
    role: "REVERSE ENGINEERING",
    rank: "OPERATOR",
    status: "active",
    affiliation: "Mansoura, EG",
    quote: "Every crackme is a treasure map. X marks the strcmp.",
    bio: "Draws the call graph before he reads a single instruction. If there is a weird constant in the binary, he will find out why.",
    specialties: ["Deobfuscation", "Unpacking", "Symbolic execution"],
    accent: "#FF3434",
    flagsCaptured: 231,
    ctfsPlayed: 44,
    firstBloods: 27,
    joinedAt: "2022-01-08",
    retiredAt: null,
  },
  {
    code: "PG-3F8N-7YT2-DP",
    handle: "cipher_sphinx",
    realName: "Mariam Zaki",
    role: "CRYPTOGRAPHY",
    rank: "CAPTAIN",
    status: "active",
    affiliation: "Giza, EG",
    quote: "A cipher is only honest when nobody is watching the nonce.",
    bio: "Lattice enjoyer, padding-oracle survivor. Keeps a notebook of every broken scheme she has ever met, indexed by the mistake that killed it.",
    specialties: ["RSA", "Lattice attacks", "Protocol review"],
    accent: "#FF3434",
    flagsCaptured: 264,
    ctfsPlayed: 47,
    firstBloods: 38,
    joinedAt: "2021-12-11",
    retiredAt: null,
  },
  {
    code: "PG-5Q4L-8VH6-BT",
    handle: "packet_falcon",
    realName: "Omar Farouk",
    role: "NETWORK & RF",
    rank: "OPERATOR",
    status: "active",
    affiliation: "Cairo, EG",
    quote: "The wire never lies. The pcap always does.",
    bio: "Antennas on the balcony, SDR in the backpack. Rebuilds whole topologies from a single captured handshake.",
    specialties: ["PCAP analysis", "SDR", "Wireless attacks"],
    accent: "#FF3434",
    flagsCaptured: 173,
    ctfsPlayed: 35,
    firstBloods: 14,
    joinedAt: "2022-07-23",
    retiredAt: null,
  },
  {
    code: "PG-2M7J-4WK9-NS",
    handle: "grep_aladdin",
    realName: "Salma Ibrahim",
    role: "CLOUD & INFRA",
    rank: "OPERATOR",
    status: "active",
    affiliation: "Smart Village, EG",
    quote: "Assume the misconfiguration. It has already assumed you.",
    bio: "Turns forgotten buckets and over-permissive roles into flags faster than anyone on the roster.",
    specialties: ["AWS IAM", "Container escapes", "CI/CD abuse"],
    accent: "#FF3434",
    flagsCaptured: 158,
    ctfsPlayed: 31,
    firstBloods: 12,
    joinedAt: "2023-02-04",
    retiredAt: null,
  },
  {
    code: "PG-6X1D-3RG5-FL",
    handle: "byte_pharaoh",
    realName: "Karim Abdelrahman",
    role: "HARDWARE & IOT",
    rank: "OPERATOR",
    status: "active",
    affiliation: "Aswan, EG",
    quote: "If it has a UART, it has an opinion. I listen.",
    bio: "Soldering iron in one hand, logic analyser in the other. Extracts firmware from devices that were never meant to be opened.",
    specialties: ["Firmware extraction", "Glitching", "Side channels"],
    accent: "#FF3434",
    flagsCaptured: 141,
    ctfsPlayed: 29,
    firstBloods: 16,
    joinedAt: "2023-05-30",
    retiredAt: null,
  },
  {
    code: "PG-9V5B-1TL4-GQ",
    handle: "lambda_lotus",
    realName: "Hana Mostafa",
    role: "MISC & PROGRAMMING",
    rank: "ANALYST",
    status: "active",
    affiliation: "Ain Shams University",
    quote: "Guessing is just hypothesis testing with worse naming.",
    bio: "Writes the solver scripts that turn a six-hour manual grind into a nine-second run. Keeper of the team's writeup archive.",
    specialties: ["Scripting", "Esolangs", "Automation"],
    accent: "#FF3434",
    flagsCaptured: 122,
    ctfsPlayed: 27,
    firstBloods: 9,
    joinedAt: "2023-09-16",
    retiredAt: null,
  },
  {
    code: "PG-0C2K-6PX8-HW",
    handle: "tux_with_a_flag",
    realName: "The Mascot",
    role: "INFRA & MORALE",
    rank: "MASCOT",
    status: "active",
    affiliation: "The Rack",
    quote: "Tux does not guess. Tux knows.",
    bio: "Runs the scoreboard bot, the Discord bot, and the kettle. Officially a penguin. Unofficially the reason the team still has a VPN.",
    specialties: ["Linux", "Bot wrangling", "Snacks"],
    accent: "#FF3434",
    flagsCaptured: 97,
    ctfsPlayed: 63,
    firstBloods: 4,
    joinedAt: "2021-09-14",
    retiredAt: null,
  },
  {
    code: "PG-3N8S-5ZQ2-JY",
    handle: "radio_mirage",
    realName: "Mostafa Anwar",
    role: "CRYPTOGRAPHY",
    rank: "LEGEND",
    status: "retired",
    affiliation: "Retired — 2025",
    quote: "I stopped guessing. I now only teach people how to guess.",
    bio: "Four years, three national podiums, one legendary first-blood streak on a challenge nobody thought was solvable. Hung up the fedora in 2025.",
    specialties: ["Classical ciphers", "Math", "Mentoring"],
    accent: "#9C9CA6",
    flagsCaptured: 508,
    ctfsPlayed: 71,
    firstBloods: 62,
    joinedAt: "2021-09-20",
    retiredAt: "2025-06-01",
  },
  {
    code: "PG-7D4P-2YB6-RK",
    handle: "segfault_sam",
    realName: "Samir Nabil",
    role: "BINARY EXPLOITATION",
    rank: "LEGEND",
    status: "retired",
    affiliation: "Retired — 2024",
    quote: "A crash is just the program telling you where to look.",
    bio: "Old-school stack smasher. Retired from competition after DEF CON qualifiers, still reviews every pwn writeup the team publishes.",
    specialties: ["Stack pivots", "Fuzzing", "Teaching"],
    accent: "#9C9CA6",
    flagsCaptured: 389,
    ctfsPlayed: 58,
    firstBloods: 47,
    joinedAt: "2021-10-05",
    retiredAt: "2024-08-12",
  },
  {
    code: "PG-1J9G-7MC3-VT",
    handle: "zero_day_zeina",
    realName: "Zeina Khalil",
    role: "WEB EXPLOITATION",
    rank: "LEGEND",
    status: "retired",
    affiliation: "Retired — 2025",
    quote: "The bug was always in the part you were sure about.",
    bio: "Found the challenge author's own bug twice. Now runs a security research team and sends the occasional hint at 2am.",
    specialties: ["0-day research", "Java deserialisation", "Code review"],
    accent: "#9C9CA6",
    flagsCaptured: 342,
    ctfsPlayed: 49,
    firstBloods: 51,
    joinedAt: "2022-02-14",
    retiredAt: "2025-01-20",
  },
  {
    code: "PG-5W3H-8NK1-ZB",
    handle: "anchor_amr",
    realName: "Amr Diab",
    role: "RECON & OSINT",
    rank: "LEGEND",
    status: "retired",
    affiliation: "Retired — 2023",
    quote: "Start with what they forgot to hide.",
    bio: "The first recruit of Professional Guessers. Built the recon checklist the team still opens every Friday night.",
    specialties: ["Recon", "Social engineering", "Checklists"],
    accent: "#9C9CA6",
    flagsCaptured: 274,
    ctfsPlayed: 42,
    firstBloods: 23,
    joinedAt: "2021-09-14",
    retiredAt: "2023-11-30",
  },
];

/** Per-operator event scores seeded once for the original roster. */
const EVENT_SCORES: Record<string, { solvedFlags: number; totalPoints: number }> = {
  "0xOracle": { solvedFlags: 412, totalPoints: 28400 },
  nullbyte_ghost: { solvedFlags: 288, totalPoints: 19750 },
  Sherlock_404: { solvedFlags: 196, totalPoints: 13400 },
  MapX: { solvedFlags: 231, totalPoints: 15820 },
  cipher_sphinx: { solvedFlags: 264, totalPoints: 18100 },
  packet_falcon: { solvedFlags: 173, totalPoints: 11950 },
  grep_aladdin: { solvedFlags: 158, totalPoints: 10800 },
  byte_pharaoh: { solvedFlags: 141, totalPoints: 9650 },
  lambda_lotus: { solvedFlags: 122, totalPoints: 8400 },
  tux_with_a_flag: { solvedFlags: 97, totalPoints: 6900 },
  radio_mirage: { solvedFlags: 508, totalPoints: 35200 },
  segfault_sam: { solvedFlags: 389, totalPoints: 27100 },
  zero_day_zeina: { solvedFlags: 342, totalPoints: 23900 },
  anchor_amr: { solvedFlags: 274, totalPoints: 18800 },
};

const DEFAULT_TIMELINE = [
  {
    year: "2021",
    title: "One room, one router, four wrong answers",
    description:
      "Professional Guessers started on a Friday night in a university lab in Egypt. Four students, one borrowed server, and a shared conviction: the flag is usually hiding in the part everyone already agreed to ignore.",
    codeSnippet: "PG{the_first_wrong_guess}",
    sortOrder: 1,
  },
  {
    year: "2022",
    title: "First podium, first writeup",
    description:
      "Third place at a national qualifier — and, more importantly, the first public writeup. The rule was set that night: nobody keeps a technique to themselves. If you solved it, you teach it.",
    codeSnippet: "$ cat writeups/2022-national-qual.txt",
    sortOrder: 2,
  },
  {
    year: "2023",
    title: "The roster becomes a community",
    description:
      "What began as a team became a community. Weekly guessing sessions, an open challenge archive, and the first members who joined not because they could solve fast, but because they refused to stop asking why.",
    codeSnippet: "members += everyone_who_kept_asking_why",
    sortOrder: 3,
  },
  {
    year: "2024",
    title: "Hardware bench and the flag ritual",
    description:
      "A soldering iron, a logic analyser, and a rule that every captured flag gets printed and pinned to the wall. The archive is now several walls long.",
    codeSnippet: "PG{printed_and_pinned_to_the_wall}",
    sortOrder: 4,
  },
  {
    year: "2025",
    title: "The first legends retire",
    description:
      "Operators who carried the team for four years moved to the retired roster — still reviewing writeups, still answering at 2am, still guessing.",
    codeSnippet: "status: retired · legacy: permanent",
    sortOrder: 5,
  },
  {
    year: "2026",
    title: "Credentials for everyone",
    description:
      "Every member now carries an issued Professional Guessers credential with a unique code and a verifiable QR record. If you hold the card, you earned it.",
    codeSnippet: "PG-XXXX-XXXX-XX",
    sortOrder: 6,
  },
];

const DEFAULT_DOMAINS = [
  { slug: "web", label: "Web Exploitation", sortOrder: 1, description: "Client and server-side vulnerabilities, auth logic, injection." },
  { slug: "forensics", label: "Digital Forensics", sortOrder: 2, description: "Memory, disk, network and timeline reconstruction." },
  { slug: "crypto", label: "Cryptography", sortOrder: 3, description: "Classical and modern cryptanalysis, protocol review." },
  { slug: "pwn", label: "Binary Exploitation / PWN", sortOrder: 4, description: "Memory corruption, heap shaping, mitigations bypass." },
  { slug: "rev", label: "Reverse Engineering", sortOrder: 5, description: "Malware, packed binaries, firmware and protocol reversing." },
  { slug: "osint", label: "OSINT", sortOrder: 6, description: "Open-source intelligence, geolocation, metadata correlation." },
  { slug: "hardware", label: "Hardware", sortOrder: 7, description: "Firmware, embedded buses, RF and physical interfaces." },
  { slug: "cloud", label: "Cloud Security", sortOrder: 8, description: "IAM, container, CI/CD and misconfiguration research." },
];

const MEMBER_DOMAIN_MAP: Record<string, string[]> = {
  "0xOracle": ["web", "cloud"],
  nullbyte_ghost: ["pwn", "rev"],
  Sherlock_404: ["forensics", "osint"],
  MapX: ["rev", "pwn"],
  cipher_sphinx: ["crypto", "forensics"],
  packet_falcon: ["forensics", "hardware", "osint"],
  grep_aladdin: ["cloud", "web"],
  byte_pharaoh: ["hardware", "pwn"],
  lambda_lotus: ["crypto", "web"],
  tux_with_a_flag: ["hardware", "cloud"],
  radio_mirage: ["crypto"],
  segfault_sam: ["pwn", "rev"],
  zero_day_zeina: ["web", "forensics"],
  anchor_amr: ["osint", "web"],
};

/** Achievements derived strictly from the recorded roster data. */
const DEFAULT_ACHIEVEMENTS: Record<string, { title: string; detail: string; year: string; kind: string }[]> = {
  "0xOracle": [
    { title: "Founded Professional Guessers", detail: "Started the collective in September 2021.", year: "2021", kind: "COMMUNITY" },
    { title: "Founder rank", detail: "Holds the founder credential on the active roster.", year: "2021", kind: "ROSTER" },
  ],
  nullbyte_ghost: [
    { title: "Captain — binary exploitation", detail: "Leads the team pwn bench.", year: "2022", kind: "ROSTER" },
    { title: "Highest first-blood count on the pwn bench", detail: "Recorded 33 first bloods across competitions.", year: "2026", kind: "CTF" },
  ],
  Sherlock_404: [
    { title: "Forensics and OSINT operator", detail: "Joined the active roster in 2022.", year: "2022", kind: "ROSTER" },
  ],
  MapX: [
    { title: "Reverse engineering lead", detail: "Primary reviewer for published rev writeups.", year: "2022", kind: "ROSTER" },
  ],
  cipher_sphinx: [
    { title: "Captain — cryptography", detail: "Leads the crypto bench and protocol reviews.", year: "2022", kind: "ROSTER" },
    { title: "38 recorded first bloods", detail: "Team record in the crypto category.", year: "2026", kind: "CTF" },
  ],
  radio_mirage: [
    { title: "Retired legend", detail: "Retired in June 2025 after four seasons on the roster.", year: "2025", kind: "ROSTER" },
    { title: "62 recorded first bloods", detail: "Long-standing team record before retirement.", year: "2025", kind: "CTF" },
  ],
  segfault_sam: [
    { title: "Retired legend", detail: "Retired in August 2024; continues to review pwn writeups.", year: "2024", kind: "ROSTER" },
  ],
  zero_day_zeina: [
    { title: "Retired legend", detail: "Retired in January 2025 after four seasons on the roster.", year: "2025", kind: "ROSTER" },
  ],
  anchor_amr: [
    { title: "First recruit", detail: "The first member to join Professional Guessers.", year: "2021", kind: "COMMUNITY" },
    { title: "Retired legend", detail: "Retired in November 2023.", year: "2023", kind: "ROSTER" },
  ],
};

/** Migrated from the existing public scoreboard data. No new results invented. */
const DEFAULT_COMPETITIONS = [
  { name: "Cairo Shield 2026", organizer: "Cairo Shield", year: "2026", placement: "01", achievement: "Top placement recorded for the season.", solvedCount: 87, sortOrder: 1 },
  { name: "Nile Qualifier", organizer: "Nile CTF", year: "2026", placement: "02", achievement: "Qualified through the regional bracket.", solvedCount: 71, sortOrder: 2 },
  { name: "Digital Nile CTF", organizer: "Digital Nile", year: "2026", placement: "07", achievement: "Top-ten finish out of 392 teams.", solvedCount: 64, sortOrder: 3 },
  { name: "PG Invitational", organizer: "Professional Guessers", year: "2026", placement: "03", achievement: "Hosted and placed in the invitational.", solvedCount: 52, sortOrder: 4 },
  { name: "Open Signal CTF", organizer: "Open Signal", year: "2026", placement: "12", achievement: "Top-ten percentile of 1,204 teams.", solvedCount: 41, sortOrder: 5 },
];

/** Verified administrator bootstrap list. Roles are granted server-side only,
 *  and only after Google reports the email as verified. */
const ADMIN_EMAILS = [
  { email: "marwanahmed2006.0@gmail.com", note: "Team captain — Marwan Abdelazim" },
  { email: "marwanabdelazim03@gmail.com", note: "Team captain — alternate account" },
];

/** Official core team. No invented names, bios or statistics. */
const CORE_TEAM = [
  {
    code: "PG-CORE-0XFD-01",
    handle: "0xThe_Finder",
    realName: "Marwan Abdelazim",
    role: "TEAM CAPTAIN",
    rank: "FOUNDER",
    position: "Founder & Team Captain",
    affiliation: "Sohag National University — Faculty of Computers and AI",
    location: "Sohag, Egypt",
    bio: "Founder and captain of Professional Guessers, the first CTF team established at Sohag National University. CyberHX Global Ambassador.",
    domains: ["web", "rev", "osint"],
    sortOrder: 1,
  },
  {
    code: "PG-CORE-Z3T7-02",
    handle: "Z3tr7",
    realName: "Z3tr7",
    role: "CORE TEAM MEMBER",
    rank: "OPERATOR",
    position: "Core Competitive Team",
    affiliation: "Sohag National University",
    location: "Egypt",
    bio: null,
    domains: [],
    sortOrder: 2,
  },
  {
    code: "PG-CORE-CORV-03",
    handle: "Corv",
    realName: "Corv",
    role: "CORE TEAM MEMBER",
    rank: "OPERATOR",
    position: "Core Competitive Team",
    affiliation: "Sohag National University",
    location: "Egypt",
    bio: null,
    domains: [],
    sortOrder: 3,
  },
  {
    code: "PG-CORE-RX07-04",
    handle: "rex2007",
    realName: "rex2007",
    role: "CORE TEAM MEMBER",
    rank: "OPERATOR",
    position: "Core Competitive Team",
    affiliation: "Sohag National University",
    location: "Egypt",
    bio: null,
    domains: [],
    sortOrder: 4,
  },
];

/** Official competition history. Figures are recorded exactly as supplied;
 *  verification state is explicit and editable by admins. */
const REAL_COMPETITIONS = [
  {
    slug: "spookyctf-2026",
    name: "SpookyCTF 2026",
    organizer: "NJIT CSN",
    year: "2026",
    competitionType: "International CTF",
    placement: "50",
    teamScore: "6019",
    scoreUnit: "points",
    solvedCount: 35,
    totalChallenges: 42,
    verification: "VERIFIED",
    verificationNote:
      "Recorded final result: 50th place. Confirm the exact final leaderboard position against the official standings when available.",
    historicalPlacements: [
      { label: "Initial recorded position", value: "62nd" },
      { label: "Intermediate screenshot", value: "57th" },
      { label: "Later recorded result", value: "Top 50" },
    ],
    achievement: "Top 6.7% approximate percentile — 35 of 42 challenges solved (83.33% solve rate).",
    sortOrder: 1,
    results: [
      { handle: "0xThe_Finder", score: "2990", solved: 12, verified: true },
      { handle: "Z3tr7", score: null, solved: null, verified: false, note: "Individual statistics not recorded." },
      { handle: "Corv", score: null, solved: null, verified: false, note: "Individual statistics not recorded." },
      { handle: "rex2007", score: null, solved: null, verified: false, note: "Individual statistics not recorded." },
    ],
  },
  {
    slug: "l3m0n-ctf-2026-qualifiers",
    name: "L3m0n CTF 2026 Qualifiers",
    organizer: "L3m0n TV",
    year: "2026",
    eventDate: "2026-11-28",
    competitionType: "International CTF",
    placement: "78",
    participatingTeams: 544,
    teamScore: "6250",
    scoreUnit: "TRP",
    solvedCount: 65,
    verification: "VERIFIED",
    qualification: "Qualified for the Grand Finals.",
    finalsLocation: "India",
    finalsInstitution: "Amrita Vishwa Vidyapeetham — TIFAC-CORE in Cyber Security",
    finalsAttended: "NO",
    achievement:
      "Qualified for the Grand Finals in India. The team did not attend the in-person finals.",
    channels: [
      { name: "CH00", completion: "100%" },
      { name: "CH01", completion: null },
      { name: "CH02", completion: null },
      { name: "CH03", completion: null },
      { name: "CH04", completion: null },
    ],
    sortOrder: 2,
    results: [
      { handle: "0xThe_Finder", score: "3296", solved: 29, verified: true },
    ],
  },
  {
    slug: "null-origin-ctf-2026",
    name: "Null Origin CTF 2026",
    organizer: "CyberHX",
    year: "2026",
    eventDate: "2026-09-18",
    durationHours: 12,
    competitionType: "International Jeopardy CTF",
    placement: "109",
    teamScore: "5560",
    scoreUnit: "points",
    solvedCount: 17,
    verification: "UNVERIFIED",
    verificationNote:
      "Historical record only. The total points and challenge count are not currently registered in the new official competition table. These figures are preserved as unverified history and must be confirmed by an administrator.",
    qualification: "Top 50 teams advanced. Professional Guessers did not qualify.",
    achievement: "Participated in the 12-hour jeopardy event; did not advance to the top 50.",
    sortOrder: 3,
    results: [
      { handle: "0xThe_Finder", score: null, solved: null, verified: false, note: "Historical individual statistics unavailable." },
    ],
  },
  {
    slug: "csaw-ctf-quals",
    name: "CSAW CTF (Quals)",
    organizer: "CSAW",
    year: "2026",
    competitionType: "Qualification Round",
    placement: "322",
    teamScore: "366",
    scoreUnit: "points",
    solvedCount: null,
    verification: "UNVERIFIED",
    verificationNote: "Challenges solved were not recorded for this round.",
    achievement: "Qualification round participation record.",
    sortOrder: 4,
    results: [
      { handle: "0xThe_Finder", score: null, solved: null, verified: false, note: "Individual statistics unavailable." },
    ],
  },
  {
    slug: "cat-reloaded-ctf",
    name: "CAT Reloaded CTF",
    organizer: "CAT Reloaded",
    year: "2026",
    competitionType: "International CTF",
    placement: "",
    teamScore: null,
    scoreUnit: "points",
    solvedCount: null,
    verification: "PARTICIPATION",
    verificationNote:
      "Participation confirmed. Global rank, team score, challenges solved and individual contributions are not currently available.",
    achievement: "Recorded participation. Statistics not yet available.",
    sortOrder: 5,
    results: [
      { handle: "0xThe_Finder", score: null, solved: null, verified: false, note: "Individual statistics unavailable." },
    ],
  },
  {
    slug: "cyberhx-24h-certificate",
    name: "CyberHX 24-Hour Competition (title unconfirmed)",
    organizer: "CyberHX",
    year: "2026",
    durationHours: 24,
    registrationPlatform: "Unstop",
    competitionType: "International CTF",
    placement: "",
    teamScore: null,
    scoreUnit: "points",
    solvedCount: null,
    verification: "PARTICIPATION",
    verificationNote:
      "Official participation certificate received. The exact competition title and its relationship to Null Origin CTF have not been verified — this record is intentionally kept separate.",
    certificateUrl: null,
    achievement: "Official participation certificate received.",
    sortOrder: 6,
    results: [],
  },
];

const TEAM_SETTINGS = {
  name: "Professional Guessers",
  captain: "Marwan Abdelazim",
  captainHandle: "0xThe_Finder",
  university: "Sohag National University",
  faculty: "Faculty of Computers and AI",
  position: "Founder & Team Captain",
  status: "First CTF team established at Sohag National University",
  type: "Competitive Cybersecurity / CTF Team",
  summary:
    "Professional Guessers is a university-based competitive cybersecurity team participating in local and international Capture The Flag competitions. The team focuses on developing practical offensive security and cybersecurity skills through competitive challenges, collaborative learning, and international CTF participation.",
  focusAreas: [
    "Web Exploitation",
    "Reverse Engineering",
    "Cryptography",
    "Network Security",
    "OSINT",
    "Digital Forensics",
    "Binary Exploitation",
  ],
  strategy: {
    coreSize: 5,
    extended: "Additional supporting and developing members.",
    goals: [
      "Continue participating in international CTF competitions.",
      "Improve team rankings and competitive performance.",
      "Publish technical writeups and share cybersecurity learning resources.",
    ],
  },
  presence: ["TryHackMe", "CTFtime", "LinkedIn"],
  linkedinPurpose: [
    "Competition achievements",
    "CTF writeups",
    "Team announcements",
    "Cybersecurity resources",
    "Technical learning content",
  ],
  ambassador: {
    program: "CyberHX Global Ambassador",
    holder: "0xThe_Finder",
    contribution:
      "Through the ambassador initiative, the captain contributed to bringing an additional CTF administrator to the Sohag National University presence on the CyberHX platform.",
  },
};

let inFlight: Promise<void> | null = null;

export function ensureSeeded(): Promise<void> {
  if (!inFlight) {
    inFlight = run().catch((err) => {
      inFlight = null;
      throw err;
    });
  }
  return inFlight;
}

async function run() {
  await db.execute(sql.raw(DDL));

  // Seed settings one section at a time so existing edits are never overwritten.
  for (const [key, value] of Object.entries(SITE_SETTINGS_DEFAULTS)) {
    await db
      .insert(siteSettings)
      .values({ key, value: value as never })
      .onConflictDoNothing();
  }

  const ALL_DOMAINS = [
    ...DEFAULT_DOMAINS,
    { slug: "network", label: "Network Security", sortOrder: 9, description: "Traffic analysis, protocol abuse and network defence." },
  ];
  for (const d of ALL_DOMAINS) {
    await db.insert(domains).values(d).onConflictDoNothing();
  }

  // Admin bootstrap allowlist — server-side only, granted after email verification.
  for (const a of ADMIN_EMAILS) {
    await db
      .insert(adminAllowlist)
      .values({ email: a.email, role: "ADMIN", note: a.note })
      .onConflictDoNothing();
  }

  // Official team profile (editable from the admin console).
  await db
    .insert(siteSettings)
    .values({ key: "team", value: TEAM_SETTINGS as never })
    .onConflictDoNothing();

  // Retain the earlier sample roster/competitions but hide them from the public
  // site. Nothing is deleted — records stay reachable by direct URL and admin.
  const demoHandles = SEEDS.map((x) => x.handle);
  await db
    .update(members)
    .set({ visible: false })
    .where(inArray(members.handle, demoHandles));
  const demoCompetitions = DEFAULT_COMPETITIONS.map((x) => x.name);
  await db
    .update(competitions)
    .set({ visible: false })
    .where(inArray(competitions.name, demoCompetitions));

  // Official core team.
  for (const c of CORE_TEAM) {
    const inserted = await db
      .insert(members)
      .values({
        code: c.code,
        handle: c.handle,
        realName: c.realName,
        role: c.role,
        rank: c.rank,
        status: "active",
        visible: true,
        coreTeam: true,
        position: c.position,
        affiliation: c.affiliation,
        location: c.location,
        bio: c.bio,
        specialties: [],
        accent: "#FF2D2D",
        flagsCaptured: 0,
        solvedFlags: 0,
        totalPoints: 0,
        ctfsPlayed: 0,
        firstBloods: 0,
        joinedAt: new Date("2026-01-01"),
      })
      .onConflictDoNothing()
      .returning({ id: members.id });

    let memberId = inserted[0]?.id;
    if (!memberId) {
      const found = await db
        .select({ id: members.id })
        .from(members)
        .where(sql`${members.handle} = ${c.handle}`);
      memberId = found[0]?.id;
    }
    if (memberId && c.domains.length) {
      const allDomains = await db.select().from(domains);
      for (const slug of c.domains) {
        const d = allDomains.find((x) => x.slug === slug);
        if (d) {
          await db
            .insert(memberDomains)
            .values({ memberId, domainId: d.id })
            .onConflictDoNothing();
        }
      }
    }
  }

  // Official competition history (idempotent by slug).
  for (const comp of REAL_COMPETITIONS) {
    const { results, ...record } = comp as typeof comp & {
      results: { handle: string; score: string | null; solved: number | null; verified: boolean; note?: string }[];
    };
    const existingComp = await db
      .select({ id: competitions.id })
      .from(competitions)
      .where(sql`${competitions.slug} = ${record.slug}`);
    if (existingComp.length) continue;

    const insertedComp = await db
      .insert(competitions)
      .values({ ...record, visible: true } as never)
      .returning({ id: competitions.id });
    const competitionId = insertedComp[0].id;

    let order = 1;
    for (const r of results ?? []) {
      const m = await db
        .select({ id: members.id })
        .from(members)
        .where(sql`${members.handle} = ${r.handle}`);
      await db.insert(competitionResults).values({
        competitionId,
        handle: r.handle,
        memberId: m[0]?.id ?? null,
        score: r.score,
        solved: r.solved,
        verified: r.verified,
        note: r.note ?? null,
        sortOrder: order++,
      });
    }
  }

  const competitionRows = await db.select({ id: competitions.id }).from(competitions).limit(1);
  if (competitionRows.length === 0) {
    for (const c of DEFAULT_COMPETITIONS) {
      await db.insert(competitions).values({ ...c, visible: true });
    }
  }

  const timelineRows = await db
    .select({ id: timelineEntries.id })
    .from(timelineEntries)
    .limit(1);
  if (timelineRows.length === 0) {
    for (const item of DEFAULT_TIMELINE) {
      await db.insert(timelineEntries).values({
        ...item,
        status: "published",
        visible: true,
      });
    }
  }

  // Backfill scores for operators added before the fields existed.
  for (const [handle, score] of Object.entries(EVENT_SCORES)) {
    await db
      .update(members)
      .set(score)
      .where(sql`${members.handle} = ${handle} AND ${members.solvedFlags} = 0`);
  }

  const rows = await db
    .select({ id: members.id })
    .from(members)
    .limit(1);
  if (rows.length > 0) return;

  for (const s of SEEDS) {
    const score = EVENT_SCORES[s.handle] ?? { solvedFlags: 0, totalPoints: 0 };
    await db.insert(members).values({
      code: s.code,
      handle: s.handle,
      realName: s.realName,
      role: s.role,
      rank: s.rank,
      status: s.status,
      affiliation: s.affiliation,
      quote: s.quote,
      bio: s.bio,
      specialties: s.specialties,
      accent: s.accent,
      flagsCaptured: s.flagsCaptured,
      solvedFlags: score.solvedFlags,
      totalPoints: score.totalPoints,
      ctfsPlayed: s.ctfsPlayed,
      firstBloods: s.firstBloods,
      joinedAt: new Date(s.joinedAt),
      retiredAt: s.retiredAt ? new Date(s.retiredAt) : null,
    });
  }
}

/** Idempotently link seeded domains, achievements and internal writeup links. */
export async function seedMemberRelations(): Promise<void> {
  await ensureSeeded();
  const domainRows = await db.select().from(domains);
  const bySlug = new Map(domainRows.map((d) => [d.slug, d.id]));
  const memberRows = await db.select({ id: members.id, handle: members.handle }).from(members);
  const existing = await db.select({ memberId: memberDomains.memberId }).from(memberDomains).limit(1);
  const linksExisting = await db.select({ id: memberLinks.id }).from(memberLinks).limit(1);
  const achExisting = await db.select({ id: memberAchievements.id }).from(memberAchievements).limit(1);

  for (const m of memberRows) {
    if (existing.length === 0) {
      for (const slug of MEMBER_DOMAIN_MAP[m.handle] ?? []) {
        const domainId = bySlug.get(slug);
        if (domainId) {
          await db.insert(memberDomains).values({ memberId: m.id, domainId }).onConflictDoNothing();
        }
      }
    }
    if (linksExisting.length === 0) {
      await db.insert(memberLinks).values({
        memberId: m.id,
        label: "Writeups on pg archive",
        category: "WRITEUPS",
        url: `/archive?author=${encodeURIComponent(m.handle)}`,
        sortOrder: 1,
      });
    }
    if (achExisting.length === 0) {
      const list = DEFAULT_ACHIEVEMENTS[m.handle] ?? [];
      let order = 1;
      for (const a of list) {
        await db.insert(memberAchievements).values({
          memberId: m.id,
          title: a.title,
          detail: a.detail,
          year: a.year,
          kind: a.kind,
          sortOrder: order++,
        });
      }
    }
  }
}

/** Deterministic unambiguous code for new members. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateCode(): string {
  const block = (len: number) =>
    Array.from({ length: len }, () =>
      ALPHABET[Math.floor(Math.random() * ALPHABET.length)],
    ).join("");
  // PG-XXXX-XXXX-XX — same shape as the issued roster codes.
  return `PG-${block(4)}-${block(4)}-${block(2)}`;
}

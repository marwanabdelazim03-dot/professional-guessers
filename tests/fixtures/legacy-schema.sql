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
);

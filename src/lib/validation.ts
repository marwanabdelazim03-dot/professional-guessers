export type FieldErrors = Record<string, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const URL_RE = /^https?:\/\/[^\s]+\.[^\s]+/i;

export const LIMITS = {
  name: 120,
  email: 160,
  short: 80,
  medium: 160,
  long: 2000,
};

export function clean(value: unknown, max = 500): string {
  if (typeof value !== "string") return "";
  return value.replace(/\u0000/g, "").trim().slice(0, max);
}

export function cleanList(value: unknown, maxItems = 20, maxLen = 60): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === "string")
    .map((v) => clean(v, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export type ApplicationInput = {
  fullName: string;
  email: string;
  country: string;
  city: string;
  university: string;
  academicYear: string;
  handle: string;
  platforms: string[];
  domains: string[];
  otherInterests: string;
  experienceLevel: string;
  previousCompetitions: string;
  previousTeams: string;
  github: string;
  linkedin: string;
  portfolio: string;
  writeupsUrl: string;
  projects: string;
  certifications: string;
  motivation: string;
  contribution: string;
  learningGoals: string;
  teamAvailability: string;
  timeCommitment: string;
};

export function validateApplication(raw: unknown): {
  data: ApplicationInput;
  errors: FieldErrors;
} {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const data: ApplicationInput = {
    fullName: clean(body.fullName, LIMITS.name),
    email: clean(body.email, LIMITS.email),
    country: clean(body.country, LIMITS.short),
    city: clean(body.city, LIMITS.short),
    university: clean(body.university, LIMITS.medium),
    academicYear: clean(body.academicYear, 60),
    handle: clean(body.handle, LIMITS.short),
    platforms: cleanList(body.platforms),
    domains: cleanList(body.domains),
    otherInterests: clean(body.otherInterests, 500),
    experienceLevel: clean(body.experienceLevel, 40),
    previousCompetitions: clean(body.previousCompetitions, LIMITS.long),
    previousTeams: clean(body.previousTeams, 1000),
    github: clean(body.github, 300),
    linkedin: clean(body.linkedin, 300),
    portfolio: clean(body.portfolio, 300),
    writeupsUrl: clean(body.writeupsUrl, 300),
    projects: clean(body.projects, LIMITS.long),
    certifications: clean(body.certifications, 1000),
    motivation: clean(body.motivation, LIMITS.long),
    contribution: clean(body.contribution, LIMITS.long),
    learningGoals: clean(body.learningGoals, LIMITS.long),
    teamAvailability: clean(body.teamAvailability, 40),
    timeCommitment: clean(body.timeCommitment, 60),
  };

  const errors: FieldErrors = {};
  if (data.fullName.length < 2) errors.fullName = "Enter your full name.";
  if (!EMAIL.test(data.email)) errors.email = "Enter a valid email address.";
  if (data.country.length < 2) errors.country = "Country is required.";
  if (data.handle.length < 2) errors.handle = "CTF handle is required.";
  if (data.domains.length === 0) errors.domains = "Select at least one technical domain.";
  if (!data.experienceLevel) errors.experienceLevel = "Select your experience level.";
  if (data.motivation.length < 40)
    errors.motivation = "Tell us a little more (at least 40 characters).";
  for (const key of ["github", "linkedin", "portfolio", "writeupsUrl"] as const) {
    if (data[key] && !URL_RE.test(data[key])) {
      errors[key] = "Enter a full URL starting with http:// or https://.";
    }
  }

  return { data, errors };
}

/* ------------------------------------------------------------------ */
/*  Simple in-memory rate limiter (per instance).                      */
/* ------------------------------------------------------------------ */
const buckets = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const entry = buckets.get(key);
  if (!entry || entry.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfter: 0 };
  }
  entry.count += 1;
  if (entry.count > limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfter: Math.ceil((entry.reset - now) / 1000),
    };
  }
  return { ok: true, remaining: limit - entry.count, retryAfter: 0 };
}

export function clientKey(req: Request) {
  const fwd = req.headers.get("x-forwarded-for") ?? "";
  return fwd.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

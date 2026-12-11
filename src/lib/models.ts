/** Domain types (previously derived from the Drizzle schema). Dates are JS Dates. */
export type LinkCategory = "SOCIAL" | "CODE" | "WRITEUPS" | "RESEARCH" | "PROJECT" | "OTHER";

export type Member = {
  id: number;
  code: string;
  handle: string;
  realName: string;
  role: string;
  rank: string;
  status: string;
  affiliation: string | null;
  location: string | null;
  quote: string | null;
  bio: string | null;
  specialties: string[] | null;
  /** Domain slugs (replaces the SQL member_domains join table). */
  domainSlugs: string[];
  avatarUrl: string | null;
  accent: string;
  linkedin: string | null;
  github: string | null;
  writeupsUrl: string | null;
  flagsCaptured: number;
  solvedFlags: number;
  totalPoints: number;
  ctfsPlayed: number;
  firstBloods: number;
  visible: boolean;
  coreTeam: boolean;
  position: string | null;
  joinedAt: Date;
  retiredAt: Date | null;
  createdAt: Date;
};

export type Domain = {
  id: number;
  slug: string;
  label: string;
  description: string | null;
  sortOrder: number;
  visible: boolean;
  createdAt: Date;
};

export type MemberLink = {
  id: number;
  memberId: number;
  label: string;
  category: string;
  url: string;
  sortOrder: number;
};

export type MemberAchievement = {
  id: number;
  memberId: number;
  title: string;
  detail: string | null;
  year: string | null;
  kind: string;
  evidenceUrl: string | null;
  sortOrder: number;
};

export type Competition = {
  id: number;
  slug: string | null;
  name: string;
  organizer: string | null;
  year: string;
  competitionType: string | null;
  eventDate: string | null;
  durationHours: number | null;
  registrationPlatform: string | null;
  placement: string;
  participatingTeams: number | null;
  teamScore: string | null;
  scoreUnit: string;
  achievement: string | null;
  solvedCount: number | null;
  totalChallenges: number | null;
  qualification: string | null;
  finalsLocation: string | null;
  finalsInstitution: string | null;
  finalsAttended: string | null;
  resultsUrl: string | null;
  logoUrl: string | null;
  certificateUrl: string | null;
  verification: string;
  verificationNote: string | null;
  historicalPlacements: { label: string; value: string }[] | null;
  channels: { name: string; completion: string | null }[] | null;
  notes: string | null;
  sortOrder: number;
  visible: boolean;
  createdAt: Date;
};

export type CompetitionResult = {
  id: number;
  competitionId: number;
  handle: string;
  memberId: number | null;
  score: string | null;
  solved: number | null;
  individualRank: string | null;
  verified: boolean;
  note: string | null;
  sortOrder: number;
};

export type CompetitionChallenge = {
  id: number;
  competitionId: number;
  name: string;
  category: string | null;
  points: string | null;
  solverHandle: string | null;
  writeupUrl: string | null;
  sortOrder: number;
};

/** Platform account. `id` is the Firebase Auth uid (legacy-N before first sign-in). */
export type User = {
  id: string;
  email: string;
  emailVerified: boolean;
  displayName: string | null;
  avatarUrl: string | null;
  googleSub: string | null;
  role: string;
  handle: string | null;
  createdAt: Date;
  lastLoginAt: Date | null;
};

export type Application = {
  id: number;
  fullName: string;
  email: string;
  country: string;
  city: string;
  university: string;
  academicYear: string;
  handle: string;
  platforms: string[] | null;
  domains: string[] | null;
  otherInterests: string | null;
  experienceLevel: string;
  previousCompetitions: string | null;
  previousTeams: string | null;
  github: string | null;
  linkedin: string | null;
  portfolio: string | null;
  writeupsUrl: string | null;
  projects: string | null;
  certifications: string | null;
  motivation: string;
  contribution: string | null;
  learningGoals: string | null;
  teamAvailability: string | null;
  timeCommitment: string | null;
  status: string;
  adminNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type TimelineEntry = {
  id: number;
  year: string;
  title: string;
  description: string;
  codeSnippet: string | null;
  sortOrder: number;
  status: string;
  visible: boolean;
  createdAt: Date;
  updatedAt: Date;
};

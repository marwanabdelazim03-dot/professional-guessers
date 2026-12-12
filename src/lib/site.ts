import "server-only";
import { reader, writes } from "@/lib/cache";
import { firestore } from "@/lib/firebase/admin";
import { C, MAX_LIST } from "@/lib/firebase/store";

async function settingsMap(): Promise<Record<string, unknown>> {
  const snap = await firestore().collection(C.siteSettings).limit(MAX_LIST).get();
  const out: Record<string, unknown> = {};
  for (const d of snap.docs) out[d.id] = d.data().value;
  return out;
}

/**
 * Single source of truth for default platform copy, labels and metrics.
 * Any value can be overridden from the admin console and is merged at read
 * time, so unset values always fall back to these safe defaults.
 */
export type TeamProfile = {
  name: string;
  captain: string;
  captainHandle: string;
  university: string;
  faculty: string;
  position: string;
  status: string;
  type: string;
  summary: string;
  focusAreas: string[];
  strategy: { coreSize: number; extended: string; goals: string[] };
  presence: string[];
  linkedinPurpose: string[];
  ambassador: { program: string; holder: string; contribution: string };
};

export const TEAM_DEFAULTS: TeamProfile = {
  name: "Professional Guessers",
  captain: "Marwan Abdelazim",
  captainHandle: "0xThe_Finder",
  university: "Sohag National University",
  faculty: "Faculty of Computers and AI",
  position: "Founder & Team Captain",
  status: "First CTF team established at Sohag National University",
  type: "Competitive Cybersecurity / CTF Team",
  summary:
    "Professional Guessers is a university-based competitive cybersecurity team participating in local and international Capture The Flag competitions.",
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

async function getTeamProfile_impl(): Promise<TeamProfile> {
  try {
    const raw = (await settingsMap()).team;
    const input = (raw && typeof raw === "object" ? raw : {}) as Partial<TeamProfile>;
    return {
      ...TEAM_DEFAULTS,
      ...input,
      strategy: { ...TEAM_DEFAULTS.strategy, ...(input.strategy ?? {}) },
      ambassador: { ...TEAM_DEFAULTS.ambassador, ...(input.ambassador ?? {}) },
      focusAreas: input.focusAreas?.length ? input.focusAreas : TEAM_DEFAULTS.focusAreas,
      presence: input.presence?.length ? input.presence : TEAM_DEFAULTS.presence,
      linkedinPurpose: input.linkedinPurpose?.length
        ? input.linkedinPurpose
        : TEAM_DEFAULTS.linkedinPurpose,
    };
  } catch {
    return TEAM_DEFAULTS;
  }
}

export type SiteSettings = {
  branding: {
    slogan: string;
    heroEyebrow: string;
    heroLine1: string;
    heroLine2: string;
    heroLine3: string;
    heroDescription: string;
    ctaTitle: string;
    ctaDescription: string;
    flagFormatNote: string;
    logoPath: string;
  };
  stats: {
    activeOperators: number | null;
    flagCaptures: number | null;
    ctfBlades: number | null;
    firstBloods: number | null;
    activeLabel: string;
    flagLabel: string;
    ctfLabel: string;
    bloodLabel: string;
  };
  sections: {
    briefLead: string;
    briefParagraph: string;
    methodIntro: string;
    timelineHeading: string;
    timelineDescription: string;
    flagValue: string;
  };
};

export const SITE_SETTINGS_DEFAULTS: SiteSettings = {
  branding: {
    slogan: "We are just guessing professionally.",
    heroEyebrow: "EST. 2021 · CTF COLLECTIVE · BLACK / RED / GRAY",
    heroLine1: "We are just",
    heroLine2: "guessing",
    heroLine3: "professionally.",
    heroDescription:
      "Professional Guessers is a CTF collective of operators, cryptographers, reverse engineers and one penguin. We treat every wrong answer as reconnaissance — and every challenge as a conversation with the person who wrote it.",
    ctaTitle: "Bring a challenge.\nNot a CV.",
    ctaDescription:
      "We do not care where you studied. We care whether you write down your wrong answers. Sessions are open every Friday — show up with a question.",
    flagFormatNote:
      "Every Professional Guessers flag is wrapped in PG{ … } and written in the usual capture-the-flag style: lowercase, underscores, and the vowels traded for digits.",
    logoPath: "/images/pg-logo.svg",
  },
  stats: {
    activeOperators: null,
    flagCaptures: null,
    ctfBlades: null,
    firstBloods: null,
    activeLabel: "Active operators",
    flagLabel: "Flag captures",
    ctfLabel: "CTF blades",
    bloodLabel: "First bloods",
  },
  sections: {
    briefLead:
      "We are not a security company. We are not a course. We are a group of people who found out that the fastest way to understand a system is to be confidently wrong about it in public — and then to write down exactly why.",
    briefParagraph:
      "Today the roster covers web exploitation, binary exploitation, cryptography, reverse engineering, forensics, OSINT, hardware and cloud — split between active operators and retired legends who never really left.",
    methodIntro:
      "Not a methodology for investigations. Not a methodology for CTFs. A methodology for anything you do not understand yet — and everything eventually falls into that category.",
    timelineHeading: "Six years of educated guessing",
    timelineDescription:
      "A short history of how a Friday night habit turned into a community with its own credentials, its own archive and its own flag format.",
    flagValue: "PG{pr0f3ssi0n4l_gu3ss3rs_…}",
  },
};

/** Top-level settings keys edited by the admin console. */
export const SETTING_KEYS = Object.keys(SITE_SETTINGS_DEFAULTS) as (keyof SiteSettings)[];

export function withDefaults(raw: unknown): SiteSettings {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = structuredClone(SITE_SETTINGS_DEFAULTS) as unknown as Record<
    string,
    Record<string, unknown>
  >;
  for (const section of SETTING_KEYS) {
    const sectionValue = input[section];
    if (!sectionValue || typeof sectionValue !== "object") continue;
    Object.assign(out[section], sectionValue as Record<string, unknown>);
  }
  return out as unknown as SiteSettings;
}

async function getSiteSettings_impl(): Promise<SiteSettings> {
  try {
    return withDefaults(await settingsMap());
  } catch {
    return withDefaults({});
  }
}

async function saveSiteSettings_impl(section: keyof SiteSettings, value: unknown) {
  await firestore()
    .collection(C.siteSettings)
    .doc(String(section))
    .set({ key: section, value, updatedAt: new Date() });
}

/** Remove one settings section (or all of them) so defaults apply again. */
async function resetSiteSettings_impl(key?: string) {
  const col = firestore().collection(C.siteSettings);
  if (key) {
    await col.doc(key).delete();
    return;
  }
  const snap = await col.limit(MAX_LIST).get();
  const batch = firestore().batch();
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

/** Resolve an editable metric against the derived database value. */
export function resolveMetric(override: number | null, derived: number): number {
  return typeof override === "number" && Number.isFinite(override)
    ? override
    : derived;
}

/* ---- caching layer (see lib/cache.ts) ---- */
export const saveSiteSettings = writes(saveSiteSettings_impl);
export const resetSiteSettings = writes(resetSiteSettings_impl);
export const getTeamProfile = reader("getTeamProfile", getTeamProfile_impl);
export const getSiteSettings = reader("getSiteSettings", getSiteSettings_impl);

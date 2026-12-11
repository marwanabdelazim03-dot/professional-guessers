/** Static seed data (ported unchanged from the original PostgreSQL seed). */

export const DEFAULT_TIMELINE = [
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

export const DEFAULT_DOMAINS = [
  { slug: "web", label: "Web Exploitation", sortOrder: 1, description: "Client and server-side vulnerabilities, auth logic, injection." },
  { slug: "forensics", label: "Digital Forensics", sortOrder: 2, description: "Memory, disk, network and timeline reconstruction." },
  { slug: "crypto", label: "Cryptography", sortOrder: 3, description: "Classical and modern cryptanalysis, protocol review." },
  { slug: "pwn", label: "Binary Exploitation / PWN", sortOrder: 4, description: "Memory corruption, heap shaping, mitigations bypass." },
  { slug: "rev", label: "Reverse Engineering", sortOrder: 5, description: "Malware, packed binaries, firmware and protocol reversing." },
  { slug: "osint", label: "OSINT", sortOrder: 6, description: "Open-source intelligence, geolocation, metadata correlation." },
  { slug: "hardware", label: "Hardware", sortOrder: 7, description: "Firmware, embedded buses, RF and physical interfaces." },
  { slug: "cloud", label: "Cloud Security", sortOrder: 8, description: "IAM, container, CI/CD and misconfiguration research." },
];

export const DEFAULT_COMPETITIONS = [
  { name: "Cairo Shield 2026", organizer: "Cairo Shield", year: "2026", placement: "01", achievement: "Top placement recorded for the season.", solvedCount: 87, sortOrder: 1 },
  { name: "Nile Qualifier", organizer: "Nile CTF", year: "2026", placement: "02", achievement: "Qualified through the regional bracket.", solvedCount: 71, sortOrder: 2 },
  { name: "Digital Nile CTF", organizer: "Digital Nile", year: "2026", placement: "07", achievement: "Top-ten finish out of 392 teams.", solvedCount: 64, sortOrder: 3 },
  { name: "PG Invitational", organizer: "Professional Guessers", year: "2026", placement: "03", achievement: "Hosted and placed in the invitational.", solvedCount: 52, sortOrder: 4 },
  { name: "Open Signal CTF", organizer: "Open Signal", year: "2026", placement: "12", achievement: "Top-ten percentile of 1,204 teams.", solvedCount: 41, sortOrder: 5 },
];

/** Verified administrator bootstrap list. Roles are granted server-side only,
 *  and only after Google reports the email as verified. */
export const ADMIN_EMAILS = [
  { email: "marwanahmed2006.0@gmail.com", note: "Team captain — Marwan Abdelazim" },
  { email: "marwanabdelazim03@gmail.com", note: "Team captain — alternate account" },
];

/** Official core team. No invented names, bios or statistics. */
export const CORE_TEAM = [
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
export const REAL_COMPETITIONS = [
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

export const TEAM_SETTINGS = {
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


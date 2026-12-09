export type Competition = {
  rank: string;
  name: string;
  location: string;
  date: string;
  teams: number;
  points: number;
  solves: number;
  result: "PODIUM" | "TOP 10" | "ACTIVE";
};

export const COMPETITIONS: Competition[] = [
  {
    rank: "01",
    name: "Cairo Shield 2026",
    location: "EGYPT / ONLINE",
    date: "SEP 2026",
    teams: 214,
    points: 18450,
    solves: 87,
    result: "PODIUM",
  },
  {
    rank: "02",
    name: "Nile Qualifier",
    location: "EGYPT / ONLINE",
    date: "AUG 2026",
    teams: 168,
    points: 14220,
    solves: 71,
    result: "PODIUM",
  },
  {
    rank: "07",
    name: "Digital Nile CTF",
    location: "REGIONAL",
    date: "JUL 2026",
    teams: 392,
    points: 11880,
    solves: 64,
    result: "TOP 10",
  },
  {
    rank: "03",
    name: "PG Invitational",
    location: "CAIRO / EG",
    date: "MAY 2026",
    teams: 96,
    points: 9650,
    solves: 52,
    result: "PODIUM",
  },
  {
    rank: "12",
    name: "Open Signal CTF",
    location: "GLOBAL",
    date: "MAR 2026",
    teams: 1204,
    points: 7420,
    solves: 41,
    result: "TOP 10",
  },
];

export const CTF_STATS = [
  { label: "CTFs PLAYED", value: 63, suffix: "" },
  { label: "FLAGS SOLVED", value: 2847, suffix: "" },
  { label: "TOTAL POINTS", value: 128400, suffix: "" },
  { label: "FIRST BLOODS", value: 312, suffix: "" },
];

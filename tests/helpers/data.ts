import { fake } from "./env";
import { COMPETITION_DEFAULTS, MEMBER_DEFAULTS } from "../../src/lib/firebase/defaults";

/** Mark seeding as done so tests control all data. */
export function markSeeded() {
  fake.db.seed("meta/seed", { version: 1, source: "test" });
}

export function addMember(code: string, over: Record<string, unknown> = {}) {
  const id = Number(over.id ?? Math.floor(Math.random() * 1e6));
  fake.db.seed(`members/${code}`, {
    ...MEMBER_DEFAULTS, id, code, handle: `h-${code}`, realName: `Name ${code}`, role: "WEB",
    joinedAt: new Date("2026-01-01"), createdAt: new Date("2026-01-02"), ...over,
  });
  return id;
}

export function addCompetition(id: number, over: Record<string, unknown> = {}) {
  fake.db.seed(`competitions/${id}`, {
    ...COMPETITION_DEFAULTS, id, slug: `comp-${id}`, name: `Comp ${id}`, year: "2026",
    placement: "5", sortOrder: id, createdAt: new Date("2026-02-02"), ...over,
  });
}

export function addDomain(id: number, slug: string, visible = true) {
  fake.db.seed(`domains/${id}`, { id, slug, label: slug.toUpperCase(), description: null, sortOrder: id, visible, createdAt: new Date() });
}

export function addTimeline(id: number, over: Record<string, unknown> = {}) {
  fake.db.seed(`timeline/${id}`, {
    id, year: "2026", title: `T${id}`, description: "d", codeSnippet: null, sortOrder: id,
    status: "published", visible: true, createdAt: new Date(), updatedAt: new Date(), ...over,
  });
}

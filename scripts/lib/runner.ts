import { buildPlan, sameDoc, type PlannedDoc, type Plan, type RawTables, type Row } from "./mapping";
import type { Sink } from "./sink";

export type Mode = "dry-run" | "apply" | "verify";

export type RunOptions = {
  mode: Mode;
  skipExisting?: boolean;
  log: (line: string) => void;
};

export type RunResult = {
  ok: boolean;
  plan: Plan;
  written: number;
  skippedExisting: number;
  adoptedUsersSkipped: number;
  mismatches: string[];
  errors: string[];
};

const TABLES: Record<keyof RawTables, string> = {
  members: "pg_members",
  domains: "pg_domains",
  member_domains: "pg_member_domains",
  member_links: "pg_member_links",
  member_achievements: "pg_member_achievements",
  competitions: "pg_competitions",
  competition_results: "pg_competition_results",
  competition_challenges: "pg_competition_challenges",
  users: "pg_users",
  admin_allowlist: "pg_admin_allowlist",
  applications: "pg_applications",
  site_settings: "pg_site_settings",
  timeline_entries: "pg_timeline_entries",
  sessions: "pg_sessions",
  oauth_states: "pg_oauth_states",
};

type Queryable = { query: (sql: string) => Promise<{ rows: Row[] }> };

/** Read every legacy table inside a READ ONLY transaction (nothing can be modified). */
export async function readTables(
  client: Queryable,
  log: (l: string) => void,
): Promise<RawTables> {
  const out = {} as RawTables;
  await client.query("BEGIN READ ONLY");
  try {
    for (const [key, table] of Object.entries(TABLES) as [keyof RawTables, string][]) {
      const exists = (await client.query(`select to_regclass('public.${table}') as t`)).rows[0]?.t;
      if (!exists) {
        log(`  ! table ${table} does not exist — treated as empty`);
        out[key] = [];
        continue;
      }
      out[key] = (await client.query(`select * from ${table} order by 1`)).rows;
    }
  } finally {
    await client.query("ROLLBACK");
  }
  return out;
}

/** Firestore forbids nested arrays, empty keys and `__x__` keys. */
export function firestoreProblem(value: unknown, path = "", inArray = false): string | null {
  if (Array.isArray(value)) {
    if (inArray) return `${path}: nested array`;
    for (let i = 0; i < value.length; i++) {
      const p = firestoreProblem(value[i], `${path}[${i}]`, true);
      if (p) return p;
    }
    return null;
  }
  if (value && typeof value === "object" && !(value instanceof Date)) {
    for (const [k, v] of Object.entries(value)) {
      if (k === "" || /^__.*__$/.test(k)) return `${path}.${k}: illegal field name`;
      const p = firestoreProblem(v, `${path}.${k}`, false);
      if (p) return p;
    }
  }
  return null;
}

export function printReport(plan: Plan, log: (l: string) => void) {
  log("\nTable                      source  planned  skipped");
  for (const [name, r] of Object.entries(plan.report)) {
    log(`${name.padEnd(26)} ${String(r.source).padStart(6)}  ${String(r.planned).padStart(7)}  ${String(r.skipped).padStart(7)}`);
  }
  log(`\nPlanned documents: ${plan.docs.length}`);
  for (const w of plan.warnings) log(`WARN ${w}`);
}

export async function runMigration(
  tables: RawTables,
  sink: Sink | null,
  opts: RunOptions,
): Promise<RunResult> {
  const { log } = opts;
  const plan = buildPlan(tables);
  const result: RunResult = {
    ok: true,
    plan,
    written: 0,
    skippedExisting: 0,
    adoptedUsersSkipped: 0,
    mismatches: [],
    errors: [],
  };

  // Integrity: every source row is either planned or explicitly skipped.
  for (const [name, r] of Object.entries(plan.report)) {
    if (r.planned + r.skipped !== r.source) {
      result.errors.push(`report mismatch for ${name}: ${r.planned}+${r.skipped} != ${r.source}`);
    }
  }
  const seen = new Set<string>();
  for (const d of plan.docs) {
    if (seen.has(d.path)) result.errors.push(`duplicate target path ${d.path}`);
    seen.add(d.path);
    const problem = firestoreProblem(d.data);
    if (problem) result.errors.push(`${d.path}: not storable in Firestore (${problem})`);
  }
  printReport(plan, log);

  if (opts.mode === "dry-run" || !sink) {
    log("\nDRY RUN — nothing was written.");
    result.ok = result.errors.length === 0;
    return result;
  }
  log(`\nTarget: ${sink.describe()}`);

  let docs: PlannedDoc[] = plan.docs;

  // Accounts already adopted by a real Firebase user must not be re-created as legacy docs.
  const keep: PlannedDoc[] = [];
  for (const d of docs) {
    if (plan.legacyUserPaths.has(d.path)) {
      const id = String(d.data.id);
      if (await sink.emailTaken(String(d.data.email), id)) {
        result.adoptedUsersSkipped += 1;
        log(`  skip ${d.path}: email already linked to a Firebase account`);
        continue;
      }
    }
    keep.push(d);
  }
  docs = keep;

  if (opts.skipExisting) {
    const have = await sink.existing(docs.map((d) => d.path));
    result.skippedExisting = have.size;
    docs = docs.filter((d) => !have.has(d.path));
    log(`  --skip-existing: ${have.size} documents already present, left untouched`);
  }

  if (opts.mode === "apply") {
    log(`Writing ${docs.length} documents…`);
    const w = await sink.write(docs);
    result.written = w.written;
    result.errors.push(...w.errors);
    await sink.raiseCounters(plan.counters);
    const stamp = new Date();
    await sink.setMeta("seed", { version: 1, source: "postgres-migration", at: stamp });
    await sink.setMeta("migration", {
      source: "postgres",
      at: stamp,
      written: w.written,
      counts: Object.fromEntries(Object.entries(plan.report).map(([k, v]) => [k, v.planned])),
    });
  }

  // Validation: re-read what we are responsible for and compare field by field.
  log("Validating…");
  const back = await sink.readBack(docs.map((d) => d.path));
  for (const d of docs) {
    const got = back.get(d.path);
    if (!got) result.mismatches.push(`${d.path}: missing in destination`);
    else if (!sameDoc(got, d.data)) result.mismatches.push(`${d.path}: field mismatch`);
  }

  // Collection counts: destination must hold at least what the plan wrote.
  const expected = new Map<string, { group: boolean; n: number }>();
  for (const d of plan.docs) {
    const parts = d.path.split("/");
    const group = parts.length > 2;
    const name = group ? parts[parts.length - 2] : parts[0];
    const key = `${group ? "group" : "col"}:${name}`;
    expected.set(key, { group, n: (expected.get(key)?.n ?? 0) + 1 });
  }
  for (const [key, v] of expected) {
    const name = key.split(":")[1];
    const have = await sink.count(name, v.group);
    const ok = have >= v.n - result.adoptedUsersSkipped * (name === "users" ? 1 : 0);
    log(`  ${name.padEnd(14)} destination=${have} expected>=${v.n} ${ok ? "OK" : "LOW"}`);
    if (!ok) result.mismatches.push(`${name}: destination count ${have} < ${v.n}`);
  }

  result.ok = result.errors.length === 0 && result.mismatches.length === 0;
  log(
    result.ok
      ? `\nVERIFIED: ${docs.length} documents match the PostgreSQL source.`
      : `\nFAILED: ${result.errors.length} errors, ${result.mismatches.length} mismatches.`,
  );
  for (const m of result.mismatches.slice(0, 20)) log(`  MISMATCH ${m}`);
  for (const e of result.errors.slice(0, 20)) log(`  ERROR ${e}`);
  return result;
}

/**
 * PostgreSQL → Firestore migration (read-only on PostgreSQL, idempotent).
 *
 *   npm run migrate:pg                       dry run (default, writes nothing)
 *   npm run migrate:pg -- --apply            write to Firestore
 *   npm run migrate:pg -- --apply --skip-existing   never overwrite existing docs
 *   npm run migrate:pg -- --verify           compare Firestore with PostgreSQL only
 *
 * Needs DATABASE_URL (source) and, for --apply/--verify, FIREBASE_* (target).
 * The PostgreSQL database is never modified or deleted.
 */
process.env.TZ = process.env.TZ || "UTC"; // legacy timestamps were stored as UTC wall time

import { appendFileSync, mkdirSync } from "node:fs";
import { config } from "dotenv";
import { Client } from "pg";
import { readTables, runMigration, type Mode } from "./lib/runner";
import { FirestoreSink, firestoreFromEnv } from "./lib/sink";

config({ path: ".env.local" });
config({ path: ".env" });

async function main() {
  const args = new Set(process.argv.slice(2));
  const mode: Mode = args.has("--apply") ? "apply" : args.has("--verify") ? "verify" : "dry-run";

  mkdirSync("migration-logs", { recursive: true });
  const file = `migration-logs/migration-${new Date().toISOString().replace(/[:.]/g, "-")}.log`;
  const log = (line: string) => {
    console.log(line);
    appendFileSync(file, line + "\n");
  };
  log(`Mode: ${mode}${args.has("--skip-existing") ? " (skip-existing)" : ""}   log: ${file}`);

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL (PostgreSQL source) is required.");
  const pg = new Client({ connectionString: url });
  await pg.connect();
  let tables;
  try {
    tables = await readTables(pg, log);
  } finally {
    await pg.end();
  }

  let sink = null;
  if (mode !== "dry-run") {
    const { db, project } = firestoreFromEnv();
    sink = new FirestoreSink(db, project);
  }
  const result = await runMigration(tables, sink, {
    mode,
    skipExisting: args.has("--skip-existing"),
    log,
  });
  process.exit(result.ok ? 0 : 1);
}

main().catch((err) => {
  console.error("Migration failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});

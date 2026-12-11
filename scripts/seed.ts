/**
 * Explicit Firestore bootstrap for a brand-new project (idempotent).
 *   npm run seed
 * Skipped automatically when data was migrated (meta/seed marker present).
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });

async function main() {
  const { runSeed } = await import("../src/db/seed");
  await runSeed();
  console.log("Seed complete (or already applied).");
}
main().catch((e) => {
  console.error("Seed failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});

/**
 * Read-only production migration sync (LIC-226).
 *
 * Set in .env.local (not committed):
 *   SUPABASE_DB_PASSWORD  — Supabase Dashboard → Project Settings → Database
 *
 * Does not run `supabase db push`.
 *
 * Usage: node scripts/supabase-prod-baseline.mjs
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const PROJECT_REF = "dbjoimidfbftammchnql";
const POOLER_HOST = "aws-0-eu-west-2.pooler.supabase.com";

function loadEnvLocal() {
  const path = resolve(process.cwd(), ".env.local");
  if (!existsSync(path)) return;
  const text = readFileSync(path, "utf8");
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, {
    stdio: "inherit",
    encoding: "utf8",
    env: process.env,
  });
  if (r.status !== 0) {
    process.exit(r.status ?? 1);
  }
}

loadEnvLocal();
const password = process.env.SUPABASE_DB_PASSWORD;
if (!password) {
  console.error(
    "Missing SUPABASE_DB_PASSWORD. Add it to .env.local, then re-run.\n" +
      "(Supabase Dashboard → Project Settings → Database → Database password)",
  );
  process.exit(1);
}

const encoded = encodeURIComponent(password);
const remoteUrl = `postgresql://postgres.${PROJECT_REF}:${encoded}@${POOLER_HOST}:6543/postgres`;

console.log("Fetching remote migration history into supabase/migrations/ …");
run("npx", ["supabase", "migration", "fetch", `--remote=${remoteUrl}`]);

console.log("\nMigration list (local vs remote):");
run("npx", ["supabase", "migration", "list", `--remote=${remoteUrl}`]);

console.log("\nWriting declarative schema baseline to supabase/schemas/ …");
run("npx", [
  "supabase",
  "db",
  "pull",
  "--declarative",
  `--remote=${remoteUrl}`,
  "--yes",
]);

console.log("\nDone. Review git diff; do not run db push against production.");
#!/usr/bin/env node
/**
 * LIC unattended Mac runner (LIC-237).
 *
 * Polls Linear every launchd tick:
 *  1. Build: highest-priority `grok-ready` (not `needs-sim`) → worktree +
 *     headless `grok -p`, push `v4/<id>`, comment, strip label, In Review.
 *     An existing `v4/<id>` branch is checked out as-is. The prompt rebases
 *     it onto origin/master before the fix list.
 *  2. Deploy: each `claude-approved` → rebase onto origin/master, apply
 *     additive migrations (guarded), merge to master, build/tests,
 *     `npm run deploy -- --yes`, comment version, strip label.
 *     A rebase clash goes back to `grok-ready` for 3 rounds.
 *
 * Secrets: `~/.lic-runner.env` (never the repo).
 * Kill switch: `~/.lic-runner-paused` → exit 0 immediately.
 * Lock: `~/.lic-runner.lock` (one job at a time).
 *
 * Usage:
 *   node scripts/agent-runner.mjs              # one poll cycle
 *   node scripts/agent-runner.mjs --dry-run    # Linear + plan only
 *   node scripts/agent-runner.mjs --install    # write + load launchd plist
 *   node scripts/agent-runner.mjs --uninstall  # unload launchd
 */
import { spawn, spawnSync, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  replaceFunctionNames,
  reviewMigration,
} from "./migration-guard.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT_DEFAULT = path.resolve(__dirname, "..");

const HOME = os.homedir();
const ENV_PATH = path.join(HOME, ".lic-runner.env");
const PAUSE_PATH = path.join(HOME, ".lic-runner-paused");
const LOCK_PATH = path.join(HOME, ".lic-runner.lock");
const LOG_PATH = path.join(HOME, "Library", "Logs", "lic-runner.log");
const STATE_DIR = path.join(HOME, ".lic-runner");
const WORKTREE_ROOT = path.join(STATE_DIR, "worktrees");
/** Dedicated checkout for merge + deploy. Never touches Sim's working copy. */
export const DEPLOY_WORKTREE_DIR = path.join(STATE_DIR, "deploy");
const ENV_LOCAL_NAME = ".env.local";
const PLIST_LABEL = "com.learnincurve.agent-runner";
const PLIST_DEST = path.join(HOME, "Library", "LaunchAgents", `${PLIST_LABEL}.plist`);
const PLIST_SRC = path.join(__dirname, "launchd", `${PLIST_LABEL}.plist`);

const LINEAR_URL = "https://api.linear.app/graphql";
const TEAM_KEY = "LIC";
const LABEL_GROK_READY = "grok-ready";
const LABEL_CLAUDE_APPROVED = "claude-approved";
const LABEL_NEEDS_SIM = "needs-sim";
const STATE_IN_REVIEW = "In Review";
const GROK_TIMEOUT_MS = 60 * 60 * 1000;
const LOCK_STALE_MS = 70 * 60 * 1000;

const argv = new Set(process.argv.slice(2));
const dryRun = argv.has("--dry-run");
const doInstall = argv.has("--install");
const doUninstall = argv.has("--uninstall");

// --- logging --------------------------------------------------------------

function ensureLogDir() {
  fs.mkdirSync(path.dirname(LOG_PATH), { recursive: true });
}

function log(line) {
  ensureLogDir();
  const stamp = new Date().toISOString();
  const row = `[${stamp}] ${line}\n`;
  process.stdout.write(row);
  fs.appendFileSync(LOG_PATH, row);
}

function die(msg, code = 1) {
  log(`FATAL: ${msg}`);
  process.exit(code);
}

// --- env ------------------------------------------------------------------

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const raw of fs.readFileSync(filePath, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function resolveConfig() {
  const fileEnv = loadEnvFile(ENV_PATH);
  const get = (key, fallback = "") =>
    process.env[key] || fileEnv[key] || fallback;

  const repoRoot = path.resolve(get("LIC_REPO", REPO_ROOT_DEFAULT));
  const grokBin = resolveGrokBin(get("GROK_BIN", ""));
  return {
    linearApiKey: get("LINEAR_API_KEY", ""),
    repoRoot,
    grokBin,
    teamKey: get("LIC_TEAM_KEY", TEAM_KEY),
    remote: get("LIC_GIT_REMOTE", "origin"),
    masterBranch: get("LIC_MASTER_BRANCH", "master"),
    supabaseDbUrl: get("SUPABASE_DB_URL", "").trim(),
  };
}

function resolveGrokBin(preferred) {
  if (preferred && fs.existsSync(preferred)) return preferred;
  const which = spawnSync("which", ["grok"], { encoding: "utf8" });
  if (which.status === 0) {
    const p = which.stdout.trim();
    if (p) return p;
  }
  const candidates = [
    path.join(HOME, ".local", "bin", "grok"),
    path.join(HOME, "bin", "grok"),
    "/usr/local/bin/grok",
    "/opt/homebrew/bin/grok",
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return "grok";
}

// --- lock / pause ---------------------------------------------------------

export function isPaused(pausePath = PAUSE_PATH) {
  return fs.existsSync(pausePath);
}

function readLock(lockPath = LOCK_PATH) {
  try {
    return JSON.parse(fs.readFileSync(lockPath, "utf8"));
  } catch {
    return null;
  }
}

function acquireLock(lockPath = LOCK_PATH) {
  fs.mkdirSync(path.dirname(lockPath), { recursive: true });
  if (fs.existsSync(lockPath)) {
    const existing = readLock(lockPath);
    const age = existing?.startedAt
      ? Date.now() - Date.parse(existing.startedAt)
      : 0;
    if (existing?.pid) {
      try {
        process.kill(existing.pid, 0);
        if (age < LOCK_STALE_MS) {
          return false;
        }
        log(
          `stale lock from pid ${existing.pid} (${Math.round(age / 1000)}s) - taking over`,
        );
      } catch {
        log(`dead lock from pid ${existing?.pid} - taking over`);
      }
    }
  }
  fs.writeFileSync(
    lockPath,
    JSON.stringify(
      { pid: process.pid, startedAt: new Date().toISOString() },
      null,
      2,
    ),
  );
  return true;
}

function releaseLock(lockPath = LOCK_PATH) {
  try {
    const existing = readLock(lockPath);
    if (existing?.pid && existing.pid !== process.pid) return;
    fs.unlinkSync(lockPath);
  } catch {
    // ignore
  }
}

// --- Linear GraphQL -------------------------------------------------------

async function linearRequest(apiKey, query, variables = {}) {
  const res = await fetch(LINEAR_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: apiKey,
    },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors?.length) {
    const msg = json.errors?.map((e) => e.message).join("; ") || res.statusText;
    throw new Error(`Linear API: ${msg}`);
  }
  return json.data;
}

export function pickHighestPriority(issues) {
  const rank = (p) => (p == null || p === 0 ? 99 : p);
  return [...issues].sort((a, b) => {
    const pr = rank(a.priority) - rank(b.priority);
    if (pr !== 0) return pr;
    return String(a.identifier).localeCompare(String(b.identifier));
  })[0];
}

export function branchNameForIssue(identifier) {
  return `v4/${identifier}`;
}

export function hasLabel(issue, name) {
  return (issue.labels?.nodes || []).some((l) => l.name === name);
}

export function withoutLabel(issue, name) {
  return (issue.labels?.nodes || []).filter((l) => l.name !== name);
}

async function listIssuesByLabel(cfg, labelName) {
  const data = await linearRequest(
    cfg.linearApiKey,
    `query ($team: String!, $label: String!) {
      issues(
        filter: {
          team: { key: { eq: $team } }
          labels: { name: { eq: $label } }
          state: { type: { nin: ["completed", "canceled"] } }
        }
        first: 50
      ) {
        nodes {
          id
          identifier
          title
          description
          priority
          url
          branchName
          labels { nodes { id name } }
          state { id name type }
        }
      }
    }`,
    { team: cfg.teamKey, label: labelName },
  );
  return data.issues.nodes;
}

async function getTeamStateId(cfg, stateName) {
  const data = await linearRequest(
    cfg.linearApiKey,
    `query ($team: String!) {
      teams(filter: { key: { eq: $team } }) {
        nodes {
          states { nodes { id name type } }
        }
      }
    }`,
    { team: cfg.teamKey },
  );
  const states = data.teams.nodes[0]?.states?.nodes || [];
  const hit = states.find((s) => s.name === stateName);
  if (!hit) throw new Error(`Linear state not found: ${stateName}`);
  return hit.id;
}

async function getLabelId(cfg, labelName) {
  const data = await linearRequest(
    cfg.linearApiKey,
    `query ($team: String!) {
      teams(filter: { key: { eq: $team } }) {
        nodes {
          labels { nodes { id name } }
        }
      }
    }`,
    { team: cfg.teamKey },
  );
  const labels = data.teams.nodes[0]?.labels?.nodes || [];
  const hit = labels.find((l) => l.name === labelName);
  if (!hit) throw new Error(`Linear label not found: ${labelName}`);
  return hit.id;
}

async function listIssueComments(cfg, issueId) {
  const data = await linearRequest(
    cfg.linearApiKey,
    `query ($id: String!) {
      issue(id: $id) {
        comments(first: 100) { nodes { body } }
      }
    }`,
    { id: issueId },
  );
  return (data.issue?.comments?.nodes || []).map((node) => node.body || "");
}

async function commentOnIssue(cfg, issueId, body) {
  await linearRequest(
    cfg.linearApiKey,
    `mutation ($issueId: String!, $body: String!) {
      commentCreate(input: { issueId: $issueId, body: $body }) {
        success
      }
    }`,
    { issueId, body },
  );
}

async function setIssueLabelsAndState(cfg, issue, { remove = [], add = [], stateName }) {
  const current = issue.labels?.nodes || [];
  const removeSet = new Set(remove);
  const kept = current.filter((l) => !removeSet.has(l.name));
  const keptNames = new Set(kept.map((l) => l.name));
  const labelIds = kept.map((l) => l.id);
  for (const name of add) {
    if (keptNames.has(name)) continue;
    labelIds.push(await getLabelId(cfg, name));
  }

  const input = { labelIds };
  if (stateName) {
    input.stateId = await getTeamStateId(cfg, stateName);
  }

  await linearRequest(
    cfg.linearApiKey,
    `mutation ($id: String!, $input: IssueUpdateInput!) {
      issueUpdate(id: $id, input: $input) { success }
    }`,
    { id: issue.id, input },
  );
}

// --- git helpers ----------------------------------------------------------

function git(cfg, args, opts = {}) {
  const cwd = opts.cwd || cfg.repoRoot;
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: opts.stdio || ["ignore", "pipe", "pipe"],
  }).trim();
}

function removeWorktreeIfPresent(cfg, worktreePath) {
  if (!fs.existsSync(worktreePath)) return;
  try {
    git(cfg, ["worktree", "remove", "--force", worktreePath]);
  } catch {
    fs.rmSync(worktreePath, { recursive: true, force: true });
    try {
      git(cfg, ["worktree", "prune"]);
    } catch {
      // ignore
    }
  }
}

function ensureWorktree(cfg, branch) {
  fs.mkdirSync(WORKTREE_ROOT, { recursive: true });
  const worktreePath = path.join(WORKTREE_ROOT, branch.replace(/\//g, "-"));
  const remoteHasBranch = remoteBranchExists(cfg, branch);
  const fetchArgs = ["fetch", cfg.remote, cfg.masterBranch];
  if (remoteHasBranch) fetchArgs.push(branch);
  fetchArgs.push("--quiet");
  git(cfg, fetchArgs);

  removeWorktreeIfPresent(cfg, worktreePath);

  try {
    git(cfg, ["branch", "-D", branch]);
  } catch {
    // may not exist, or may still be checked out elsewhere
  }

  // Existing ticket branch: start from that tip so Grok can rebase onto
  // master. New ticket: start from origin/master.
  const startPoint = remoteHasBranch
    ? `${cfg.remote}/${branch}`
    : `${cfg.remote}/${cfg.masterBranch}`;
  git(cfg, ["worktree", "add", "-B", branch, worktreePath, startPoint]);
  prepareBuildOnlyEnv(cfg.repoRoot, worktreePath);
  return { worktreePath, existingBranch: remoteHasBranch };
}

const DEPLOY_BRANCH_LOCAL = "lic-runner-deploy";

/**
 * Persistent worktree for merge + deploy. Uses branch `lic-runner-deploy`
 * (not `master`) so it never fights Sim's checkout. Resets to origin/master
 * before each deploy.
 */
function ensureDeployWorktree(cfg) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  git(cfg, ["fetch", cfg.remote, cfg.masterBranch, "--quiet"]);

  const deployPath = DEPLOY_WORKTREE_DIR;
  if (!fs.existsSync(path.join(deployPath, ".git")) && !fs.existsSync(deployPath)) {
    git(cfg, [
      "worktree",
      "add",
      "-B",
      DEPLOY_BRANCH_LOCAL,
      deployPath,
      `${cfg.remote}/${cfg.masterBranch}`,
    ]);
  } else if (!fs.existsSync(path.join(deployPath, ".git"))) {
    // Path exists but is not a worktree (partial failure). Recreate.
    fs.rmSync(deployPath, { recursive: true, force: true });
    git(cfg, [
      "worktree",
      "add",
      "-B",
      DEPLOY_BRANCH_LOCAL,
      deployPath,
      `${cfg.remote}/${cfg.masterBranch}`,
    ]);
  }

  git(cfg, ["fetch", cfg.remote, "--quiet"], { cwd: deployPath });
  try {
    git(cfg, ["rebase", "--abort"], { cwd: deployPath });
  } catch {
    // no rebase in progress
  }
  git(cfg, ["checkout", "-B", DEPLOY_BRANCH_LOCAL], { cwd: deployPath });
  git(cfg, ["reset", "--hard", `${cfg.remote}/${cfg.masterBranch}`], {
    cwd: deployPath,
  });
  git(cfg, ["clean", "-fd"], { cwd: deployPath });

  // Deploy may need full local secrets for `npm run build` before push.
  // Copy from Sim's main checkout; never into build worktrees.
  copyEnvLocal(cfg.repoRoot, deployPath);
  return deployPath;
}

/** Public / build-safe keys only. No service roles, Stripe secrets, etc. */
export function isSafeBuildEnvKey(key) {
  return key.startsWith("NEXT_PUBLIC_");
}

export function filterSafeBuildEnvLines(raw) {
  const out = [];
  for (const line of String(raw).split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (isSafeBuildEnvKey(key)) out.push(trimmed);
  }
  return out;
}

/**
 * Strip any full .env.local from a build worktree and write public keys only.
 * Source is Sim's repo .env.local when present; never copies secrets.
 */
export function prepareBuildOnlyEnv(repoRoot, worktreePath) {
  const dest = path.join(worktreePath, ENV_LOCAL_NAME);
  for (const name of [ENV_LOCAL_NAME, ".env", ".env.development.local"]) {
    const p = path.join(worktreePath, name);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  const source = path.join(repoRoot, ENV_LOCAL_NAME);
  if (!fs.existsSync(source)) {
    log(`build env: no ${ENV_LOCAL_NAME} in repo - build may need NEXT_PUBLIC_*`);
    return { wrote: false, keys: [] };
  }
  const lines = filterSafeBuildEnvLines(fs.readFileSync(source, "utf8"));
  fs.writeFileSync(
    dest,
    `# LIC runner build-only env (NEXT_PUBLIC_* only). Do not add secrets.\n${lines.join("\n")}${lines.length ? "\n" : ""}`,
    "utf8",
  );
  return {
    wrote: true,
    keys: lines.map((l) => l.slice(0, l.indexOf("="))),
  };
}

function copyEnvLocal(repoRoot, destRoot) {
  const source = path.join(repoRoot, ENV_LOCAL_NAME);
  const dest = path.join(destRoot, ENV_LOCAL_NAME);
  if (!fs.existsSync(source)) return;
  fs.copyFileSync(source, dest);
}

/**
 * After a failed deploy: if a merge commit already exists, hard-reset the
 * deploy worktree to the pre-merge SHA. merge --abort only works mid-merge.
 */
export function deployFailureRollback({ preMergeSha, headSha, mergeInProgress }) {
  if (mergeInProgress) {
    return { action: "merge-abort", resetTo: null };
  }
  if (preMergeSha && headSha && preMergeSha !== headSha) {
    return { action: "reset-hard", resetTo: preMergeSha };
  }
  return { action: "none", resetTo: null };
}

export function deployWorktreePath(stateDir = STATE_DIR) {
  return path.join(stateDir, "deploy");
}

function gitStatus(cfg, args, opts = {}) {
  const cwd = opts.cwd || cfg.repoRoot;
  const result = spawnSync("git", args, { cwd, encoding: "utf8" });
  return {
    status: result.status ?? 1,
    stdout: (result.stdout || "").trim(),
    stderr: (result.stderr || "").trim(),
  };
}

export function scrubSecret(message, secret) {
  let out = String(message || "");
  const hidden = String(secret || "").trim();
  if (hidden) out = out.split(hidden).join("[redacted]");
  return out;
}

export const REBASE_CLASH_NOTE = "rebase onto origin/master, keep both sides";
export const REBASE_CLASH_ROUNDS_BEFORE_SIM = 3;
export const MAIN_CHECKOUT_DEFAULT = "/Users/sims/Projects/Learn-in-Curve";

export function mainCheckoutPath() {
  return process.env.LIC_MAIN_CHECKOUT || MAIN_CHECKOUT_DEFAULT;
}

export function clashRoundsSoFar(commentBodies) {
  return (commentBodies || []).reduce(
    (count, body) =>
      count + (String(body).includes(REBASE_CLASH_NOTE) ? 1 : 0),
    0,
  );
}

export function planRebaseClash({ priorRounds, conflictFiles }) {
  const round = priorRounds + 1;
  const files = conflictFiles || [];
  if (round <= REBASE_CLASH_ROUNDS_BEFORE_SIM) {
    return {
      action: "grok-ready",
      add: [LABEL_GROK_READY],
      remove: [LABEL_CLAUDE_APPROVED, LABEL_NEEDS_SIM],
      round,
      conflictFiles: files,
    };
  }
  return {
    action: "needs-sim",
    add: [LABEL_NEEDS_SIM],
    remove: [LABEL_CLAUDE_APPROVED, LABEL_GROK_READY],
    round,
    conflictFiles: files,
  };
}

export function formatRebaseClashComment({ branch, plan }) {
  const files = plan.conflictFiles.length
    ? plan.conflictFiles.map((file) => `- \`${file}\``).join("\n")
    : "- (git did not name the files)";
  const labelLine =
    plan.action === "grok-ready"
      ? `Clash round ${plan.round} of ${REBASE_CLASH_ROUNDS_BEFORE_SIM}. Removed \`${LABEL_CLAUDE_APPROVED}\`. Added \`${LABEL_GROK_READY}\`.`
      : `Clash round ${plan.round}. Removed \`${LABEL_CLAUDE_APPROVED}\`. Added \`${LABEL_NEEDS_SIM}\` after ${REBASE_CLASH_ROUNDS_BEFORE_SIM} clash rounds.`;
  return [
    `**Runner (deploy):** rebase of \`${branch}\` onto \`origin/master\` clashed.`,
    "",
    "Clashing files:",
    files,
    "",
    REBASE_CLASH_NOTE,
    "",
    labelLine,
  ].join("\n");
}

export function parseMigrationNameStatus(diffText) {
  const added = [];
  const blocked = [];
  for (const line of String(diffText || "").split("\n")) {
    if (!line.trim()) continue;
    const parts = line.split("\t");
    const status = parts[0];
    if (status === "A" && parts[1] && parts[1].endsWith(".sql")) {
      added.push(parts[1]);
    } else {
      blocked.push(line.trim());
    }
  }
  added.sort();
  return { added, blocked };
}

export function migrationFileIdentity(filePath) {
  const base = path.basename(filePath);
  const match = /^(\d{8,})_(.+)\.sql$/.exec(base);
  if (!match) return null;
  return { version: match[1], name: match[2], filename: base };
}

export function planMigrationDeploy({
  addedFiles,
  blockedFiles,
  guardFailures,
  dbUrl,
}) {
  const blocked = blockedFiles || [];
  const failures = guardFailures || [];
  const added = addedFiles || [];
  const url = String(dbUrl || "").trim();

  if (blocked.length) {
    return {
      action: "needs-sim",
      comment: `This branch changes migration files that are already in master (${blocked.join(", ")}). The runner only applies new files under supabase/migrations. Nothing was applied.`,
    };
  }
  if (failures.length) {
    const lines = failures
      .map((failure) => `${failure.file}: ${failure.reason}`)
      .join(" ");
    return {
      action: "needs-sim",
      comment: `The migration guard rejected this branch. ${lines} Nothing was applied.`,
    };
  }
  if (added.length && !url) {
    return { action: "needs-sim", comment: "SUPABASE_DB_URL not set" };
  }
  if (!added.length) return { action: "proceed", comment: "" };
  return { action: "apply", comment: "" };
}

export function migrationNeedsSimComment(reason) {
  return `**Runner (deploy):** did not merge.\n\n${reason}\n\nAdded \`${LABEL_NEEDS_SIM}\`.`;
}

export function formatMigrationAppliedNote({ applied, skipped }) {
  const parts = [];
  if (applied?.length) {
    parts.push(
      `Migrations applied: ${applied.map((file) => `\`${file}\``).join(", ")}.`,
    );
  }
  if (skipped?.length) {
    parts.push(
      `Already in schema_migrations, not run again: ${skipped.map((file) => `\`${file}\``).join(", ")}.`,
    );
  }
  if (!parts.length) return "";
  return `\n\n${parts.join(" ")}`;
}

export function planMainCheckoutFastForward({ branch, dirty, checkoutExists }) {
  if (!checkoutExists) return { action: "skip", reason: "missing" };
  if (branch !== "master") return { action: "skip", reason: "not on master" };
  if (dirty) return { action: "skip", reason: "dirty" };
  return { action: "ff-only", reason: "" };
}

function restoreDeployBranch(cfg, deployPath) {
  try {
    git(cfg, ["rebase", "--abort"], { cwd: deployPath });
  } catch {
    // not rebasing
  }
  const masterRef = `${cfg.remote}/${cfg.masterBranch}`;
  git(cfg, ["checkout", "-B", DEPLOY_BRANCH_LOCAL, masterRef], {
    cwd: deployPath,
  });
  git(cfg, ["reset", "--hard", masterRef], { cwd: deployPath });
  git(cfg, ["clean", "-fd"], { cwd: deployPath });
}

function rebaseFeatureBranch(cfg, deployPath, branch) {
  if (!branch.startsWith("v4/")) {
    throw new Error(`refusing to rebase unsafe branch ${branch}`);
  }
  const masterRef = `${cfg.remote}/${cfg.masterBranch}`;
  git(cfg, ["fetch", cfg.remote, cfg.masterBranch, branch], {
    cwd: deployPath,
  });
  try {
    git(cfg, ["rebase", "--abort"], { cwd: deployPath });
  } catch {
    // not rebasing
  }
  git(cfg, ["checkout", "-B", "lic-runner-rebase", `${cfg.remote}/${branch}`], {
    cwd: deployPath,
  });
  const rebase = gitStatus(cfg, ["rebase", masterRef], { cwd: deployPath });
  if (rebase.status === 0) {
    return { clean: true, conflictFiles: [] };
  }
  const listed = gitStatus(cfg, ["diff", "--name-only", "--diff-filter=U"], {
    cwd: deployPath,
  });
  const conflictFiles = listed.stdout
    ? listed.stdout.split("\n").map((file) => file.trim()).filter(Boolean)
    : [];
  const text = `${rebase.stdout}\n${rebase.stderr}`;
  const isClash =
    conflictFiles.length > 0 ||
    /conflict/i.test(text) ||
    /could not apply/i.test(text);
  restoreDeployBranch(cfg, deployPath);
  if (!isClash) {
    throw new Error(
      `Rebase of ${branch} onto ${masterRef} failed: ${rebase.stderr || rebase.stdout || "unknown git error"}`,
    );
  }
  return { clean: false, conflictFiles };
}

function forcePushRebasedBranch(cfg, deployPath, branch) {
  if (!branch.startsWith("v4/") || branch === "master" || branch === "main") {
    throw new Error(`refusing to force-push ${branch}`);
  }
  const push = gitStatus(
    cfg,
    ["push", "--force-with-lease", cfg.remote, `HEAD:${branch}`],
    { cwd: deployPath },
  );
  if (push.status !== 0) {
    throw new Error(
      `Force-push of ${branch} failed: ${scrubSecret(push.stderr || push.stdout, cfg.supabaseDbUrl)}`,
    );
  }
}

async function loadPg(repoRoot) {
  try {
    return await import("pg");
  } catch (err) {
    log(`pg is not installed (${err.message}); running npm install`);
    execFileSync("npm", ["install", "--include=dev"], {
      cwd: repoRoot,
      stdio: "inherit",
      env: process.env,
    });
    return await import("pg");
  }
}

async function defaultConnect(dbUrl, repoRoot) {
  const loaded = await loadPg(repoRoot);
  const Client = loaded.Client || loaded.default?.Client;
  if (!Client) throw new Error("pg Client export missing");
  const local = /localhost|127\.0\.0\.1/.test(dbUrl);
  const client = new Client({
    connectionString: dbUrl,
    ssl: local ? undefined : { rejectUnauthorized: false },
  });
  await client.connect();
  return client;
}

async function schemaMigrationColumns(client) {
  const res = await client.query(
    `select column_name from information_schema.columns
     where table_schema = 'supabase_migrations'
       and table_name = 'schema_migrations'`,
  );
  return new Set(res.rows.map((row) => row.column_name));
}

async function insertSchemaMigration(client, columns, file) {
  if (!columns.has("version")) {
    throw new Error(
      "supabase_migrations.schema_migrations has no version column",
    );
  }
  const fields = ["version"];
  const values = [file.version];
  if (columns.has("name")) {
    fields.push("name");
    values.push(file.name);
  }
  if (columns.has("statements")) {
    fields.push("statements");
    values.push(file.statements);
  }
  const placeholders = values.map((_, index) => `$${index + 1}`).join(", ");
  await client.query(
    `insert into supabase_migrations.schema_migrations (${fields.join(", ")})
     values (${placeholders})
     on conflict (version) do nothing`,
    values,
  );
}

export async function applyAdditiveMigrations({
  dbUrl,
  files,
  connect,
  repoRoot,
}) {
  if (!String(dbUrl || "").trim()) {
    throw new Error("SUPABASE_DB_URL not set");
  }
  const prepared = files.map((file) => {
    const review = reviewMigration(file.sql);
    if (!review.ok) {
      throw new Error(
        `${file.filename}: ${review.reasons.join("; ")}. Nothing was applied.`,
      );
    }
    return { ...file, statements: review.statements };
  });

  let client;
  try {
    client = await (connect
      ? connect(dbUrl)
      : defaultConnect(dbUrl, repoRoot));
    const existing = [];
    for (const file of prepared) {
      for (const fn of replaceFunctionNames(file.sql)) {
        const res = await client.query(
          `select 1
           from pg_proc p
           join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = $1 and p.proname = $2
           limit 1`,
          [fn.schema, fn.name],
        );
        if (res.rowCount) existing.push(`${fn.schema}.${fn.name}`);
      }
    }
    if (existing.length) {
      throw new Error(
        `function ${existing.join(", ")} already exists; create or replace is only allowed for a new function name. Nothing was applied.`,
      );
    }

    await client.query("begin");
    const applied = [];
    const skipped = [];
    let columns = null;
    for (const file of prepared) {
      const seen = await client.query(
        "select version from supabase_migrations.schema_migrations where version = $1",
        [file.version],
      );
      if (seen.rowCount) {
        skipped.push(file.filename);
        continue;
      }
      for (const statement of file.statements) {
        await client.query(statement);
      }
      if (!columns) columns = await schemaMigrationColumns(client);
      await insertSchemaMigration(client, columns, file);
      applied.push(file.filename);
    }
    await client.query("commit");
    return { applied, skipped };
  } catch (err) {
    if (client) {
      try {
        await client.query("rollback");
      } catch {
        // no open transaction
      }
    }
    const message = scrubSecret(err.message, dbUrl);
    if (message.includes("Nothing was applied")) {
      throw new Error(message);
    }
    if (message.startsWith("Migration apply failed")) {
      throw new Error(message);
    }
    throw new Error(
      `Migration apply failed and was rolled back: ${message}`,
    );
  } finally {
    if (client) {
      try {
        await client.end();
      } catch {
        // ignore
      }
    }
  }
}

function fastForwardMainCheckout(cfg) {
  const checkout = mainCheckoutPath();
  if (!fs.existsSync(path.join(checkout, ".git"))) {
    log(`main checkout missing (${checkout}) - skip fast-forward`);
    return;
  }
  const branch = git(cfg, ["rev-parse", "--abbrev-ref", "HEAD"], {
    cwd: checkout,
  });
  const porcelain = git(cfg, ["status", "--porcelain"], { cwd: checkout });
  const plan = planMainCheckoutFastForward({
    branch,
    dirty: porcelain.length > 0,
    checkoutExists: true,
  });
  if (plan.action !== "ff-only") {
    log(`main checkout skip (${plan.reason})`);
    return;
  }
  git(cfg, ["fetch", cfg.remote, cfg.masterBranch], { cwd: checkout });
  git(cfg, ["merge", "--ff-only", `${cfg.remote}/${cfg.masterBranch}`], {
    cwd: checkout,
  });
  log(`main checkout fast-forwarded to ${cfg.remote}/${cfg.masterBranch}`);
}

function remoteBranchExists(cfg, branch) {
  try {
    git(cfg, ["ls-remote", "--exit-code", "--heads", cfg.remote, branch]);
    return true;
  } catch {
    return false;
  }
}

function readSiteVersion(repoRoot) {
  const file = path.join(repoRoot, "src", "lib", "site-version.ts");
  const text = fs.readFileSync(file, "utf8");
  const m = /SITE_VERSION\s*=\s*"(\d+\.\d+)"/.exec(text);
  return m?.[1] || "unknown";
}

// --- grok headless --------------------------------------------------------

export function buildPrompt(issue, branch, worktreePath, options = {}) {
  const existingBranch = options.existingBranch === true;
  const where = existingBranch
    ? `You are already in a git worktree at ${worktreePath} on branch ${branch}. This branch already exists. First rebase it onto origin/master, keeping both sides of any clash, before doing the fix list.`
    : `You are already in a clean git worktree at ${worktreePath} on branch ${branch} (from latest master).`;
  return [
    `Work Linear issue ${issue.identifier} (team LIC).`,
    `Read the run rules at the top of LIC-215 first.`,
    where,
    `Implement the ticket. Follow DESIGN.md for any UI.`,
    `Do not merge to master. Do not run npm run deploy. Do not change production env vars.`,
    `Do not apply migrations, run seeds, run supabase db push, or run SQL against any database. Write migration files only; they are applied in the deploy step after Claude's audit.`,
    `Hard stops from LIC-215: if the work needs Stripe/checkout/entitlements/payments changes, or destructive/backfill edits to real learner rows, or a decision you cannot answer from the ticket / LIC-208 / v4 spec / mockups: stop, do not push a half-finished branch, and say needs-sim in your final line.`,
    `When done: run npm run build and npm run test:unit, commit, push origin ${branch}.`,
    `Do not move Linear state or labels yourself; the Mac runner will comment and set In Review.`,
    `End your reply with a short SUMMARY block: files changed, migrations added (or none), how Claude should test.`,
  ].join(" ");
}

function runGrokHeadless(cfg, { cwd, prompt }) {
  const args = [
    "--no-auto-update",
    "--always-approve",
    "--no-alt-screen",
    "--cwd",
    cwd,
    "--output-format",
    "plain",
    "-p",
    prompt,
  ];
  log(`spawning: ${cfg.grokBin} ${args.filter((_, i) => i < 8).join(" ")} …`);
  if (dryRun) {
    log("dry-run: skipped grok");
    return { code: 0, stdout: "[dry-run]", stderr: "" };
  }

  return new Promise((resolve) => {
    const child = spawn(cfg.grokBin, args, {
      cwd,
      env: { ...process.env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      log(`grok timeout after ${GROK_TIMEOUT_MS}ms - killing`);
      child.kill("SIGKILL");
    }, GROK_TIMEOUT_MS);

    child.stdout.on("data", (buf) => {
      const s = buf.toString();
      stdout += s;
      fs.appendFileSync(LOG_PATH, s);
    });
    child.stderr.on("data", (buf) => {
      const s = buf.toString();
      stderr += s;
      fs.appendFileSync(LOG_PATH, s);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

function runNpm(cwd, scriptArgs) {
  if (dryRun) {
    log(`dry-run: npm ${scriptArgs.join(" ")} in ${cwd}`);
    return;
  }
  execFileSync("npm", scriptArgs, {
    cwd,
    stdio: "inherit",
    env: process.env,
  });
}

// --- jobs -----------------------------------------------------------------

async function runBuildJob(cfg) {
  const ready = (await listIssuesByLabel(cfg, LABEL_GROK_READY)).filter(
    (i) => !hasLabel(i, LABEL_NEEDS_SIM),
  );
  if (!ready.length) {
    log("build: no grok-ready issues");
    return;
  }
  const issue = pickHighestPriority(ready);
  const branch = branchNameForIssue(issue.identifier);
  log(`build: picked ${issue.identifier} (${issue.title}) → ${branch}`);

  if (dryRun) {
    log(`dry-run: would worktree + grok for ${issue.identifier}`);
    return;
  }

  let worktreePath;
  let existingBranch = false;
  try {
    const created = ensureWorktree(cfg, branch);
    worktreePath = created.worktreePath;
    existingBranch = created.existingBranch;
  } catch (err) {
    log(`build: worktree failed: ${err.message}`);
    await commentOnIssue(
      cfg,
      issue.id,
      `**Runner:** could not create worktree for \`${branch}\`.\n\n\`\`\`\n${err.message}\n\`\`\`\n\nAdded \`${LABEL_NEEDS_SIM}\`.`,
    );
    await setIssueLabelsAndState(cfg, issue, {
      remove: [LABEL_GROK_READY],
      add: [LABEL_NEEDS_SIM],
    });
    return;
  }

  const prompt = buildPrompt(issue, branch, worktreePath, { existingBranch });
  const result = await runGrokHeadless(cfg, { cwd: worktreePath, prompt });

  const pushed = remoteBranchExists(cfg, branch);
  if (result.code !== 0 || !pushed) {
    const why = [
      `**Runner:** build job failed for ${issue.identifier}.`,
      `- grok exit: ${result.code}`,
      `- remote branch \`${branch}\` present: ${pushed}`,
      result.stderr?.trim()
        ? `\n\`\`\`\n${result.stderr.trim().slice(-2000)}\n\`\`\``
        : "",
      `\nAdded \`${LABEL_NEEDS_SIM}\`.`,
    ].join("\n");
    await commentOnIssue(cfg, issue.id, why);
    await setIssueLabelsAndState(cfg, issue, {
      remove: [LABEL_GROK_READY],
      add: [LABEL_NEEDS_SIM],
    });
    log(`build: failed ${issue.identifier}`);
    return;
  }

  const summary = extractSummary(result.stdout) ||
    `Branch \`${branch}\` pushed. Claude: review the diff and acceptance criteria on the ticket.`;
  await commentOnIssue(
    cfg,
    issue.id,
    `**Runner (build):** ready for Claude.\n\n- Branch: \`${branch}\`\n- Worktree: \`${worktreePath}\`\n\n${summary}`,
  );
  await setIssueLabelsAndState(cfg, issue, {
    remove: [LABEL_GROK_READY],
    stateName: STATE_IN_REVIEW,
  });
  log(`build: ${issue.identifier} → In Review`);
}

function extractSummary(stdout) {
  if (!stdout) return "";
  const marker = /SUMMARY[\s\S]*$/i.exec(stdout);
  if (marker) return marker[0].trim().slice(0, 4000);
  const tail = stdout.trim().slice(-1500);
  return tail ? `\`\`\`\n${tail}\n\`\`\`` : "";
}

function isMergeInProgress(cfg, cwd) {
  try {
    git(cfg, ["rev-parse", "-q", "--verify", "MERGE_HEAD"], { cwd });
    return true;
  } catch {
    return false;
  }
}

function applyDeployRollback(cfg, deployPath, preMergeSha) {
  let headSha = "";
  try {
    headSha = git(cfg, ["rev-parse", "HEAD"], { cwd: deployPath });
  } catch {
    headSha = "";
  }
  const plan = deployFailureRollback({
    preMergeSha,
    headSha,
    mergeInProgress: isMergeInProgress(cfg, deployPath),
  });
  if (plan.action === "merge-abort") {
    try {
      git(cfg, ["merge", "--abort"], { cwd: deployPath });
    } catch {
      // ignore; hard-reset below recovers a stuck merge
    }
  }
  // Always restore the deploy worktree to the recorded pre-merge SHA when we have one.
  if (preMergeSha) {
    git(cfg, ["reset", "--hard", preMergeSha], { cwd: deployPath });
  }
  return plan;
}

async function runDeployJobs(cfg) {
  const approved = (await listIssuesByLabel(cfg, LABEL_CLAUDE_APPROVED)).filter(
    (i) => !hasLabel(i, LABEL_NEEDS_SIM),
  );
  if (!approved.length) {
    log("deploy: no claude-approved issues");
    return;
  }

  for (const issue of approved) {
    const branch = branchNameForIssue(issue.identifier);
    log(`deploy: ${issue.identifier} from ${branch}`);

    if (dryRun) {
      log(
        `dry-run: would rebase ${branch}, apply additive migrations if any, merge in ${DEPLOY_WORKTREE_DIR}, deploy`,
      );
      continue;
    }

    let deployPath;
    let preMergeSha = "";
    let appliedMigrations = [];
    try {
      if (!remoteBranchExists(cfg, branch)) {
        throw new Error(`remote branch ${branch} not found`);
      }
      deployPath = ensureDeployWorktree(cfg);
      preMergeSha = git(cfg, ["rev-parse", "HEAD"], { cwd: deployPath });
      log(`deploy: worktree ${deployPath} at ${preMergeSha.slice(0, 8)}`);

      const rebase = rebaseFeatureBranch(cfg, deployPath, branch);
      if (!rebase.clean) {
        const comments = await listIssueComments(cfg, issue.id);
        const plan = planRebaseClash({
          priorRounds: clashRoundsSoFar(comments),
          conflictFiles: rebase.conflictFiles,
        });
        await commentOnIssue(
          cfg,
          issue.id,
          formatRebaseClashComment({ branch, plan }),
        );
        await setIssueLabelsAndState(cfg, issue, {
          remove: plan.remove,
          add: plan.add,
        });
        log(
          `deploy: ${issue.identifier} rebase clash round ${plan.round} → ${plan.action}`,
        );
        continue;
      }

      const diff = git(
        cfg,
        [
          "diff",
          "--name-status",
          `${cfg.remote}/${cfg.masterBranch}...HEAD`,
          "--",
          "supabase/migrations",
        ],
        { cwd: deployPath },
      );
      const changes = parseMigrationNameStatus(diff);
      const loaded = [];
      const invalidNames = [];
      for (const rel of changes.added) {
        const id = migrationFileIdentity(rel);
        if (!id) {
          invalidNames.push(rel);
          continue;
        }
        loaded.push({
          ...id,
          path: rel,
          sql: fs.readFileSync(path.join(deployPath, rel), "utf8"),
        });
      }
      const guardFailures = [];
      for (const file of loaded) {
        const review = reviewMigration(file.sql);
        if (!review.ok) {
          guardFailures.push({
            file: file.filename,
            reason: review.reasons.join("; "),
          });
        }
      }
      const gate = planMigrationDeploy({
        addedFiles: loaded.map((file) => file.filename),
        blockedFiles: [...changes.blocked, ...invalidNames],
        guardFailures,
        dbUrl: cfg.supabaseDbUrl,
      });
      if (gate.action === "needs-sim") {
        restoreDeployBranch(cfg, deployPath);
        await commentOnIssue(
          cfg,
          issue.id,
          migrationNeedsSimComment(gate.comment),
        );
        await setIssueLabelsAndState(cfg, issue, {
          remove: [LABEL_CLAUDE_APPROVED],
          add: [LABEL_NEEDS_SIM],
        });
        log(`deploy: ${issue.identifier} migration stop`);
        continue;
      }

      forcePushRebasedBranch(cfg, deployPath, branch);

      let migrationNote = "";
      if (gate.action === "apply") {
        const result = await applyAdditiveMigrations({
          dbUrl: cfg.supabaseDbUrl,
          files: loaded,
          repoRoot: cfg.repoRoot,
        });
        appliedMigrations = result.applied;
        migrationNote = formatMigrationAppliedNote(result);
        log(
          `deploy: migrations applied=${result.applied.join(",") || "-"} skipped=${result.skipped.join(",") || "-"}`,
        );
      }

      const masterRef = `${cfg.remote}/${cfg.masterBranch}`;
      git(cfg, ["fetch", cfg.remote, branch], { cwd: deployPath });
      git(cfg, ["checkout", "-B", DEPLOY_BRANCH_LOCAL, masterRef], {
        cwd: deployPath,
      });
      git(
        cfg,
        [
          "merge",
          "--no-ff",
          `${cfg.remote}/${branch}`,
          "-m",
          `Merge ${branch} (${issue.identifier})`,
        ],
        { cwd: deployPath },
      );

      if (!fs.existsSync(path.join(deployPath, "node_modules"))) {
        runNpm(deployPath, ["ci"]);
      }
      runNpm(deployPath, ["run", "build"]);
      runNpm(deployPath, ["run", "test:unit"]);
      runNpm(deployPath, ["run", "deploy", "--", "--yes"]);

      const version = readSiteVersion(deployPath);
      await commentOnIssue(
        cfg,
        issue.id,
        `**Runner (deploy):** shipped **v${version}** from \`${branch}\`.${migrationNote}\n\nLeft In Review for Claude's live check before Done.`,
      );
      await setIssueLabelsAndState(cfg, issue, {
        remove: [LABEL_CLAUDE_APPROVED],
        stateName: STATE_IN_REVIEW,
      });
      log(`deploy: ${issue.identifier} → v${version}`);
      try {
        fastForwardMainCheckout(cfg);
      } catch (ffErr) {
        log(`main checkout fast-forward failed: ${ffErr.message}`);
      }
    } catch (err) {
      log(`deploy failed ${issue.identifier}: ${err.message}`);
      if (deployPath && preMergeSha) {
        try {
          if (!isMergeInProgress(cfg, deployPath)) {
            try {
              git(cfg, ["rebase", "--abort"], { cwd: deployPath });
            } catch {
              // not rebasing
            }
            git(cfg, ["checkout", "-B", DEPLOY_BRANCH_LOCAL], {
              cwd: deployPath,
            });
          }
          const plan = applyDeployRollback(cfg, deployPath, preMergeSha);
          log(`deploy: rollback ${plan.action}${plan.resetTo ? ` → ${plan.resetTo.slice(0, 8)}` : ""}`);
        } catch (rollbackErr) {
          log(`deploy: rollback failed: ${rollbackErr.message}`);
        }
      }
      const appliedNote = appliedMigrations.length
        ? `\n\nThese migrations were already applied and were not rolled back: ${appliedMigrations.map((file) => `\`${file}\``).join(", ")}.`
        : "";
      await commentOnIssue(
        cfg,
        issue.id,
        `**Runner (deploy):** failed for \`${branch}\`.\n\n\`\`\`\n${scrubSecret(err.message, cfg.supabaseDbUrl)}\n\`\`\`\n\nAdded \`${LABEL_NEEDS_SIM}\`. Deploy worktree reset to pre-merge SHA \`${preMergeSha.slice(0, 8) || "unknown"}\` (Sim's checkout untouched).${appliedNote}`,
      );
      await setIssueLabelsAndState(cfg, issue, {
        remove: [LABEL_CLAUDE_APPROVED],
        add: [LABEL_NEEDS_SIM],
      });
    }
  }
}

// --- install --------------------------------------------------------------

function installLaunchAgent(cfg) {
  if (!fs.existsSync(PLIST_SRC)) {
    die(`missing plist template: ${PLIST_SRC}`);
  }
  let plist = fs.readFileSync(PLIST_SRC, "utf8");
  const nodeBin = process.execPath;
  const runner = path.join(cfg.repoRoot, "scripts", "agent-runner.mjs");
  plist = plist
    .replaceAll("__NODE__", nodeBin)
    .replaceAll("__RUNNER__", runner)
    .replaceAll("__REPO__", cfg.repoRoot)
    .replaceAll("__HOME__", HOME)
    .replaceAll("__LOG__", LOG_PATH);

  fs.mkdirSync(path.dirname(PLIST_DEST), { recursive: true });
  fs.writeFileSync(PLIST_DEST, plist, "utf8");
  try {
    spawnSync("launchctl", ["unload", PLIST_DEST], { stdio: "ignore" });
  } catch {
    // ignore
  }
  const load = spawnSync("launchctl", ["load", PLIST_DEST], {
    encoding: "utf8",
  });
  if (load.status !== 0) {
    die(`launchctl load failed: ${load.stderr || load.stdout}`);
  }
  log(`installed ${PLIST_DEST}`);
  log(`create ${ENV_PATH} with LINEAR_API_KEY=… and SUPABASE_DB_URL=… (direct Postgres, port 5432)`);
  log(`kill switch: touch ${PAUSE_PATH}`);
}

function uninstallLaunchAgent() {
  if (fs.existsSync(PLIST_DEST)) {
    spawnSync("launchctl", ["unload", PLIST_DEST], { stdio: "ignore" });
    fs.unlinkSync(PLIST_DEST);
    log(`uninstalled ${PLIST_DEST}`);
  } else {
    log("nothing to uninstall");
  }
}

// --- main -----------------------------------------------------------------

async function main() {
  const cfg = resolveConfig();

  if (doUninstall) {
    uninstallLaunchAgent();
    return;
  }
  if (doInstall) {
    installLaunchAgent(cfg);
    return;
  }

  if (isPaused()) {
    log("paused (~/.lic-runner-paused) - exit");
    return;
  }

  if (!acquireLock()) {
    log("lock held - exit");
    return;
  }

  try {
    if (!cfg.linearApiKey) {
      die(`missing LINEAR_API_KEY (set in ${ENV_PATH})`);
    }
    if (!fs.existsSync(cfg.repoRoot)) {
      die(`LIC_REPO not found: ${cfg.repoRoot}`);
    }

    log(
      `start dryRun=${dryRun} repo=${cfg.repoRoot} grok=${cfg.grokBin}`,
    );
    await runBuildJob(cfg);
    await runDeployJobs(cfg);
    log("done");
  } catch (err) {
    log(`error: ${err.stack || err.message}`);
    process.exitCode = 1;
  } finally {
    releaseLock();
  }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  main();
}

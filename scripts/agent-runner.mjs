#!/usr/bin/env node
/**
 * LIC unattended Mac runner (LIC-237).
 *
 * Polls Linear every launchd tick:
 *  1. Build: highest-priority `grok-ready` (not `needs-sim`) → worktree +
 *     headless `grok -p`, push `v4/<id>`, comment, strip label, In Review.
 *  2. Deploy: each `claude-approved` → merge to master, build/tests,
 *     `npm run deploy -- --yes`, comment version, strip label.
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
  git(cfg, ["fetch", cfg.remote, cfg.masterBranch, "--quiet"]);

  removeWorktreeIfPresent(cfg, worktreePath);

  // Drop local branch if it exists but is stale; recreate from remote master.
  try {
    git(cfg, ["branch", "-D", branch]);
  } catch {
    // may not exist
  }

  git(cfg, [
    "worktree",
    "add",
    "-B",
    branch,
    worktreePath,
    `${cfg.remote}/${cfg.masterBranch}`,
  ]);
  prepareBuildOnlyEnv(cfg.repoRoot, worktreePath);
  return worktreePath;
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

export function buildPrompt(issue, branch, worktreePath) {
  return [
    `Work Linear issue ${issue.identifier} (team LIC).`,
    `Read the run rules at the top of LIC-215 first.`,
    `You are already in a clean git worktree at ${worktreePath} on branch ${branch} (from latest master).`,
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
  try {
    worktreePath = ensureWorktree(cfg, branch);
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

  const prompt = buildPrompt(issue, branch, worktreePath);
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
      log(`dry-run: would merge ${branch} in ${DEPLOY_WORKTREE_DIR} and npm run deploy`);
      continue;
    }

    let deployPath;
    let preMergeSha = "";
    try {
      if (!remoteBranchExists(cfg, branch)) {
        throw new Error(`remote branch ${branch} not found`);
      }
      deployPath = ensureDeployWorktree(cfg);
      preMergeSha = git(cfg, ["rev-parse", "HEAD"], { cwd: deployPath });
      log(`deploy: worktree ${deployPath} at ${preMergeSha.slice(0, 8)}`);

      git(cfg, [
        "merge",
        "--no-ff",
        `${cfg.remote}/${branch}`,
        "-m",
        `Merge ${branch} (${issue.identifier})`,
      ], { cwd: deployPath });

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
        `**Runner (deploy):** shipped **v${version}** from \`${branch}\`.\n\nLeft In Review for Claude's live check before Done.`,
      );
      await setIssueLabelsAndState(cfg, issue, {
        remove: [LABEL_CLAUDE_APPROVED],
        stateName: STATE_IN_REVIEW,
      });
      log(`deploy: ${issue.identifier} → v${version}`);
    } catch (err) {
      log(`deploy failed ${issue.identifier}: ${err.message}`);
      if (deployPath && preMergeSha) {
        try {
          const plan = applyDeployRollback(cfg, deployPath, preMergeSha);
          log(`deploy: rollback ${plan.action}${plan.resetTo ? ` → ${plan.resetTo.slice(0, 8)}` : ""}`);
        } catch (rollbackErr) {
          log(`deploy: rollback failed: ${rollbackErr.message}`);
        }
      }
      await commentOnIssue(
        cfg,
        issue.id,
        `**Runner (deploy):** failed for \`${branch}\`.\n\n\`\`\`\n${err.message}\n\`\`\`\n\nAdded \`${LABEL_NEEDS_SIM}\`. Deploy worktree reset to pre-merge SHA \`${preMergeSha.slice(0, 8) || "unknown"}\` (Sim's checkout untouched).`,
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
  log(`create ${ENV_PATH} with LINEAR_API_KEY=… (and optional LIC_REPO, GROK_BIN)`);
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

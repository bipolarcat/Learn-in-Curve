/**
 * Additive-only SQL guard for the Mac runner (LIC-252).
 * Pure text check: it does not connect to a database.
 *
 * Allowed: create table, create index, add column (nullable or with a default),
 * enable row level security, create policy, drop policy if exists, grant,
 * revoke, comment on, create function, and create or replace function only
 * when that function name is not already known.
 *
 * Rejected: drop table, drop column, alter column type, rename, update,
 * delete, truncate, insert, add constraint on an existing table, and
 * anything else.
 */

const ALLOWED_COMMENT_TARGETS =
  /^(table|column|view|function|policy|schema|index)\b/;

function existingFunctionSet(list) {
  const set = new Set();
  for (const raw of list || []) {
    const text = String(raw).toLowerCase().trim();
    if (!text) continue;
    set.add(text.includes(".") ? text : `public.${text}`);
  }
  return set;
}

/**
 * Remove -- and block comments. Strings and dollar quotes stay intact.
 */
export function stripComments(sql) {
  let out = "";
  let i = 0;
  let dollar = null;
  let inSingle = false;
  while (i < sql.length) {
    const c = sql[i];
    const next = sql[i + 1];
    if (dollar) {
      if (sql.startsWith(dollar, i)) {
        out += dollar;
        i += dollar.length;
        dollar = null;
        continue;
      }
      out += c;
      i++;
      continue;
    }
    if (inSingle) {
      out += c;
      if (c === "'" && next === "'") {
        out += next;
        i += 2;
        continue;
      }
      if (c === "'") inSingle = false;
      i++;
      continue;
    }
    if (c === "-" && next === "-") {
      const nl = sql.indexOf("\n", i);
      i = nl === -1 ? sql.length : nl + 1;
      out += "\n";
      continue;
    }
    if (c === "/" && next === "*") {
      const end = sql.indexOf("*/", i + 2);
      i = end === -1 ? sql.length : end + 2;
      out += " ";
      continue;
    }
    if (c === "'") {
      inSingle = true;
      out += c;
      i++;
      continue;
    }
    if (c === "$") {
      const m = /^\$[A-Za-z0-9_]*\$/.exec(sql.slice(i));
      if (m) {
        dollar = m[0];
        out += dollar;
        i += dollar.length;
        continue;
      }
    }
    out += c;
    i++;
  }
  return out;
}

function normalize(sql) {
  return stripComments(sql).replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * Split a migration file on semicolons that are not inside strings,
 * dollar quotes, or comments.
 */
export function splitSqlStatements(sql) {
  const statements = [];
  let current = "";
  let i = 0;
  let dollar = null;
  let inSingle = false;
  let inLineComment = false;
  let inBlockComment = false;

  while (i < sql.length) {
    const c = sql[i];
    const next = sql[i + 1];

    if (inLineComment) {
      current += c;
      if (c === "\n") inLineComment = false;
      i++;
      continue;
    }
    if (inBlockComment) {
      current += c;
      if (c === "*" && next === "/") {
        current += next;
        i += 2;
        inBlockComment = false;
        continue;
      }
      i++;
      continue;
    }
    if (dollar) {
      if (sql.startsWith(dollar, i)) {
        current += dollar;
        i += dollar.length;
        dollar = null;
        continue;
      }
      current += c;
      i++;
      continue;
    }
    if (inSingle) {
      current += c;
      if (c === "'" && next === "'") {
        current += next;
        i += 2;
        continue;
      }
      if (c === "'") inSingle = false;
      i++;
      continue;
    }
    if (c === "-" && next === "-") {
      inLineComment = true;
      current += c;
      i++;
      continue;
    }
    if (c === "/" && next === "*") {
      inBlockComment = true;
      current += c;
      i++;
      continue;
    }
    if (c === "'") {
      inSingle = true;
      current += c;
      i++;
      continue;
    }
    if (c === "$") {
      const m = /^\$[A-Za-z0-9_]*\$/.exec(sql.slice(i));
      if (m) {
        dollar = m[0];
        current += dollar;
        i += dollar.length;
        continue;
      }
    }
    if (c === ";") {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = "";
      i++;
      continue;
    }
    current += c;
    i++;
  }
  const trimmed = current.trim();
  if (trimmed) statements.push(trimmed);
  return statements;
}

export function functionIdentity(sql) {
  const s = normalize(sql);
  const m =
    /^create (or replace )?function\s+(?:([a-z_][a-z0-9_]*)\.)?([a-z_][a-z0-9_]*)\s*\(/.exec(
      s,
    );
  if (!m) return null;
  return {
    orReplace: Boolean(m[1]),
    schema: m[2] || "public",
    name: m[3],
  };
}

export function replaceFunctionNames(sql) {
  const out = [];
  for (const raw of splitSqlStatements(sql)) {
    const cleaned = stripComments(raw).trim();
    if (!cleaned) continue;
    const id = functionIdentity(cleaned);
    if (id?.orReplace) out.push(id);
  }
  return out;
}

function ok() {
  return { ok: true, reason: "" };
}

function bad(reason) {
  return { ok: false, reason };
}

function rejectReason(s) {
  if (s.startsWith("drop table")) return "drop table is not allowed";
  if (/\bdrop column\b/.test(s)) return "drop column is not allowed";
  if (/\brename\b/.test(s)) return "rename is not allowed";
  if (/\balter column\b/.test(s) || /\bset data type\b/.test(s)) {
    return "alter column type is not allowed";
  }
  if (/\badd constraint\b/.test(s)) {
    return "add constraint on an existing table is not allowed";
  }
  if (s.startsWith("update ")) return "update is not allowed";
  if (s.startsWith("delete ")) return "delete is not allowed";
  if (s.startsWith("truncate")) return "truncate is not allowed";
  if (s.startsWith("insert ")) {
    return "insert into an existing table is not allowed";
  }
  if (s.startsWith("drop policy")) {
    return "drop policy is only allowed with if exists";
  }
  return "not an allowed additive statement";
}

function classifyCreateTable(s) {
  if (/^create table\s+(if not exists\s+)?\S+\s*\(/.test(s)) return ok();
  return bad("not an allowed additive statement");
}

function classifyCreateIndex(s) {
  if (/\bconcurrently\b/.test(s)) {
    return bad(
      "create index concurrently cannot run inside a transaction",
    );
  }
  if (
    /^create (unique )?index\s+(if not exists\s+)?\S+\s+on\s+\S+/.test(s)
  ) {
    return ok();
  }
  return bad("not an allowed additive statement");
}

function classifyAlterTable(s) {
  if (/\bdrop column\b|\brename\b|\badd constraint\b|\balter column\b|\bset data type\b/.test(s)) {
    return bad(rejectReason(s));
  }
  if (/^alter table\s+\S+\s+enable row level security$/.test(s)) return ok();
  const added = s.match(/\badd column\b/g) || [];
  if (added.length > 1) {
    return bad("not an allowed additive statement");
  }
  const m =
    /^alter table\s+\S+\s+add column\s+(if not exists\s+)?(\S+)\s+(.+)$/.exec(
      s,
    );
  if (!m) return bad(rejectReason(s));
  const column = m[2];
  const rest = m[3];
  const notNull = /\bnot null\b/.test(rest);
  const hasDefault = /\bdefault\b/.test(rest);
  if (notNull && !hasDefault) {
    return bad(
      `add column ${column} is not null without a default`,
    );
  }
  return ok();
}

function classifyDropPolicy(s) {
  if (/^drop policy if exists\s+\S+\s+on\s+\S+/.test(s)) return ok();
  return bad("drop policy is only allowed with if exists");
}

function classifyComment(s) {
  const rest = s.replace(/^comment on\s+/, "");
  if (ALLOWED_COMMENT_TARGETS.test(rest)) return ok();
  return bad("not an allowed additive statement");
}

function classifyFunction(s, existingFunctions) {
  const id = functionIdentity(s);
  if (!id) return bad("not an allowed additive statement");
  const key = `${id.schema}.${id.name}`;
  if (existingFunctionSet(existingFunctions).has(key)) {
    return bad(
      `function ${key} already exists; create or replace is only allowed for a new function name`,
    );
  }
  return ok();
}

export function classifyStatement(sql, options = {}) {
  const s = normalize(sql);
  if (!s) return ok();
  if (s.startsWith("create table ")) return classifyCreateTable(s);
  if (s.startsWith("create index ") || s.startsWith("create unique index ")) {
    return classifyCreateIndex(s);
  }
  if (s.startsWith("alter table ")) return classifyAlterTable(s);
  if (s.startsWith("create policy ")) return ok();
  if (s.startsWith("drop policy ")) return classifyDropPolicy(s);
  if (s.startsWith("grant ")) return ok();
  if (s.startsWith("revoke ")) return ok();
  if (s.startsWith("comment on ")) return classifyComment(s);
  if (
    s.startsWith("create function ") ||
    s.startsWith("create or replace function ")
  ) {
    return classifyFunction(s, options.existingFunctions);
  }
  return bad(rejectReason(s));
}

export function reviewMigration(sql, options = {}) {
  const statements = [];
  const reasons = [];
  for (const raw of splitSqlStatements(sql)) {
    const cleaned = stripComments(raw).trim();
    if (!cleaned) continue;
    statements.push(cleaned);
    const verdict = classifyStatement(cleaned, options);
    if (!verdict.ok) reasons.push(verdict.reason);
  }
  return { ok: reasons.length === 0, reasons, statements };
}

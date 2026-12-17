import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { reviewMigration } from "../scripts/migration-guard.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..");

function loadMigration(name) {
  const repoFile = path.join(repoRoot, "supabase", "migrations", name);
  const fixture = path.join(here, "fixtures", "migration-guard", name);
  const file = fs.existsSync(repoFile) ? repoFile : fixture;
  return fs.readFileSync(file, "utf8");
}

function review(sql, options) {
  const result = reviewMigration(sql, options);
  return result;
}

test("allows create table, including if not exists and on delete", () => {
  assert.equal(
    review("create table public.example (id uuid primary key);").ok,
    true,
  );
  assert.equal(
    review(
      "create table if not exists public.example (id uuid references auth.users (id) on delete cascade);",
    ).ok,
    true,
  );
});

test("allows create index", () => {
  assert.equal(
    review(
      "create index if not exists example_idx on public.example (id);",
    ).ok,
    true,
  );
  assert.equal(
    review(
      "create index if not exists example_idx on public.example (id) where id is not null;",
    ).ok,
    true,
  );
});

test("allows add column when nullable or with a default", () => {
  assert.equal(
    review(
      "alter table public.tutor_messages add column session_id uuid;",
    ).ok,
    true,
  );
  assert.equal(
    review(
      "alter table public.tutor_messages add column if not exists session_id uuid references public.sly_sessions (id) on delete set null;",
    ).ok,
    true,
  );
  assert.equal(
    review(
      "alter table public.profiles add column nickname text not null default '';",
    ).ok,
    true,
  );
});

test("rejects add column not null without a default", () => {
  const result = review(
    "alter table public.profiles add column nickname text not null;",
  );
  assert.equal(result.ok, false);
  assert.match(result.reasons.join(" "), /not null without a default/);
});

test("allows enable row level security, policy, grant, revoke, comment", () => {
  const sql = `
    alter table public.example enable row level security;
    drop policy if exists example_select on public.example;
    create policy example_select on public.example for select using (auth.uid() = id);
    grant select, insert, update on public.example to authenticated;
    revoke all on public.example from anon, authenticated;
    comment on table public.example is 'hello';
  `;
  assert.equal(review(sql).ok, true);
});

test("allows create or replace function only for a new name", () => {
  const sql = `
    create or replace function public.brand_new_fn()
    returns void language plpgsql as $$
    begin
      delete from public.nowhere;
    end;
    $$;
  `;
  assert.equal(review(sql).ok, true);
  const existing = review(sql, {
    existingFunctions: ["public.brand_new_fn"],
  });
  assert.equal(existing.ok, false);
  assert.match(existing.reasons.join(" "), /already exists/);
});

test("rejects destructive and data-changing statements", () => {
  const cases = [
    ["drop table public.profiles;", /drop table/],
    ["alter table public.profiles drop column theme;", /drop column/],
    [
      "alter table public.profiles alter column theme type text;",
      /alter column type/,
    ],
    ["alter table public.profiles rename to people;", /rename/],
    ["alter table public.profiles rename column theme to theme_name;", /rename/],
    ["update public.profiles set theme = 'light';", /update/],
    ["delete from public.profiles;", /delete/],
    ["truncate public.profiles;", /truncate/],
    [
      "insert into public.profiles (user_id) values ('00000000-0000-0000-0000-000000000000');",
      /insert/,
    ],
    [
      "alter table public.profiles add constraint profiles_theme_check check (theme in ('light'));",
      /add constraint/,
    ],
    ["drop policy example_select on public.example;", /if exists/],
    ["select 1;", /not an allowed/],
    ["drop index public.example_idx;", /not an allowed/],
  ];
  for (const [sql, pattern] of cases) {
    const result = review(sql);
    assert.equal(result.ok, false, sql);
    assert.match(result.reasons.join(" "), pattern, sql);
  }
});

test("a comment semicolon does not split the next statement", () => {
  const result = review(`
    -- note; still a comment
    create table if not exists public.example (id int);
  `);
  assert.equal(result.ok, true);
  assert.equal(result.statements.length, 1);
});

test("20261216220000_v4_study_settings.sql passes", () => {
  const result = review(loadMigration("20261216220000_v4_study_settings.sql"));
  assert.equal(result.ok, true, result.reasons.join("\n"));
  assert.equal(result.statements.length, 12);
});

test("20261216221000_sly_foundation.sql passes", () => {
  const result = review(loadMigration("20261216221000_sly_foundation.sql"));
  assert.equal(result.ok, true, result.reasons.join("\n"));
  assert.equal(result.statements.length, 26);
});

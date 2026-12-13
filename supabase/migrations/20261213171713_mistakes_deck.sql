-- Mistakes deck schedule (LIC-213).
-- Additive only: new table, RLS, indexes. No backfill, no changes to existing tables.
--
-- Retries are due at 1, 3 and 7 days; cleared after two correct in a row
-- (application logic in Phase 2). Covers PMQ and PFQ; question ids live in
-- different source tables (PMQ uuid, PFQ text), so question_id is text and
-- the unique key is (user_id, course, question_id).

create table if not exists public.mistakes_deck (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course text not null check (course in ('pmq', 'pfq')),
  question_id text not null,
  first_missed_at timestamptz not null default now(),
  last_missed_at timestamptz not null default now(),
  next_due_at timestamptz not null,
  correct_streak integer not null default 0 check (correct_streak >= 0),
  cleared_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, course, question_id)
);

comment on table public.mistakes_deck is
  'Per-question Mistakes deck schedule (PMQ and PFQ). Phase 2 writes rows from quiz/mock misses.';

create index if not exists mistakes_deck_user_due_idx
  on public.mistakes_deck (user_id, next_due_at)
  where cleared_at is null;

create index if not exists mistakes_deck_user_course_idx
  on public.mistakes_deck (user_id, course);

alter table public.mistakes_deck enable row level security;

revoke all on public.mistakes_deck from anon, authenticated;

grant select, insert, update on public.mistakes_deck to authenticated;

drop policy if exists mistakes_deck_select_own on public.mistakes_deck;
create policy mistakes_deck_select_own
  on public.mistakes_deck
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists mistakes_deck_insert_own on public.mistakes_deck;
create policy mistakes_deck_insert_own
  on public.mistakes_deck
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists mistakes_deck_update_own on public.mistakes_deck;
create policy mistakes_deck_update_own
  on public.mistakes_deck
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- No delete policy for learners (LIC-213).

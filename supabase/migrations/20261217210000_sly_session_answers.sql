-- LIC-246: Fix my weakest LO. Additive only.
-- New table sly_session_answers, plus optional sly_sessions.plan.
-- No inserts, no updates, no backfill of existing learner rows.

create table if not exists public.sly_session_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sly_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  lo_number integer not null check (lo_number between 1 and 24),
  question_id text not null,
  step text not null check (step in ('warmup', 'retry', 'fresh')),
  correct boolean not null,
  created_at timestamptz not null default now(),
  unique (session_id, question_id, step)
);

comment on table public.sly_session_answers is
  'Graded bank questions inside a Sly session (LIC-246). The mastery job reads these. Misses are also written to mistakes_deck by the app.';

create index if not exists sly_session_answers_session_idx
  on public.sly_session_answers (session_id, created_at);

create index if not exists sly_session_answers_user_idx
  on public.sly_session_answers (user_id);

alter table public.sly_sessions
  add column if not exists plan jsonb;

comment on column public.sly_sessions.plan is
  'Question ids and step flags for a Fix my weakest LO session (LIC-246). Null on chat sessions.';

alter table public.sly_session_answers enable row level security;

revoke all on public.sly_session_answers from anon, authenticated;

grant select, insert on public.sly_session_answers to authenticated;

drop policy if exists sly_session_answers_select_own on public.sly_session_answers;
create policy sly_session_answers_select_own
  on public.sly_session_answers
  for select
  using (auth.uid() = user_id);

drop policy if exists sly_session_answers_insert_own on public.sly_session_answers;
create policy sly_session_answers_insert_own
  on public.sly_session_answers
  for insert
  with check (auth.uid() = user_id);

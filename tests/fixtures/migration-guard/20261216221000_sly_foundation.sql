-- LIC-245: Sly foundation. Additive only.
-- New tables learner_lo_mastery and sly_sessions, plus optional
-- tutor_messages.session_id. No inserts, no updates, no backfill.
-- History backfill is application code (writes only learner_lo_mastery)
-- and runs later, at request time, never from this file.

create table if not exists public.learner_lo_mastery (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  lo_number integer not null check (lo_number between 1 and 24),
  item_count integer not null check (item_count >= 0),
  correct_count integer not null check (correct_count >= 0),
  quiz_count integer not null default 0 check (quiz_count >= 0),
  mock_count integer not null default 0 check (mock_count >= 0),
  recall_count integer not null default 0 check (recall_count >= 0),
  score integer not null check (score between 0 and 100),
  band text not null check (band in ('not_started', 'weak', 'shaky', 'strong')),
  computed_at timestamptz not null default now(),
  constraint learner_lo_mastery_counts_agree check (
    correct_count <= item_count
    and quiz_count + mock_count + recall_count = item_count
  ),
  unique (user_id, course_id, lo_number)
);

comment on table public.learner_lo_mastery is
  'Per-learner LO mastery for Sly (LIC-245). Written only by the mastery job. Bands: not_started under 3 items, weak below 50, shaky 50 to 74, strong 75 and over.';

create index if not exists learner_lo_mastery_user_course_idx
  on public.learner_lo_mastery (user_id, course_id);

create table if not exists public.sly_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  lo_number integer check (lo_number is null or lo_number between 1 and 24),
  kind text not null default 'chat',
  status text not null default 'open' check (status in ('open', 'completed', 'left_early')),
  score_before integer check (score_before is null or score_before between 0 and 100),
  score_after integer check (score_after is null or score_after between 0 and 100),
  band_before text check (
    band_before is null
    or band_before in ('not_started', 'weak', 'shaky', 'strong')
  ),
  band_after text check (
    band_after is null
    or band_after in ('not_started', 'weak', 'shaky', 'strong')
  ),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

comment on table public.sly_sessions is
  'Sly coaching sessions (LIC-245). Session flows write rows later. score_before and score_after are mastery percents.';

create index if not exists sly_sessions_user_started_idx
  on public.sly_sessions (user_id, started_at desc);

alter table public.tutor_messages
  add column if not exists session_id uuid references public.sly_sessions (id) on delete set null;

create index if not exists tutor_messages_session_id_idx
  on public.tutor_messages (session_id)
  where session_id is not null;

alter table public.learner_lo_mastery enable row level security;
alter table public.sly_sessions enable row level security;

revoke all on public.learner_lo_mastery from anon, authenticated;
revoke all on public.sly_sessions from anon, authenticated;

grant select, insert, update on public.learner_lo_mastery to authenticated;
grant select, insert, update on public.sly_sessions to authenticated;

-- Same shape as tutor_messages: own rows, select / insert / update, no delete.

drop policy if exists learner_lo_mastery_select_own on public.learner_lo_mastery;
create policy learner_lo_mastery_select_own
  on public.learner_lo_mastery
  for select
  using (auth.uid() = user_id);

drop policy if exists learner_lo_mastery_insert_own on public.learner_lo_mastery;
create policy learner_lo_mastery_insert_own
  on public.learner_lo_mastery
  for insert
  with check (auth.uid() = user_id);

drop policy if exists learner_lo_mastery_update_own on public.learner_lo_mastery;
create policy learner_lo_mastery_update_own
  on public.learner_lo_mastery
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists sly_sessions_select_own on public.sly_sessions;
create policy sly_sessions_select_own
  on public.sly_sessions
  for select
  using (auth.uid() = user_id);

drop policy if exists sly_sessions_insert_own on public.sly_sessions;
create policy sly_sessions_insert_own
  on public.sly_sessions
  for insert
  with check (auth.uid() = user_id);

drop policy if exists sly_sessions_update_own on public.sly_sessions;
create policy sly_sessions_update_own
  on public.sly_sessions
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

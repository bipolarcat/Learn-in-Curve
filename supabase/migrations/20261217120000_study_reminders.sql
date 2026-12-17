-- Study reminders and exam countdown emails (LIC-240).
-- Additive only: new tables. No backfill, no edits to existing learner rows.
-- A missing prefs row means reminders on at 19:00 UK.
-- Which days get the daily note comes from learner_study_settings.study_day_mask
-- (LIC-239). This migration does not create that table. No row there, or the
-- table missing, means every day. Countdown emails are not limited to study days.
-- The sender does not email real learners until Sim approves a live send.

create table if not exists public.study_reminder_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  enabled boolean not null default true,
  send_minute smallint not null default 1140
    check (send_minute >= 0 and send_minute <= 1439),
  unsubscribe_token text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.study_reminder_prefs is
  'Per-learner study reminder switch, UK send time, and one-click off token (LIC-240).';

comment on column public.study_reminder_prefs.send_minute is
  'Minutes after midnight in Europe/London. 1140 is 7:00 pm.';

create table if not exists public.study_reminder_sends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (
    kind in ('daily', 'countdown_14', 'countdown_7', 'countdown_1')
  ),
  send_key text not null,
  sent_at timestamptz not null default now(),
  unique (user_id, kind, send_key)
);

comment on table public.study_reminder_sends is
  'One row per reminder already sent, so the job does not send the same note twice.';

create index if not exists study_reminder_sends_user_idx
  on public.study_reminder_sends (user_id);

alter table public.study_reminder_prefs enable row level security;
alter table public.study_reminder_sends enable row level security;

revoke all on public.study_reminder_prefs from anon, authenticated;
revoke all on public.study_reminder_sends from anon, authenticated;

grant select, insert, update on public.study_reminder_prefs to authenticated;

drop policy if exists study_reminder_prefs_select_own on public.study_reminder_prefs;
create policy study_reminder_prefs_select_own
  on public.study_reminder_prefs
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists study_reminder_prefs_insert_own on public.study_reminder_prefs;
create policy study_reminder_prefs_insert_own
  on public.study_reminder_prefs
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists study_reminder_prefs_update_own on public.study_reminder_prefs;
create policy study_reminder_prefs_update_own
  on public.study_reminder_prefs
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- No learner policy on study_reminder_sends. The job uses the service role.

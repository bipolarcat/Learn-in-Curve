-- Daily goal and study days (LIC-239).
-- Additive only: new table and RLS. No backfill, no changes to existing tables.
--
-- A learner with no row keeps the app defaults: 20 minutes, all seven days.
-- study_day_mask uses Date.getDay() bits: bit 0 = Sunday ... bit 6 = Saturday.
-- 127 is every day. 0 is no study days (every day is a rest day).

create table if not exists public.learner_study_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  daily_goal_minutes smallint not null check (daily_goal_minutes in (10, 20, 40)),
  study_day_mask smallint not null check (study_day_mask between 0 and 127),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.learner_study_settings is
  'v4 You settings for daily goal minutes and study days. No row means 20 minutes and all seven days.';

comment on column public.learner_study_settings.study_day_mask is
  'Bit 0 Sunday through bit 6 Saturday (Date.getDay). 127 is all seven days.';

alter table public.learner_study_settings enable row level security;

revoke all on public.learner_study_settings from anon, authenticated;

grant select, insert, update on public.learner_study_settings to authenticated;

drop policy if exists learner_study_settings_select_own on public.learner_study_settings;
create policy learner_study_settings_select_own
  on public.learner_study_settings
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists learner_study_settings_insert_own on public.learner_study_settings;
create policy learner_study_settings_insert_own
  on public.learner_study_settings
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists learner_study_settings_update_own on public.learner_study_settings;
create policy learner_study_settings_update_own
  on public.learner_study_settings
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

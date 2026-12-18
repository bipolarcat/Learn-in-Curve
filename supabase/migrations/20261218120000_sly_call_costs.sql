-- LIC-250: Sly model call costs. Additive only.
-- New tables. No inserts, no updates, no backfill.
-- Learners cannot read or write these rows. The service role records them.

create table if not exists public.sly_call_costs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid references public.sly_sessions (id) on delete set null,
  model text not null,
  input_tokens integer not null check (input_tokens >= 0),
  output_tokens integer not null check (output_tokens >= 0),
  cost_gbp numeric(12, 6) not null check (cost_gbp >= 0),
  created_at timestamptz not null default now()
);

comment on table public.sly_call_costs is
  'Estimated GBP cost of one Sly model call (LIC-250). Our cost only. Never shown to learners. No learner access.';

create index if not exists sly_call_costs_user_created_idx
  on public.sly_call_costs (user_id, created_at);

alter table public.sly_call_costs enable row level security;

revoke all on public.sly_call_costs from anon, authenticated;

create table if not exists public.sly_spend_alert_days (
  alert_on date primary key,
  sent_at timestamptz not null default now(),
  learner_count integer not null check (learner_count > 0)
);

comment on table public.sly_spend_alert_days is
  'One row per London day we emailed the Sly spend alert (LIC-250). Stops a second run the same day. No learner access.';

alter table public.sly_spend_alert_days enable row level security;

revoke all on public.sly_spend_alert_days from anon, authenticated;

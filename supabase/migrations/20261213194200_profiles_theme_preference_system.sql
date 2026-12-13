-- LIC-220: Match device stores theme_preference = 'system'.
-- Sim approved 13 Dec 2026. Drop and re-add the CHECK only.

alter table public.profiles
  drop constraint if exists profiles_theme_preference_check;

alter table public.profiles
  add constraint profiles_theme_preference_check
  check (theme_preference in ('light', 'dark', 'system'));

comment on column public.profiles.theme_preference is
  'User appearance: light | dark | system (Match device). Dark and Match device apply only on signed-in dashboard and lesson pages; public pages stay light.';

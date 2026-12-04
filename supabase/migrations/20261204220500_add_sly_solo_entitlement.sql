-- Add Sly Solo entitlement value.
--
-- Sly Solo unlocks tutor access only (no course bundle unlock). Keep `pro` /
-- `ai_pro` semantics unchanged; this only widens the allowed enum-like check.

alter table public.feature_entitlements
  drop constraint if exists feature_entitlements_feature_check;

alter table public.feature_entitlements
  add constraint feature_entitlements_feature_check
  check (feature in ('pro', 'ai_pro', 'sly_solo'));

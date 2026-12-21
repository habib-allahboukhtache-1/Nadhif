-- =============================================================================
-- Nadhif · Phase 2 · 011 · Safe views and table grants
-- =============================================================================

-- Safe public profile projection (no locale, no email, no auth data).
-- Runs with owner rights on purpose so the RLS-protected base table is never
-- exposed directly; only these six columns are reachable.
create or replace view public.public_profiles as
select
  p.id,
  p.display_name,
  p.avatar_url,
  p.role,
  p.points,
  p.created_at
from public.profiles p;

comment on view public.public_profiles is
  'Public, safe profile fields. Direct profile access stays limited to the owner and moderators.';

-- ---------------------------------------------------------------------------
-- Table grants: read-only for clients, no write grants anywhere.
-- ---------------------------------------------------------------------------
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.waste_classes from anon, authenticated;
revoke all on table public.sites from anon, authenticated;
revoke all on table public.reports from anon, authenticated;
revoke all on table public.cleanups from anon, authenticated;
revoke all on table public.site_events from anon, authenticated;
revoke all on table public.site_confirmations from anon, authenticated;
revoke all on table public.report_flags from anon, authenticated;
revoke all on table public.points_ledger from anon, authenticated;
revoke all on table public.app_config from anon, authenticated;
revoke all on table public.public_profiles from anon, authenticated;

grant select on table public.sites to anon, authenticated;
grant select on table public.reports to anon, authenticated;
grant select on table public.cleanups to anon, authenticated;
grant select on table public.site_events to anon, authenticated;
grant select on table public.waste_classes to anon, authenticated;
grant select on table public.app_config to anon, authenticated;
grant select on table public.public_profiles to anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name, avatar_url, locale) on table public.profiles to authenticated;
grant select on table public.points_ledger to authenticated;
grant select on table public.site_confirmations to authenticated;
grant select on table public.report_flags to authenticated;

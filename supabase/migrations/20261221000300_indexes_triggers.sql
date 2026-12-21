-- =============================================================================
-- Nadhif · Phase 2 · 003 · Indexes, uniqueness and updated_at triggers
-- =============================================================================

-- Spatial indexes (GiST) power ST_DWithin / bounding-box lookups.
create index if not exists sites_location_gix on public.sites using gist (location);
create index if not exists reports_location_gix on public.reports using gist (location);

-- Public listing / filtering.
create index if not exists sites_visible_status_idx on public.sites (status, priority_score desc)
  where not hidden;
create index if not exists sites_priority_idx on public.sites (priority_score desc) where not hidden;
create index if not exists sites_last_reported_idx on public.sites (last_reported_at desc) where not hidden;

-- Foreign-key lookups.
create index if not exists reports_site_idx on public.reports (site_id, created_at desc);
create index if not exists reports_user_idx on public.reports (user_id, created_at desc);
create index if not exists reports_visible_idx on public.reports (site_id) where not hidden;
create index if not exists cleanups_site_idx on public.cleanups (site_id, created_at desc);
create index if not exists cleanups_volunteer_idx on public.cleanups (volunteer_id, status);
create index if not exists site_events_site_idx on public.site_events (site_id, created_at desc);
create index if not exists points_ledger_user_idx on public.points_ledger (user_id, created_at desc);

-- A user can only have one active claim per site.
create unique index if not exists cleanups_one_active_per_user_site
  on public.cleanups (site_id, volunteer_id)
  where status in ('claimed', 'submitted');

-- Prevent duplicate point awards for the same reference.
create unique index if not exists points_ledger_unique_ref
  on public.points_ledger (user_id, reason, ref)
  where ref is not null;

-- Keep updated_at honest.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists sites_touch_updated_at on public.sites;
create trigger sites_touch_updated_at
  before update on public.sites
  for each row execute function public.touch_updated_at();

drop trigger if exists app_config_touch_updated_at on public.app_config;
create trigger app_config_touch_updated_at
  before update on public.app_config
  for each row execute function public.touch_updated_at();

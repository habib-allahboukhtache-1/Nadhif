-- =============================================================================
-- Nadhif · Phase 2 · 009 · Row Level Security
-- Clients get read-only access to visible rows. Every write goes through RPCs.
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.waste_classes enable row level security;
alter table public.sites enable row level security;
alter table public.reports enable row level security;
alter table public.cleanups enable row level security;
alter table public.site_events enable row level security;
alter table public.site_confirmations enable row level security;
alter table public.report_flags enable row level security;
alter table public.points_ledger enable row level security;
alter table public.app_config enable row level security;

-- ---------------------------------------------------------------------------
-- Public read of non-hidden content
-- ---------------------------------------------------------------------------
drop policy if exists sites_public_read on public.sites;
create policy sites_public_read on public.sites
  for select to anon, authenticated
  using (not hidden);

drop policy if exists reports_public_read on public.reports;
create policy reports_public_read on public.reports
  for select to anon, authenticated
  using (
    not hidden
    and exists (
      select 1 from public.sites s where s.id = site_id and not s.hidden
    )
  );

drop policy if exists cleanups_public_read on public.cleanups;
create policy cleanups_public_read on public.cleanups
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.sites s where s.id = site_id and not s.hidden
    )
  );

drop policy if exists site_events_public_read on public.site_events;
create policy site_events_public_read on public.site_events
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.sites s where s.id = site_id and not s.hidden
    )
  );

-- ---------------------------------------------------------------------------
-- Own-row reads and the single allowed client update
-- ---------------------------------------------------------------------------
drop policy if exists profiles_select_own_or_moderator on public.profiles;
create policy profiles_select_own_or_moderator on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.is_moderator());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists points_ledger_select_own on public.points_ledger;
create policy points_ledger_select_own on public.points_ledger
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists site_confirmations_select_own on public.site_confirmations;
create policy site_confirmations_select_own on public.site_confirmations
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists report_flags_select_own on public.report_flags;
create policy report_flags_select_own on public.report_flags
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Reference data is readable by everyone.
drop policy if exists waste_classes_public_read on public.waste_classes;
create policy waste_classes_public_read on public.waste_classes
  for select to anon, authenticated
  using (true);

drop policy if exists app_config_public_read on public.app_config;
create policy app_config_public_read on public.app_config
  for select to anon, authenticated
  using (true);

-- No INSERT/UPDATE/DELETE policies exist on sites, reports, cleanups,
-- site_events, site_confirmations, report_flags or points_ledger:
-- those tables are effectively write-only through SECURITY DEFINER RPCs.

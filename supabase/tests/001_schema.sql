-- =============================================================================
-- Nadhif · Phase 2 · pgTAP 001 · Schema, enums, indexes and RLS enabled
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(44);

-- Tables
select has_table('public', 'profiles', 'profiles exists');
select has_table('public', 'waste_classes', 'waste_classes exists');
select has_table('public', 'sites', 'sites exists');
select has_table('public', 'reports', 'reports exists');
select has_table('public', 'cleanups', 'cleanups exists');
select has_table('public', 'site_events', 'site_events exists');
select has_table('public', 'site_confirmations', 'site_confirmations exists');
select has_table('public', 'report_flags', 'report_flags exists');
select has_table('public', 'points_ledger', 'points_ledger exists');
select has_table('public', 'app_config', 'app_config exists');
select has_view('public', 'public_profiles', 'public_profiles view exists');

-- Enums
select has_type('public', 'user_role', 'user_role enum exists');
select has_type('public', 'site_status', 'site_status enum exists');
select has_type('public', 'cleanup_status', 'cleanup_status enum exists');
select has_type('public', 'site_event_type', 'site_event_type enum exists');
select has_type('public', 'ledger_reason', 'ledger_reason enum exists');
select has_type('public', 'flag_reason', 'flag_reason enum exists');

-- Spatial columns & indexes
select col_type_is('public', 'sites', 'location', 'extensions.geography(Point,4326)', 'sites.location is geography(Point,4326)');
select col_type_is('public', 'reports', 'location', 'extensions.geography(Point,4326)', 'reports.location is geography(Point,4326)');
select has_index('public', 'sites', 'sites_location_gix', 'sites has a spatial GiST index');
select has_index('public', 'reports', 'reports_location_gix', 'reports has a spatial GiST index');
select has_index('public', 'cleanups', 'cleanups_one_active_per_user_site', 'one active claim per user/site');

-- RLS enabled everywhere
select ok((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), 'RLS enabled on profiles');
select ok((select relrowsecurity from pg_class where oid = 'public.waste_classes'::regclass), 'RLS enabled on waste_classes');
select ok((select relrowsecurity from pg_class where oid = 'public.sites'::regclass), 'RLS enabled on sites');
select ok((select relrowsecurity from pg_class where oid = 'public.reports'::regclass), 'RLS enabled on reports');
select ok((select relrowsecurity from pg_class where oid = 'public.cleanups'::regclass), 'RLS enabled on cleanups');
select ok((select relrowsecurity from pg_class where oid = 'public.site_events'::regclass), 'RLS enabled on site_events');
select ok((select relrowsecurity from pg_class where oid = 'public.site_confirmations'::regclass), 'RLS enabled on site_confirmations');
select ok((select relrowsecurity from pg_class where oid = 'public.report_flags'::regclass), 'RLS enabled on report_flags');
select ok((select relrowsecurity from pg_class where oid = 'public.points_ledger'::regclass), 'RLS enabled on points_ledger');
select ok((select relrowsecurity from pg_class where oid = 'public.app_config'::regclass), 'RLS enabled on app_config');

-- RPCs
select has_function('public', 'compute_severity', 'compute_severity exists');
select has_function('public', 'compute_priority', 'compute_priority exists');
select has_function('public', 'submit_report', 'submit_report exists');
select has_function('public', 'confirm_site', 'confirm_site exists');
select has_function('public', 'flag_report', 'flag_report exists');
select has_function('public', 'claim_site', 'claim_site exists');
select has_function('public', 'submit_cleanup', 'submit_cleanup exists');
select has_function('public', 'sites_in_bbox', 'sites_in_bbox exists');
select has_function('public', 'nearby_sites', 'nearby_sites exists');
select has_function('public', 'site_detail', 'site_detail exists');
select has_function('public', 'impact_stats', 'impact_stats exists');
select has_function('public', 'health', 'health exists');

select * from finish();
rollback;

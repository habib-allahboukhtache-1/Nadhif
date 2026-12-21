-- =============================================================================
-- Nadhif · Phase 2 · 001 · Extensions and enums
-- Idempotent: safe to replay on an existing database.
-- =============================================================================

create extension if not exists postgis with schema extensions;

-- Enums are wrapped in DO blocks because CREATE TYPE has no IF NOT EXISTS.
do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'user_role' and n.nspname = 'public') then
    create type public.user_role as enum ('citizen', 'volunteer', 'moderator', 'admin');
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'site_status' and n.nspname = 'public') then
    create type public.site_status as enum ('reported', 'verified', 'claimed', 'cleaned', 'rejected');
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'cleanup_status' and n.nspname = 'public') then
    create type public.cleanup_status as enum ('claimed', 'submitted', 'verified', 'rejected', 'expired');
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'site_event_type' and n.nspname = 'public') then
    create type public.site_event_type as enum (
      'reported', 'confirmed', 'verified', 'claimed', 'cleanup_submitted',
      'cleaned', 'rejected', 'reopened', 'hidden', 'unhidden', 'flagged'
    );
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'ledger_reason' and n.nspname = 'public') then
    create type public.ledger_reason as enum (
      'report_submitted', 'site_confirmed', 'cleanup_claimed', 'cleanup_verified', 'moderation_adjustment'
    );
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'flag_reason' and n.nspname = 'public') then
    create type public.flag_reason as enum ('spam', 'fake', 'duplicate', 'inappropriate', 'other');
  end if;
end
$$;

comment on type public.site_status is 'Lifecycle of a dumping site. Verification/hotspot logic arrives in Phase 5.';
comment on type public.cleanup_status is 'Volunteer cleanup lifecycle. verified/rejected are produced in Phase 5.';

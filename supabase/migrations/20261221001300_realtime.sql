-- =============================================================================
-- Nadhif · Phase 2 · 013 · Realtime publication
-- Only tables that the client subscribes to. Realtime still applies RLS.
-- =============================================================================

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sites'
    ) then
      alter publication supabase_realtime add table public.sites;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'site_events'
    ) then
      alter publication supabase_realtime add table public.site_events;
    end if;
  end if;
end
$$;

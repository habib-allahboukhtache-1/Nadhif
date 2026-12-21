-- =============================================================================
-- Nadhif · Phase 2 · 017 · Let the trusted service role run the recompute
-- helper for the explicit demo seeder (scripts/seed-demo.mjs).
-- Clients still cannot execute it.
-- =============================================================================

grant execute on function public.recompute_site(uuid) to service_role;

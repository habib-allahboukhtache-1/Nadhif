-- =============================================================================
-- Nadhif · Phase 2 · 015 · Fix: is_moderator must bypass RLS
-- Without SECURITY DEFINER, the profiles policy that calls is_moderator()
-- re-enters the same policy (infinite recursion).
-- =============================================================================

create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select role in ('moderator', 'admin') from public.profiles where id = auth.uid()),
    false
  );
$$;

revoke all on function public.is_moderator() from public, anon;
grant execute on function public.is_moderator() to authenticated;

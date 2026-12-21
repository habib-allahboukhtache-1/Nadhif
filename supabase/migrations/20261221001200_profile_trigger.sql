-- =============================================================================
-- Nadhif · Phase 2 · 012 · Profile creation trigger
-- =============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    case
      when coalesce(new.is_anonymous, false) then 'Anonymous citizen'
      else split_part(coalesce(new.email, 'citizen@nadhif.local'), '@', 1)
    end
  );

  insert into public.profiles (id, display_name, locale)
  values (new.id, left(v_name, 60), 'en')
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

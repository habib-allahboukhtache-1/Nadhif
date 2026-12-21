-- =============================================================================
-- Nadhif · Phase 2 · 016 · Fix moderator RPC event type casts
-- Found by pgTAP: CASE returns text, which does not implicitly cast to the
-- site_event_type enum in an INSERT.
-- =============================================================================

create or replace function public.moderator_set_site_hidden(p_site_id uuid, p_hidden boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if not public.is_moderator() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  update public.sites set hidden = p_hidden where id = p_site_id;
  if not found then
    raise exception 'SITE_NOT_FOUND';
  end if;

  insert into public.site_events (site_id, type, actor_id, payload)
  values (
    p_site_id,
    (case when p_hidden then 'hidden' else 'unhidden' end)::public.site_event_type,
    v_uid,
    '{}'::jsonb
  );

  return jsonb_build_object('site_id', p_site_id, 'hidden', p_hidden);
end;
$$;

create or replace function public.moderator_set_report_hidden(p_report_id uuid, p_hidden boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_site_id uuid;
begin
  if not public.is_moderator() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  update public.reports set hidden = p_hidden where id = p_report_id returning site_id into v_site_id;
  if v_site_id is null then
    raise exception 'REPORT_NOT_FOUND';
  end if;

  insert into public.site_events (site_id, type, actor_id, payload)
  values (
    v_site_id,
    (case when p_hidden then 'hidden' else 'unhidden' end)::public.site_event_type,
    v_uid,
    jsonb_build_object('report_id', p_report_id)
  );

  perform public.recompute_site(v_site_id);

  return jsonb_build_object('report_id', p_report_id, 'hidden', p_hidden);
end;
$$;

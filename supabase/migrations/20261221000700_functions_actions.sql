-- =============================================================================
-- Nadhif · Phase 2 · 007 · Action RPCs
-- confirm_site · flag_report · claim_site · submit_cleanup · moderator tools
-- =============================================================================

-- ---------------------------------------------------------------------------
-- confirm_site
-- ---------------------------------------------------------------------------
create or replace function public.confirm_site(p_site_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_status public.site_status;
  v_inserted integer;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  select status into v_status from public.sites where id = p_site_id and not hidden;
  if not found then
    raise exception 'SITE_NOT_FOUND';
  end if;
  if v_status in ('cleaned', 'rejected') then
    raise exception 'SITE_NOT_OPEN: only open sites can be confirmed';
  end if;
  if exists (
    select 1 from public.reports
    where site_id = p_site_id and user_id = v_uid and not hidden
  ) then
    raise exception 'CANNOT_CONFIRM_OWN_REPORT';
  end if;

  insert into public.site_confirmations (site_id, user_id)
  values (p_site_id, v_uid)
  on conflict (site_id, user_id) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    insert into public.site_events (site_id, type, actor_id, payload)
    values (p_site_id, 'confirmed', v_uid, '{}'::jsonb);
    perform public.award_points(v_uid, 'site_confirmed', 'site:' || p_site_id::text);
    perform public.recompute_site(p_site_id);
  end if;

  select confirmation_count into v_count from public.sites where id = p_site_id;

  return jsonb_build_object('confirmed', v_inserted > 0, 'confirmation_count', v_count);
end;
$$;

-- ---------------------------------------------------------------------------
-- flag_report: auto-hides at the configured threshold.
-- ---------------------------------------------------------------------------
create or replace function public.flag_report(
  p_report_id uuid,
  p_reason public.flag_reason default 'other'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_site_id uuid;
  v_owner uuid;
  v_inserted integer;
  v_flags integer;
  v_hidden boolean;
  v_threshold integer := public.config_numeric('flag_hide_threshold', 3)::integer;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  select site_id, user_id into v_site_id, v_owner
  from public.reports where id = p_report_id and not hidden;
  if not found then
    raise exception 'REPORT_NOT_FOUND';
  end if;
  if v_owner = v_uid then
    raise exception 'CANNOT_FLAG_OWN_REPORT';
  end if;

  insert into public.report_flags (report_id, user_id, reason)
  values (p_report_id, v_uid, p_reason)
  on conflict (report_id, user_id) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    update public.reports
    set flag_count = flag_count + 1,
        hidden = (flag_count + 1) >= v_threshold
    where id = p_report_id
    returning flag_count, hidden into v_flags, v_hidden;

    insert into public.site_events (site_id, type, actor_id, payload)
    values (v_site_id, 'flagged', v_uid,
      jsonb_build_object('report_id', p_report_id, 'reason', p_reason, 'hidden', v_hidden, 'flags', v_flags));

    perform public.recompute_site(v_site_id);
  else
    select flag_count, hidden into v_flags, v_hidden from public.reports where id = p_report_id;
  end if;

  return jsonb_build_object('flagged', v_inserted > 0, 'flag_count', v_flags, 'hidden', v_hidden);
end;
$$;

-- ---------------------------------------------------------------------------
-- claim_site
-- ---------------------------------------------------------------------------
create or replace function public.claim_site(p_site_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_status public.site_status;
  v_active integer;
  v_max integer := public.config_numeric('max_active_claims', 2)::integer;
  v_cleanup_id uuid;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  select status into v_status from public.sites where id = p_site_id and not hidden;
  if not found then
    raise exception 'SITE_NOT_FOUND';
  end if;
  if v_status in ('cleaned', 'rejected') then
    raise exception 'SITE_NOT_OPEN: this site is not open for cleanup';
  end if;

  select count(*) into v_active
  from public.cleanups
  where volunteer_id = v_uid and status in ('claimed', 'submitted');
  if v_active >= v_max then
    raise exception 'CLAIM_LIMIT: you already have % active claims', v_max;
  end if;

  begin
    insert into public.cleanups (site_id, volunteer_id, status)
    values (p_site_id, v_uid, 'claimed')
    returning id into v_cleanup_id;
  exception when unique_violation then
    raise exception 'ALREADY_CLAIMED: you already have an active claim on this site';
  end;

  update public.sites set status = 'claimed'
  where id = p_site_id and status in ('reported', 'verified');

  insert into public.site_events (site_id, type, actor_id, payload)
  values (p_site_id, 'claimed', v_uid, jsonb_build_object('cleanup_id', v_cleanup_id));

  perform public.award_points(v_uid, 'cleanup_claimed', 'cleanup:' || v_cleanup_id::text);

  return jsonb_build_object('cleanup_id', v_cleanup_id, 'status', 'claimed');
end;
$$;

-- ---------------------------------------------------------------------------
-- submit_cleanup: stores after photo; verification is Phase 5.
-- ---------------------------------------------------------------------------
create or replace function public.submit_cleanup(
  p_cleanup_id uuid,
  p_after_photo_path text,
  p_after_detections jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_cleanup public.cleanups;
  v_severity jsonb;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  select * into v_cleanup from public.cleanups where id = p_cleanup_id for update;
  if not found then
    raise exception 'CLEANUP_NOT_FOUND';
  end if;
  if v_cleanup.volunteer_id <> v_uid then
    raise exception 'NOT_OWNER' using errcode = '42501';
  end if;
  if v_cleanup.status <> 'claimed' then
    raise exception 'CLEANUP_NOT_CLAIMED: current status is %', v_cleanup.status;
  end if;

  perform public.assert_own_photo('cleanup-photos', p_after_photo_path);
  v_severity := public.compute_severity(p_after_detections);

  update public.cleanups
  set status = 'submitted',
      after_photo_path = p_after_photo_path,
      after_detections = p_after_detections,
      after_severity = (v_severity ->> 'score')::numeric
  where id = p_cleanup_id;

  insert into public.site_events (site_id, type, actor_id, payload)
  values (v_cleanup.site_id, 'cleanup_submitted', v_uid,
    jsonb_build_object('cleanup_id', p_cleanup_id, 'after_severity', (v_severity ->> 'score')::numeric));

  return jsonb_build_object(
    'cleanup_id', p_cleanup_id,
    'status', 'submitted',
    'after_severity', (v_severity ->> 'score')::numeric
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Moderator-only visibility controls.
-- ---------------------------------------------------------------------------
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
  values (p_site_id, case when p_hidden then 'hidden' else 'unhidden' end, v_uid, '{}'::jsonb);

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
  values (v_site_id, case when p_hidden then 'hidden' else 'unhidden' end, v_uid,
    jsonb_build_object('report_id', p_report_id));

  perform public.recompute_site(v_site_id);

  return jsonb_build_object('report_id', p_report_id, 'hidden', p_hidden);
end;
$$;

revoke all on function public.confirm_site(uuid) from public, anon;
revoke all on function public.flag_report(uuid, public.flag_reason) from public, anon;
revoke all on function public.claim_site(uuid) from public, anon;
revoke all on function public.submit_cleanup(uuid, text, jsonb) from public, anon;
revoke all on function public.moderator_set_site_hidden(uuid, boolean) from public, anon;
revoke all on function public.moderator_set_report_hidden(uuid, boolean) from public, anon;

grant execute on function public.confirm_site(uuid) to authenticated;
grant execute on function public.flag_report(uuid, public.flag_reason) to authenticated;
grant execute on function public.claim_site(uuid) to authenticated;
grant execute on function public.submit_cleanup(uuid, text, jsonb) to authenticated;
grant execute on function public.moderator_set_site_hidden(uuid, boolean) to authenticated;
grant execute on function public.moderator_set_report_hidden(uuid, boolean) to authenticated;

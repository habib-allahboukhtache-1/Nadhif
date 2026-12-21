-- =============================================================================
-- Nadhif · Phase 3 · 021 · Report provenance: model_version + user_edited
-- The client may say which model produced the suggestions and whether a human
-- edited them, but it still cannot supply any score: severity is recomputed.
-- =============================================================================

alter table public.reports
  add column if not exists user_edited boolean not null default false;

comment on column public.reports.user_edited is
  'True when the citizen removed, corrected or added detection boxes before submitting.';

drop function if exists public.submit_report(
  double precision, double precision, double precision, text, integer, integer, jsonb, timestamptz, text
);

create function public.submit_report(
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m double precision,
  p_photo_path text,
  p_photo_width integer,
  p_photo_height integer,
  p_detections jsonb,
  p_captured_at timestamptz default null,
  p_note text default null,
  p_model_version text default 'mock-v0',
  p_user_edited boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_point extensions.geography;
  v_point_geom extensions.geometry;
  v_severity jsonb;
  v_summary jsonb;
  v_site_id uuid;
  v_report_id uuid;
  v_site_status public.site_status;
  v_cleaned_at timestamptz;
  v_recurrence integer;
  v_radius numeric := public.config_numeric('dedupe_radius_m', 30);
  v_max_accuracy numeric := public.config_numeric('max_report_accuracy_m', 500);
  v_recurrence_days integer := public.config_numeric('recurrence_window_days', 90)::integer;
  v_priority jsonb;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  if p_lat is null or p_lng is null
     or p_lat < -90 or p_lat > 90
     or p_lng < -180 or p_lng > 180 then
    raise exception 'LOCATION_INVALID: lat must be -90..90 and lng -180..180';
  end if;
  if p_accuracy_m is null or p_accuracy_m < 0 or p_accuracy_m > v_max_accuracy then
    raise exception 'ACCURACY_INVALID: accuracy must be between 0 and % meters', v_max_accuracy;
  end if;
  if p_note is not null and char_length(p_note) > 500 then
    raise exception 'NOTE_TOO_LONG: max 500 characters';
  end if;
  if p_model_version is null or p_model_version !~ '^[A-Za-z0-9._-]{1,40}$' then
    raise exception 'MODEL_VERSION_INVALID: 1-40 chars of A-Z a-z 0-9 . _ -';
  end if;

  perform public.check_report_rate_limit(v_uid);
  perform public.assert_own_photo('report-photos', p_photo_path);

  -- Validates the detection schema and returns the server-side severity.
  v_severity := public.compute_severity(p_detections);

  select jsonb_build_object(
    'count', jsonb_array_length(p_detections),
    'classes', coalesce((
      select jsonb_object_agg(c.slug, c.n)
      from (
        select d ->> 'class' as slug, count(*) as n
        from jsonb_array_elements(p_detections) as d
        group by 1
      ) c
    ), '{}'::jsonb),
    'max_confidence', (v_severity ->> 'max_confidence')::numeric,
    'hazardous_present', (v_severity ->> 'hazardous_present')::boolean,
    'formula_version', v_severity ->> 'formula_version',
    'user_edited', coalesce(p_user_edited, false)
  ) into v_summary;

  v_point_geom := extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326);
  v_point := v_point_geom::extensions.geography;

  select s.id, s.status, s.cleaned_at
    into v_site_id, v_site_status, v_cleaned_at
  from public.sites s
  where not s.hidden
    and s.status <> 'rejected'
    and extensions.st_dwithin(s.location, v_point, v_radius)
  order by extensions.st_distance(s.location, v_point)
  limit 1;

  if v_site_id is not null and v_site_status = 'cleaned' then
    if v_cleaned_at is not null and v_cleaned_at > now() - make_interval(days => v_recurrence_days) then
      update public.sites
      set status = 'reported', cleaned_at = null, recurrence_count = recurrence_count + 1
      where id = v_site_id
      returning recurrence_count into v_recurrence;

      insert into public.site_events (site_id, type, actor_id, payload)
      values (v_site_id, 'reopened', v_uid,
        jsonb_build_object('reason', 'new_report_after_cleanup', 'recurrence_count', v_recurrence));
    else
      v_site_id := null;
    end if;
  end if;

  if v_site_id is null then
    insert into public.sites (location, status, first_reported_at, last_reported_at)
    values (v_point, 'reported', now(), now())
    returning id into v_site_id;
  else
    update public.sites set last_reported_at = now() where id = v_site_id;
  end if;

  insert into public.reports (
    site_id, user_id, photo_path, photo_width, photo_height,
    detections, detection_summary, severity_score, severity_formula_version,
    model_version, location, accuracy_m, captured_at, note, user_edited
  ) values (
    v_site_id, v_uid, p_photo_path, p_photo_width, p_photo_height,
    p_detections, v_summary, (v_severity ->> 'score')::numeric, v_severity ->> 'formula_version',
    p_model_version, v_point, p_accuracy_m,
    least(coalesce(p_captured_at, now()), now()), p_note, coalesce(p_user_edited, false)
  )
  returning id into v_report_id;

  insert into public.site_events (site_id, type, actor_id, payload)
  values (v_site_id, 'reported', v_uid,
    jsonb_build_object(
      'report_id', v_report_id,
      'severity_score', (v_severity ->> 'score')::numeric,
      'severity_level', (v_severity ->> 'level')::smallint,
      'model_version', p_model_version,
      'user_edited', coalesce(p_user_edited, false)
    ));

  v_priority := public.recompute_site(v_site_id);
  perform public.award_points(v_uid, 'report_submitted', 'report:' || v_report_id::text);

  return jsonb_build_object(
    'site_id', v_site_id,
    'report_id', v_report_id,
    'severity', v_severity,
    'priority', v_priority
  );
end;
$$;

revoke all on function public.submit_report(
  double precision, double precision, double precision, text, integer, integer, jsonb, timestamptz, text, text, boolean
) from public, anon;

grant execute on function public.submit_report(
  double precision, double precision, double precision, text, integer, integer, jsonb, timestamptz, text, text, boolean
) to authenticated;

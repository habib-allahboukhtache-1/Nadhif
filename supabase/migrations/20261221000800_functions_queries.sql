-- =============================================================================
-- Nadhif · Phase 2 · 008 · Read-only query RPCs
-- =============================================================================

-- ---------------------------------------------------------------------------
-- sites_in_bbox: GeoJSON-friendly rows inside a bounding box.
-- ---------------------------------------------------------------------------
create or replace function public.sites_in_bbox(
  p_min_lng double precision,
  p_min_lat double precision,
  p_max_lng double precision,
  p_max_lat double precision,
  p_status public.site_status default null,
  p_severity_min smallint default 1,
  p_limit integer default 100
)
returns table (
  id uuid,
  lat double precision,
  lng double precision,
  geojson jsonb,
  status public.site_status,
  severity_level smallint,
  severity_score numeric,
  priority_score numeric,
  confirmation_count integer,
  report_count integer,
  recurrence_count integer,
  last_reported_at timestamptz,
  is_demo boolean
)
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_min_lng < -180 or p_max_lng > 180 or p_min_lat < -90 or p_max_lat > 90
     or p_min_lng >= p_max_lng or p_min_lat >= p_max_lat then
    raise exception 'BBOX_INVALID: expected min < max inside valid lng/lat ranges';
  end if;
  if p_limit < 1 or p_limit > 200 then
    raise exception 'LIMIT_INVALID: limit must be 1..200';
  end if;

  return query
  select s.id,
         extensions.st_y(s.location::extensions.geometry),
         extensions.st_x(s.location::extensions.geometry),
         extensions.st_asgeojson(s.location)::jsonb,
         s.status, s.severity_level, s.severity_score, s.priority_score,
         s.confirmation_count, s.report_count, s.recurrence_count,
         s.last_reported_at, s.is_demo
  from public.sites s
  where not s.hidden
    and extensions.st_intersects(
      s.location,
      extensions.st_makeenvelope(p_min_lng, p_min_lat, p_max_lng, p_max_lat, 4326)::extensions.geography
    )
    and (p_status is null or s.status = p_status)
    and s.severity_level >= greatest(1, least(5, p_severity_min))
  order by s.priority_score desc, s.last_reported_at desc
  limit p_limit;
end;
$$;

-- ---------------------------------------------------------------------------
-- nearby_sites: radius search ordered by distance.
-- ---------------------------------------------------------------------------
create or replace function public.nearby_sites(
  p_lat double precision,
  p_lng double precision,
  p_radius_m double precision default 5000,
  p_status public.site_status default null,
  p_severity_min smallint default 1,
  p_limit integer default 100
)
returns table (
  id uuid,
  lat double precision,
  lng double precision,
  geojson jsonb,
  distance_m double precision,
  status public.site_status,
  severity_level smallint,
  severity_score numeric,
  priority_score numeric,
  confirmation_count integer,
  report_count integer,
  recurrence_count integer,
  last_reported_at timestamptz,
  is_demo boolean
)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_point extensions.geography;
begin
  if p_lat < -90 or p_lat > 90 or p_lng < -180 or p_lng > 180 then
    raise exception 'LOCATION_INVALID';
  end if;
  if p_radius_m <= 0 or p_radius_m > 100000 then
    raise exception 'RADIUS_INVALID: radius must be 0..100000 meters';
  end if;
  if p_limit < 1 or p_limit > 200 then
    raise exception 'LIMIT_INVALID: limit must be 1..200';
  end if;

  v_point := extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography;

  return query
  select s.id,
         extensions.st_y(s.location::extensions.geometry),
         extensions.st_x(s.location::extensions.geometry),
         extensions.st_asgeojson(s.location)::jsonb,
         extensions.st_distance(s.location, v_point),
         s.status, s.severity_level, s.severity_score, s.priority_score,
         s.confirmation_count, s.report_count, s.recurrence_count,
         s.last_reported_at, s.is_demo
  from public.sites s
  where not s.hidden
    and extensions.st_dwithin(s.location, v_point, p_radius_m)
    and (p_status is null or s.status = p_status)
    and s.severity_level >= greatest(1, least(5, p_severity_min))
  order by extensions.st_distance(s.location, v_point), s.priority_score desc
  limit p_limit;
end;
$$;

-- ---------------------------------------------------------------------------
-- site_detail: site + visible reports + cleanups + events in one call.
-- SECURITY DEFINER with explicit hidden filtering: only public fields leave.
-- ---------------------------------------------------------------------------
create or replace function public.site_detail(p_site_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_site jsonb;
begin
  select jsonb_build_object(
    'id', s.id,
    'lat', extensions.st_y(s.location::extensions.geometry),
    'lng', extensions.st_x(s.location::extensions.geometry),
    'geojson', extensions.st_asgeojson(s.location)::jsonb,
    'status', s.status,
    'severity_score', s.severity_score,
    'severity_level', s.severity_level,
    'priority_score', s.priority_score,
    'priority_breakdown', s.priority_breakdown,
    'confirmation_count', s.confirmation_count,
    'report_count', s.report_count,
    'recurrence_count', s.recurrence_count,
    'first_reported_at', s.first_reported_at,
    'last_reported_at', s.last_reported_at,
    'cleaned_at', s.cleaned_at,
    'is_demo', s.is_demo
  ) into v_site
  from public.sites s
  where s.id = p_site_id and not s.hidden;

  if v_site is null then
    return null;
  end if;

  return v_site || jsonb_build_object(
    'reports', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'photo_path', r.photo_path,
        'photo_width', r.photo_width,
        'photo_height', r.photo_height,
        'detections', r.detections,
        'detection_summary', r.detection_summary,
        'severity_score', r.severity_score,
        'model_version', r.model_version,
        'note', r.note,
        'created_at', r.created_at,
        'is_demo', r.is_demo,
        'reporter', p.display_name
      ) order by r.created_at desc)
      from public.reports r
      left join public.profiles p on p.id = r.user_id
      where r.site_id = p_site_id and not r.hidden
    ), '[]'::jsonb),
    'cleanups', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'status', c.status,
        'volunteer', p.display_name,
        'after_photo_path', c.after_photo_path,
        'after_severity', c.after_severity,
        'claimed_at', c.claimed_at,
        'verified_at', c.verified_at,
        'is_demo', c.is_demo
      ) order by c.created_at desc)
      from public.cleanups c
      left join public.profiles p on p.id = c.volunteer_id
      where c.site_id = p_site_id
    ), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id,
        'type', e.type,
        'actor', p.display_name,
        'payload', e.payload,
        'created_at', e.created_at
      ) order by e.created_at asc)
      from public.site_events e
      left join public.profiles p on p.id = e.actor_id
      where e.site_id = p_site_id
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- impact_stats: real aggregates. Demo rows excluded unless include_demo.
-- Returns nulls (not zeros) for metrics with no underlying data.
-- ---------------------------------------------------------------------------
create or replace function public.impact_stats(p_include_demo boolean default false)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_total_reports integer;
  v_sites_total integer;
  v_by_status jsonb;
  v_cleaned integer;
  v_median_hours numeric;
  v_estimated_kg numeric;
  v_has_reports boolean;
  v_has_cleaned boolean;
  v_has_detections boolean;
begin
  select count(*) into v_total_reports
  from public.reports r
  join public.sites s on s.id = r.site_id
  where not r.hidden and not s.hidden
    and (p_include_demo or (not r.is_demo and not s.is_demo));

  select count(*) into v_sites_total
  from public.sites s
  where not s.hidden and (p_include_demo or not s.is_demo);

  select coalesce(jsonb_object_agg(t.status, t.n), '{}'::jsonb) into v_by_status
  from (
    select s.status::text as status, count(*) as n
    from public.sites s
    where not s.hidden and (p_include_demo or not s.is_demo)
    group by s.status
  ) t;

  select count(*), percentile_cont(0.5) within group (
    order by extract(epoch from (s.cleaned_at - s.first_reported_at)) / 3600
  )
  into v_cleaned, v_median_hours
  from public.sites s
  where not s.hidden and s.status = 'cleaned' and s.cleaned_at is not null
    and (p_include_demo or not s.is_demo);

  v_has_reports := v_total_reports > 0;
  v_has_cleaned := v_cleaned > 0;

  -- PLACEHOLDER estimate: bbox area × reference density (kg/m³), treating a
  -- full-frame detection as 1 m³. Replaced with a calibrated model in Phase 3.
  select sum((d -> 'bbox' ->> 2)::numeric * (d -> 'bbox' ->> 3)::numeric * wc.estimated_weight_kg),
         count(*) > 0
  into v_estimated_kg, v_has_detections
  from public.reports r
  join public.sites s on s.id = r.site_id
  cross join lateral jsonb_array_elements(r.detections) as d
  join public.waste_classes wc on wc.slug = d ->> 'class'
  where not r.hidden and not s.hidden
    and (p_include_demo or (not r.is_demo and not s.is_demo));

  return jsonb_build_object(
    'include_demo', p_include_demo,
    'total_reports', v_total_reports,
    'sites_total', v_sites_total,
    'sites_by_status', v_by_status,
    'cleaned_count', v_cleaned,
    'median_hours_to_clean', case when v_has_cleaned then round(v_median_hours, 1) else null end,
    'estimated_kg', case when v_has_detections and v_has_reports then round(v_estimated_kg, 1) else null end,
    'estimated_kg_is_placeholder', true,
    'computed_at', now()
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- health
-- ---------------------------------------------------------------------------
create or replace function public.health()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object('ok', true, 'server_time', now());
$$;

grant execute on function public.sites_in_bbox(
  double precision, double precision, double precision, double precision,
  public.site_status, smallint, integer
) to anon, authenticated;

grant execute on function public.nearby_sites(
  double precision, double precision, double precision,
  public.site_status, smallint, integer
) to anon, authenticated;

grant execute on function public.site_detail(uuid) to anon, authenticated;
grant execute on function public.impact_stats(boolean) to anon, authenticated;
grant execute on function public.health() to anon, authenticated;

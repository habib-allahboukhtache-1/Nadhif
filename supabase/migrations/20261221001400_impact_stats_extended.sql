-- =============================================================================
-- Nadhif · Phase 2 · 014 · Extend impact_stats with a real weekly series and
-- waste-class breakdown so the Impact page charts use real numbers.
-- =============================================================================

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
  v_weekly jsonb;
  v_by_class jsonb;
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

  -- Last 6 weeks of real activity (zero weeks are honest zeros here).
  select jsonb_agg(jsonb_build_object(
           'label', to_char(w.week_start, 'MM-DD'),
           'reported', coalesce(rep.n, 0),
           'cleaned', coalesce(cl.n, 0)
         ) order by w.week_start)
  into v_weekly
  from (
    select date_trunc('week', now()) - make_interval(weeks => gs) as week_start
    from generate_series(5, 0, -1) as gs
  ) w
  left join lateral (
    select count(*) as n
    from public.reports r
    join public.sites s on s.id = r.site_id
    where not r.hidden and not s.hidden
      and r.created_at >= w.week_start and r.created_at < w.week_start + interval '7 days'
      and (p_include_demo or (not r.is_demo and not s.is_demo))
  ) rep on true
  left join lateral (
    select count(*) as n
    from public.sites s
    where not s.hidden and s.status = 'cleaned' and s.cleaned_at is not null
      and s.cleaned_at >= w.week_start and s.cleaned_at < w.week_start + interval '7 days'
      and (p_include_demo or not s.is_demo)
  ) cl on true;

  select coalesce(jsonb_object_agg(x.slug, x.n), '{}'::jsonb)
  into v_by_class
  from (
    select d ->> 'class' as slug, count(*) as n
    from public.reports r
    join public.sites s on s.id = r.site_id
    cross join lateral jsonb_array_elements(r.detections) as d
    where not r.hidden and not s.hidden
      and (p_include_demo or (not r.is_demo and not s.is_demo))
    group by 1
  ) x;

  return jsonb_build_object(
    'include_demo', p_include_demo,
    'total_reports', v_total_reports,
    'sites_total', v_sites_total,
    'sites_by_status', v_by_status,
    'cleaned_count', v_cleaned,
    'median_hours_to_clean', case when v_has_cleaned then round(v_median_hours, 1) else null end,
    'estimated_kg', case when v_has_detections and v_has_reports then round(v_estimated_kg, 1) else null end,
    'estimated_kg_is_placeholder', true,
    'weekly', coalesce(v_weekly, '[]'::jsonb),
    'by_class', v_by_class,
    'computed_at', now()
  );
end;
$$;

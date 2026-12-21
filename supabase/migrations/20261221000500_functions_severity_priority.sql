-- =============================================================================
-- Nadhif · Phase 2 · 005 · Helpers, detection validation, severity & priority
-- Formula version: severity-v1 (heuristic; refined in Phase 3).
-- All SECURITY DEFINER functions pin search_path = '' and fully qualify names.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- config_int / config_json: defensive readers for app_config.
-- ---------------------------------------------------------------------------
create or replace function public.config_json(p_key text, p_default jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select value from public.app_config where key = p_key),
    p_default
  );
$$;

create or replace function public.config_numeric(p_key text, p_default numeric)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select (value #>> '{}')::numeric from public.app_config where key = p_key),
    p_default
  );
$$;

-- ---------------------------------------------------------------------------
-- current_user_role / is_moderator
-- ---------------------------------------------------------------------------
create or replace function public.is_moderator()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select role in ('moderator', 'admin') from public.profiles where id = auth.uid()),
    false
  );
$$;

-- ---------------------------------------------------------------------------
-- validate_detections: strict schema check.
-- [{ "class": slug, "confidence": 0..1, "bbox": [x,y,w,h] normalized 0..1 }]
-- Max 100 items, max 256 KB, unknown keys rejected.
-- ---------------------------------------------------------------------------
create or replace function public.validate_detections(p_detections jsonb)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_item jsonb;
  v_box jsonb;
  v_conf numeric;
  v_x numeric;
  v_y numeric;
  v_w numeric;
  v_h numeric;
begin
  if p_detections is null or jsonb_typeof(p_detections) <> 'array' then
    raise exception 'DETECTIONS_INVALID: detections must be a JSON array';
  end if;
  if jsonb_array_length(p_detections) > 100 then
    raise exception 'DETECTIONS_INVALID: at most 100 detections are allowed';
  end if;
  if octet_length(p_detections::text) > 262144 then
    raise exception 'DETECTIONS_INVALID: payload exceeds 256 KB';
  end if;

  for v_item in select * from jsonb_array_elements(p_detections) loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'DETECTIONS_INVALID: each detection must be an object';
    end if;
    if exists (
      select 1 from jsonb_object_keys(v_item) as k
      where k not in ('class', 'confidence', 'bbox')
    ) then
      raise exception 'DETECTIONS_INVALID: unknown detection keys (allowed: class, confidence, bbox)';
    end if;
    if not exists (
      select 1 from public.waste_classes wc where wc.slug = v_item ->> 'class'
    ) then
      raise exception 'DETECTIONS_INVALID: unknown waste class %', coalesce(v_item ->> 'class', 'null');
    end if;
    if jsonb_typeof(v_item -> 'confidence') <> 'number' then
      raise exception 'DETECTIONS_INVALID: confidence must be a number';
    end if;
    v_conf := (v_item ->> 'confidence')::numeric;
    if v_conf < 0 or v_conf > 1 then
      raise exception 'DETECTIONS_INVALID: confidence must be within 0..1';
    end if;

    v_box := v_item -> 'bbox';
    if v_box is null or jsonb_typeof(v_box) <> 'array' or jsonb_array_length(v_box) <> 4 then
      raise exception 'DETECTIONS_INVALID: bbox must be an array of 4 normalized numbers';
    end if;
    if exists (
      select 1 from jsonb_array_elements(v_box) as elem
      where jsonb_typeof(elem) <> 'number'
    ) then
      raise exception 'DETECTIONS_INVALID: bbox values must be numbers';
    end if;
    v_x := (v_box ->> 0)::numeric;
    v_y := (v_box ->> 1)::numeric;
    v_w := (v_box ->> 2)::numeric;
    v_h := (v_box ->> 3)::numeric;
    if v_x < 0 or v_y < 0 or v_w <= 0 or v_h <= 0
       or v_x + v_w > 1.0001 or v_y + v_h > 1.0001 then
      raise exception 'DETECTIONS_INVALID: bbox must be inside [0,1] with positive width/height';
    end if;
  end loop;
end;
$$;

comment on function public.validate_detections(jsonb) is
  'Validates the Phase 2 detection JSON schema. Raises DETECTIONS_INVALID on any violation.';

-- ---------------------------------------------------------------------------
-- compute_severity: severity-v1
--   weighted_area = Σ bbox_area × confidence × (hazardous ? 1.5 : 1)
--   score = 100 × (0.7 × min(1, weighted_area / target) + 0.3 × max_confidence)
--   level = 1 + number of thresholds reached
-- Heuristic and documented as such; Phase 3 replaces the formula.
-- ---------------------------------------------------------------------------
create or replace function public.compute_severity(p_detections jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_formula constant text := 'severity-v1';
  v_target numeric := public.config_numeric('severity_coverage_target', 0.35);
  v_weighted_area numeric := 0;
  v_max_conf numeric := 0;
  v_hazard boolean := false;
  v_item jsonb;
  v_wc record;
  v_area numeric;
  v_box jsonb;
  v_score numeric;
  v_level smallint;
  v_thresholds jsonb := public.config_json('severity_thresholds', '[20,40,60,80]'::jsonb);
begin
  perform public.validate_detections(p_detections);

  for v_item in select * from jsonb_array_elements(p_detections) loop
    select wc.hazardous into v_wc
    from public.waste_classes wc
    where wc.slug = v_item ->> 'class';
    v_box := v_item -> 'bbox';
    v_area := (v_box ->> 2)::numeric * (v_box ->> 3)::numeric;
    v_weighted_area := v_weighted_area
      + v_area * (v_item ->> 'confidence')::numeric * (case when v_wc.hazardous then 1.5 else 1.0 end);
    v_max_conf := greatest(v_max_conf, (v_item ->> 'confidence')::numeric);
    v_hazard := v_hazard or coalesce(v_wc.hazardous, false);
  end loop;

  v_score := round(
    least(100, greatest(0, 100 * (
      0.7 * least(1, v_weighted_area / greatest(v_target, 0.0001))
      + 0.3 * v_max_conf
    ))),
    2
  );

  v_level := 1 + coalesce((
    select count(*)::smallint
    from jsonb_array_elements_text(v_thresholds) as t
    where v_score >= t::numeric
  ), 0);

  return jsonb_build_object(
    'score', v_score,
    'level', v_level,
    'formula_version', v_formula,
    'weighted_area', round(v_weighted_area, 4),
    'max_confidence', v_max_conf,
    'hazardous_present', v_hazard,
    'coverage_target', v_target
  );
end;
$$;

comment on function public.compute_severity(jsonb) is
  'Server-side severity-v1. Heuristic weights; the client preview is display-only. Refined in Phase 3.';

-- ---------------------------------------------------------------------------
-- severity_level_for_score
-- ---------------------------------------------------------------------------
create or replace function public.severity_level_for_score(p_score numeric)
returns smallint
language sql
stable
set search_path = ''
as $$
  select (1 + coalesce((
    select count(*)::smallint
    from jsonb_array_elements_text(public.config_json('severity_thresholds', '[20,40,60,80]'::jsonb)) as t
    where p_score >= t::numeric
  ), 0))::smallint;
$$;

-- ---------------------------------------------------------------------------
-- compute_priority: explainable 0-100 score + component breakdown.
-- Components are all 0-100, then weighted by app_config.priority_weights.
-- ---------------------------------------------------------------------------
create or replace function public.compute_priority(p_site_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_site public.sites;
  v_weights jsonb := public.config_json(
    'priority_weights',
    '{"severity":0.45,"confirmations":0.15,"age":0.15,"recurrence":0.15,"hazardous":0.10}'::jsonb
  );
  v_severity numeric;
  v_confirmations numeric;
  v_age numeric;
  v_recurrence numeric;
  v_hazard numeric;
  v_hazard_present boolean;
  v_days numeric;
  v_score numeric;
  v_components jsonb;
begin
  select * into v_site from public.sites where id = p_site_id;
  if not found then
    raise exception 'SITE_NOT_FOUND';
  end if;

  v_severity := v_site.severity_score;
  v_confirmations := least(100, v_site.confirmation_count * 20);
  v_days := extract(epoch from (now() - v_site.last_reported_at)) / 86400;
  v_age := least(100, greatest(0, v_days) / 30 * 100);
  v_recurrence := least(100, v_site.recurrence_count * 34);

  select exists (
    select 1
    from public.reports r
    cross join lateral jsonb_array_elements(r.detections) as d
    join public.waste_classes wc on wc.slug = d ->> 'class'
    where r.site_id = p_site_id and not r.hidden and wc.hazardous
  ) into v_hazard_present;
  v_hazard := case when v_hazard_present then 100 else 0 end;

  v_components := jsonb_build_object(
    'severity', round(v_severity, 2),
    'confirmations', round(v_confirmations, 2),
    'age', round(v_age, 2),
    'recurrence', round(v_recurrence, 2),
    'hazardous', v_hazard
  );

  v_score := round(least(100, greatest(0,
      (v_weights ->> 'severity')::numeric * v_severity
    + (v_weights ->> 'confirmations')::numeric * v_confirmations
    + (v_weights ->> 'age')::numeric * v_age
    + (v_weights ->> 'recurrence')::numeric * v_recurrence
    + (v_weights ->> 'hazardous')::numeric * v_hazard
  )), 2);

  return jsonb_build_object(
    'score', v_score,
    'components', v_components,
    'weights', v_weights,
    'version', 'priority-v1',
    'hazardous_present', v_hazard_present,
    'computed_at', now()
  );
end;
$$;

comment on function public.compute_priority(uuid) is
  'Explainable priority-v1. Returns score plus weighted component breakdown. Weights live in app_config.';

-- ---------------------------------------------------------------------------
-- recompute_site: single source of truth for aggregates and scores.
-- ---------------------------------------------------------------------------
create or replace function public.recompute_site(p_site_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_report_count integer;
  v_max_severity numeric;
  v_confirmations integer;
  v_priority jsonb;
  v_level smallint;
begin
  select count(*), coalesce(max(severity_score), 0)
    into v_report_count, v_max_severity
  from public.reports
  where site_id = p_site_id and not hidden;

  select count(*) into v_confirmations
  from public.site_confirmations where site_id = p_site_id;

  v_level := public.severity_level_for_score(v_max_severity);

  update public.sites
  set report_count = v_report_count,
      severity_score = v_max_severity,
      severity_level = v_level,
      confirmation_count = v_confirmations
  where id = p_site_id;

  v_priority := public.compute_priority(p_site_id);

  update public.sites
  set priority_score = (v_priority ->> 'score')::numeric,
      priority_breakdown = v_priority
  where id = p_site_id;

  return v_priority;
end;
$$;

comment on function public.recompute_site(uuid) is
  'Recomputes report counts, max severity, confirmations and priority from raw rows. Only called by server-side RPCs.';

-- Internal helpers must not be callable by clients.
revoke all on function public.config_json(text, jsonb) from public, anon, authenticated;
revoke all on function public.config_numeric(text, numeric) from public, anon, authenticated;
revoke all on function public.validate_detections(jsonb) from public, anon, authenticated;
revoke all on function public.recompute_site(uuid) from public, anon, authenticated;

grant execute on function public.compute_severity(jsonb) to anon, authenticated;
grant execute on function public.compute_priority(uuid) to anon, authenticated;
grant execute on function public.severity_level_for_score(numeric) to anon, authenticated;
grant execute on function public.is_moderator() to authenticated;

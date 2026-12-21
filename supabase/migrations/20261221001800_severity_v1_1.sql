-- =============================================================================
-- Nadhif · Phase 3 · 018 · Severity v1.1 (finalized v1)
--
-- Why a new version: v1 summed bbox areas, double-counting overlaps. v1.1
-- approximates the UNION of detection areas on a fixed grid, weighted by the
-- strongest covering detection (confidence × hazard multiplier).
--
-- Old reports keep their stored severity_formula_version ('severity-v1') and
-- score; they stay valid. Only new reports get 'severity-v1.1'.
-- =============================================================================

insert into public.app_config (key, value, description)
values
  ('severity_grid', '64'::jsonb,
   'Grid resolution used to approximate the union of detection areas (64 => 4096 cells).'),
  ('severity_weights', '{"coverage": 0.7, "confidence": 0.3}'::jsonb,
   'severity-v1.1 mix of union coverage and max confidence. Heuristic.'),
  ('hazard_multiplier', '1.25'::jsonb,
   'Area weight multiplier applied to hazardous waste classes.')
on conflict (key) do nothing;

create or replace function public.compute_severity(p_detections jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_formula constant text := 'severity-v1.1';
  v_grid integer := greatest(8, least(256, public.config_numeric('severity_grid', 64)::integer));
  v_target numeric := greatest(0.0001, public.config_numeric('severity_coverage_target', 0.35));
  v_weights jsonb := public.config_json('severity_weights', '{"coverage":0.7,"confidence":0.3}'::jsonb);
  v_hazard_mult numeric := public.config_numeric('hazard_multiplier', 1.25);
  v_thresholds jsonb := public.config_json('severity_thresholds', '[20,40,60,80]'::jsonb);
  v_x1 numeric[];
  v_x2 numeric[];
  v_y1 numeric[];
  v_y2 numeric[];
  v_weight numeric[];
  v_count integer;
  v_sum numeric := 0;
  v_best numeric;
  v_cx numeric;
  v_cy numeric;
  v_gx integer;
  v_gy integer;
  v_index integer;
  v_coverage numeric;
  v_coverage_term numeric;
  v_max_conf numeric := 0;
  v_hazard_present boolean := false;
  v_score numeric;
  v_level smallint;
begin
  perform public.validate_detections(p_detections);

  select
    array_agg((item.bbox ->> 0)::numeric),
    array_agg((item.bbox ->> 0)::numeric + (item.bbox ->> 2)::numeric),
    array_agg((item.bbox ->> 1)::numeric),
    array_agg((item.bbox ->> 1)::numeric + (item.bbox ->> 3)::numeric),
    array_agg(item.confidence * (case when item.hazardous then v_hazard_mult else 1 end)),
    max(item.confidence),
    bool_or(item.hazardous)
  into v_x1, v_x2, v_y1, v_y2, v_weight, v_max_conf, v_hazard_present
  from (
    select d as bbox,
           (d ->> 'confidence')::numeric as confidence,
           wc.hazardous
    from jsonb_array_elements(p_detections) as d
    join public.waste_classes wc on wc.slug = d ->> 'class'
  ) item;

  v_count := coalesce(array_length(v_x1, 1), 0);
  v_max_conf := coalesce(v_max_conf, 0);

  if v_count > 0 then
    for v_gy in 0 .. v_grid - 1 loop
      v_cy := (v_gy + 0.5)::numeric / v_grid;
      for v_gx in 0 .. v_grid - 1 loop
        v_cx := (v_gx + 0.5)::numeric / v_grid;
        v_best := 0;
        for v_index in 1 .. v_count loop
          -- Half-open boxes [x, x+w) to keep TypeScript and SQL identical.
          if v_cx >= v_x1[v_index] and v_cx < v_x2[v_index]
             and v_cy >= v_y1[v_index] and v_cy < v_y2[v_index] then
            v_best := greatest(v_best, v_weight[v_index]);
          end if;
        end loop;
        v_sum := v_sum + v_best;
      end loop;
    end loop;
  end if;

  v_coverage := v_sum / (v_grid::numeric * v_grid);
  v_coverage_term := least(1, v_coverage / v_target);
  v_score := round(
    100 * (
      (v_weights ->> 'coverage')::numeric * v_coverage_term
      + (v_weights ->> 'confidence')::numeric * v_max_conf
    ),
    2
  );

  v_level := 1 + coalesce((
    select count(*)::smallint
    from jsonb_array_elements_text(v_thresholds) as t
    where v_score >= t::numeric
  ), 0);

  return jsonb_build_object(
    'score', least(100, greatest(0, v_score)),
    'level', v_level,
    'formula_version', v_formula,
    'coverage', round(v_coverage, 6),
    'coverage_term', round(v_coverage_term, 6),
    'max_confidence', v_max_conf,
    'hazardous_present', v_hazard_present,
    'grid', v_grid
  );
end;
$$;

comment on function public.compute_severity(jsonb) is
  'severity-v1.1: union-of-areas coverage on a fixed grid (weighted by the strongest covering detection) + max confidence. Heuristic, mirrored in TypeScript with shared parity fixtures.';

-- The column default only affects rows inserted without an explicit version;
-- submit_report always stores the version returned by the function.
alter table public.reports alter column severity_formula_version set default 'severity-v1.1';

-- =============================================================================
-- Nadhif · Phase 3 · 020 · Deterministic severity rounding policy
-- The parity fixtures found a half-cent boundary where float64 (TS) and
-- numeric (SQL) disagreed. Policy: quantize coverage and coverage_term to 6
-- decimals before scoring, then round the score to 2 decimals half away from
-- zero. TypeScript and the Python reference implement exactly the same steps.
-- =============================================================================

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
    select d -> 'bbox' as bbox,
           (d ->> 'confidence')::numeric as confidence,
           wc.hazardous
    from jsonb_array_elements(p_detections) as d
    join public.waste_classes wc on wc.slug = d ->> 'class'
  ) item;

  v_count := coalesce(array_length(v_x1, 1), 0);
  v_max_conf := round(coalesce(v_max_conf, 0), 6);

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

  -- Precision policy: 6 decimals for intermediates, 2 for the final score.
  v_coverage := round(v_sum / (v_grid::numeric * v_grid), 6);
  v_coverage_term := round(least(1, v_coverage / v_target), 6);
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
    'coverage', v_coverage,
    'coverage_term', v_coverage_term,
    'max_confidence', v_max_conf,
    'hazardous_present', v_hazard_present,
    'grid', v_grid
  );
end;
$$;

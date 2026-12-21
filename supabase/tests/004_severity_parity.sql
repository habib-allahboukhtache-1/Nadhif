-- =============================================================================
-- GENERATED FILE - do not edit by hand.
-- Source: apps/web/src/lib/severity/vectors.json
-- Generator: node scripts/gen-severity-sql.mjs
-- Proves that public.compute_severity (SQL) matches the shared fixtures that
-- the TypeScript preview is also tested against.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(24);

-- Pin the configuration used by the fixtures.
insert into public.app_config (key, value) values
  ('severity_grid', '64'::jsonb),
  ('severity_coverage_target', '0.35'::jsonb),
  ('severity_weights', '{"coverage":0.7,"confidence":0.3}'::jsonb),
  ('hazard_multiplier', '1.25'::jsonb),
  ('severity_thresholds', '[20,40,60,80]'::jsonb)
on conflict (key) do update set value = excluded.value;

-- Pin the hazard flags of the classes used by the fixtures.
insert into public.waste_classes (slug, label_en, label_fr, label_ar, hazardous, estimated_weight_kg, is_placeholder) values
  ('plastic', 'plastic', 'plastic', 'plastic', false, 100, true),
  ('construction', 'construction', 'construction', 'construction', false, 100, true),
  ('glass', 'glass', 'glass', 'glass', false, 100, true),
  ('mixed', 'mixed', 'mixed', 'mixed', false, 100, true),
  ('cigarette', 'cigarette', 'cigarette', 'cigarette', false, 100, true),
  ('tires', 'tires', 'tires', 'tires', true, 100, true),
  ('e_waste', 'e_waste', 'e_waste', 'e_waste', true, 100, true)
on conflict (slug) do update set hazardous = excluded.hazardous;

create temp table severity_vectors (
  name text primary key,
  detections jsonb not null,
  expected_score numeric not null,
  expected_level smallint not null
);

insert into severity_vectors (name, detections, expected_score, expected_level) values
  ('empty detections', $json$[]$json$::jsonb, 0, 1),
  ('single small plastic box', $json$[{"class":"plastic","confidence":0.9,"bbox":[0.4,0.4,0.1,0.1]}]$json$::jsonb, 28.58, 2),
  ('single large plastic box', $json$[{"class":"plastic","confidence":0.8,"bbox":[0.1,0.1,0.4,0.3]}]$json$::jsonb, 44.31, 3),
  ('full frame detection saturates', $json$[{"class":"mixed","confidence":1,"bbox":[0,0,1,1]}]$json$::jsonb, 100, 5),
  ('overlapping boxes use the union not the sum', $json$[{"class":"plastic","confidence":1,"bbox":[0.1,0.1,0.3,0.3]},{"class":"plastic","confidence":1,"bbox":[0.2,0.2,0.3,0.3]}]$json$::jsonb, 58.91, 3),
  ('hazardous box overlapping plastic wins the cell weight', $json$[{"class":"plastic","confidence":1,"bbox":[0.1,0.1,0.4,0.4]},{"class":"tires","confidence":1,"bbox":[0.2,0.2,0.2,0.2]}]$json$::jsonb, 65.07, 4),
  ('cigarette tiny object', $json$[{"class":"cigarette","confidence":0.9,"bbox":[0.5,0.5,0.01,0.02]}]$json$::jsonb, 27.04, 2),
  ('ten tiny scattered boxes', $json$[{"class":"cigarette","confidence":0.8,"bbox":[0.05,0.05,0.02,0.02]},{"class":"cigarette","confidence":0.8,"bbox":[0.15,0.15,0.02,0.02]},{"class":"cigarette","confidence":0.8,"bbox":[0.25,0.25,0.02,0.02]},{"class":"cigarette","confidence":0.8,"bbox":[0.35,0.35,0.02,0.02]},{"class":"cigarette","confidence":0.8,"bbox":[0.45,0.45,0.02,0.02]},{"class":"cigarette","confidence":0.8,"bbox":[0.55,0.55,0.02,0.02]},{"class":"cigarette","confidence":0.8,"bbox":[0.65,0.65,0.02,0.02]},{"class":"cigarette","confidence":0.8,"bbox":[0.75,0.75,0.02,0.02]},{"class":"cigarette","confidence":0.8,"bbox":[0.85,0.85,0.02,0.02]},{"class":"cigarette","confidence":0.8,"bbox":[0.95,0.95,0.02,0.02]}]$json$::jsonb, 24.63, 2),
  ('boxes touching the far edge', $json$[{"class":"glass","confidence":0.75,"bbox":[0.96,0.96,0.04,0.04]}]$json$::jsonb, 22.83, 2),
  ('low confidence large box', $json$[{"class":"construction","confidence":0.1,"bbox":[0.2,0.2,0.3,0.3]}]$json$::jsonb, 4.76, 1),
  ('hazardous and non hazardous without overlap', $json$[{"class":"e_waste","confidence":0.6,"bbox":[0.05,0.05,0.08,0.08]},{"class":"plastic","confidence":0.95,"bbox":[0.5,0.5,0.2,0.15]}]$json$::jsonb, 35.45, 2),
  ('half frame detection', $json$[{"class":"mixed","confidence":1,"bbox":[0,0,0.5,1]}]$json$::jsonb, 100, 5)
;

select is(
  (public.compute_severity(detections) ->> 'score')::numeric,
  expected_score,
  name || ' - score'
) from severity_vectors;

select is(
  (public.compute_severity(detections) ->> 'level')::smallint,
  expected_level,
  name || ' - level'
) from severity_vectors;

select * from finish();
rollback;

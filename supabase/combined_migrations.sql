-- =============================================================================
-- Nadhif - combined migrations (GENERATED - do not edit by hand)
-- Source: supabase/migrations/*.sql in filename order
-- Regenerate with: pnpm db:combine
--
-- How to use on a fresh hosted Supabase project:
--   1. Dashboard -> SQL Editor -> New query
--   2. Paste this whole file and press Run (it is wrapped in one transaction)
--   3. Then enable Anonymous sign-ins in Authentication -> Sign In / Providers
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 20261221000100_extensions_and_enums.sql
-- ---------------------------------------------------------------------------
-- =============================================================================
-- Nadhif · Phase 2 · 001 · Extensions and enums
-- Idempotent: safe to replay on an existing database.
-- =============================================================================

create extension if not exists postgis with schema extensions;

-- Enums are wrapped in DO blocks because CREATE TYPE has no IF NOT EXISTS.
do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'user_role' and n.nspname = 'public') then
    create type public.user_role as enum ('citizen', 'volunteer', 'moderator', 'admin');
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'site_status' and n.nspname = 'public') then
    create type public.site_status as enum ('reported', 'verified', 'claimed', 'cleaned', 'rejected');
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'cleanup_status' and n.nspname = 'public') then
    create type public.cleanup_status as enum ('claimed', 'submitted', 'verified', 'rejected', 'expired');
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'site_event_type' and n.nspname = 'public') then
    create type public.site_event_type as enum (
      'reported', 'confirmed', 'verified', 'claimed', 'cleanup_submitted',
      'cleaned', 'rejected', 'reopened', 'hidden', 'unhidden', 'flagged'
    );
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'ledger_reason' and n.nspname = 'public') then
    create type public.ledger_reason as enum (
      'report_submitted', 'site_confirmed', 'cleanup_claimed', 'cleanup_verified', 'moderation_adjustment'
    );
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'flag_reason' and n.nspname = 'public') then
    create type public.flag_reason as enum ('spam', 'fake', 'duplicate', 'inappropriate', 'other');
  end if;
end
$$;

comment on type public.site_status is 'Lifecycle of a dumping site. Verification/hotspot logic arrives in Phase 5.';
comment on type public.cleanup_status is 'Volunteer cleanup lifecycle. verified/rejected are produced in Phase 5.';

-- ---------------------------------------------------------------------------
-- 20261221000200_tables.sql
-- ---------------------------------------------------------------------------
-- =============================================================================
-- Nadhif · Phase 2 · 002 · Core tables
-- No large blobs in Postgres: photos live in Supabase Storage, only paths here.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- profiles: one row per auth user, created by trigger (see 012).
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Citizen'
    check (char_length(display_name) between 1 and 60),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  role public.user_role not null default 'citizen',
  points integer not null default 0 check (points >= 0),
  locale text not null default 'en' check (locale in ('en', 'fr', 'ar')),
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'Public user profile. Role is server-controlled; clients may only edit display_name, avatar_url and locale.';

-- ---------------------------------------------------------------------------
-- waste_classes: reference list used by the detection schema.
-- Placeholder weights are rough assumptions, NOT sourced measurements.
-- estimated_weight_kg is interpreted as a reference bulk density (kg per m³)
-- so impact estimates can be derived from estimated volume. Documented in
-- docs/DATA_MODEL.md and replaced with sourced values in Phase 3.
-- ---------------------------------------------------------------------------
create table if not exists public.waste_classes (
  slug text primary key check (slug ~ '^[a-z0-9_]{2,40}$'),
  label_en text not null,
  label_fr text not null,
  label_ar text not null,
  hazardous boolean not null default false,
  estimated_weight_kg numeric(10, 2) not null check (estimated_weight_kg >= 0),
  is_placeholder boolean not null default true,
  created_at timestamptz not null default now()
);

comment on column public.waste_classes.estimated_weight_kg is
  'PLACEHOLDER assumption: reference bulk density in kg per m³. Not a measured value; replace with sourced data in Phase 3.';

-- ---------------------------------------------------------------------------
-- sites: aggregated dumping location (one per dedupe cluster).
-- ---------------------------------------------------------------------------
create table if not exists public.sites (
  id uuid primary key default gen_random_uuid(),
  location extensions.geography(point, 4326) not null,
  status public.site_status not null default 'reported',
  severity_score numeric(5, 2) not null default 0 check (severity_score between 0 and 100),
  severity_level smallint not null default 1 check (severity_level between 1 and 5),
  priority_score numeric(5, 2) not null default 0 check (priority_score between 0 and 100),
  priority_breakdown jsonb not null default '{}'::jsonb,
  confirmation_count integer not null default 0 check (confirmation_count >= 0),
  report_count integer not null default 0 check (report_count >= 0),
  recurrence_count integer not null default 0 check (recurrence_count >= 0),
  first_reported_at timestamptz not null default now(),
  last_reported_at timestamptz not null default now(),
  cleaned_at timestamptz,
  is_demo boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.sites is 'Aggregated dumping sites. All counters/scores are recomputed server-side; clients can never write them.';
comment on column public.sites.hidden is 'Moderator visibility flag. Hidden sites are excluded from every public query.';

-- ---------------------------------------------------------------------------
-- reports: citizen submissions, one photo each.
-- ---------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  photo_path text not null check (photo_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,120}\.(webp|jpg|jpeg)$'),
  photo_width integer check (photo_width is null or photo_width between 1 and 4096),
  photo_height integer check (photo_height is null or photo_height between 1 and 4096),
  detections jsonb not null default '[]'::jsonb check (jsonb_typeof(detections) = 'array'),
  detection_summary jsonb not null default '{}'::jsonb,
  severity_score numeric(5, 2) check (severity_score is null or severity_score between 0 and 100),
  severity_formula_version text not null default 'severity-v1',
  model_version text not null default 'mock-v0',
  location extensions.geography(point, 4326) not null,
  accuracy_m numeric(7, 2) check (accuracy_m is null or accuracy_m >= 0),
  captured_at timestamptz,
  note text check (note is null or char_length(note) <= 500),
  flag_count integer not null default 0 check (flag_count >= 0),
  hidden boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

comment on column public.reports.detections is
  'Validated detection array: [{class, confidence 0-1, bbox [x,y,w,h] normalized 0-1}], max 100 items. No masks are stored.';
comment on column public.reports.model_version is 'mock-v0 until the real ONNX model ships in Phase 3.';

-- ---------------------------------------------------------------------------
-- cleanups: volunteer claims and after-photo submissions.
-- ---------------------------------------------------------------------------
create table if not exists public.cleanups (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete cascade,
  volunteer_id uuid not null references auth.users (id) on delete cascade,
  status public.cleanup_status not null default 'claimed',
  claimed_at timestamptz not null default now(),
  after_photo_path text check (
    after_photo_path is null
    or after_photo_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,120}\.(webp|jpg|jpeg)$'
  ),
  after_detections jsonb check (after_detections is null or jsonb_typeof(after_detections) = 'array'),
  after_severity numeric(5, 2) check (after_severity is null or after_severity between 0 and 100),
  verification jsonb,
  verified_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

comment on column public.cleanups.verification is 'Reserved for Phase 5 before/after verification output.';

-- ---------------------------------------------------------------------------
-- site_events: audit trail that feeds StepTimeline.
-- ---------------------------------------------------------------------------
create table if not exists public.site_events (
  id bigint generated always as identity primary key,
  site_id uuid not null references public.sites (id) on delete cascade,
  type public.site_event_type not null,
  actor_id uuid references auth.users (id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- site_confirmations / report_flags: one row per user per target.
-- ---------------------------------------------------------------------------
create table if not exists public.site_confirmations (
  site_id uuid not null references public.sites (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (site_id, user_id)
);

create table if not exists public.report_flags (
  report_id uuid not null references public.reports (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  reason public.flag_reason not null default 'other',
  created_at timestamptz not null default now(),
  primary key (report_id, user_id)
);

-- ---------------------------------------------------------------------------
-- points_ledger: append-only gamification source of truth.
-- ---------------------------------------------------------------------------
create table if not exists public.points_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  delta integer not null,
  reason public.ledger_reason not null,
  ref text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- app_config: tunable assumptions (NOT validated science).
-- ---------------------------------------------------------------------------
create table if not exists public.app_config (
  key text primary key check (key ~ '^[a-z0-9_]{2,60}$'),
  value jsonb not null,
  description text,
  updated_at timestamptz not null default now()
);

comment on table public.app_config is
  'Tunable parameters (dedupe radius, rate limits, priority weights, severity thresholds). These are documented assumptions to calibrate, not validated science.';

-- ---------------------------------------------------------------------------
-- 20261221000300_indexes_triggers.sql
-- ---------------------------------------------------------------------------
-- =============================================================================
-- Nadhif · Phase 2 · 003 · Indexes, uniqueness and updated_at triggers
-- =============================================================================

-- Spatial indexes (GiST) power ST_DWithin / bounding-box lookups.
create index if not exists sites_location_gix on public.sites using gist (location);
create index if not exists reports_location_gix on public.reports using gist (location);

-- Public listing / filtering.
create index if not exists sites_visible_status_idx on public.sites (status, priority_score desc)
  where not hidden;
create index if not exists sites_priority_idx on public.sites (priority_score desc) where not hidden;
create index if not exists sites_last_reported_idx on public.sites (last_reported_at desc) where not hidden;

-- Foreign-key lookups.
create index if not exists reports_site_idx on public.reports (site_id, created_at desc);
create index if not exists reports_user_idx on public.reports (user_id, created_at desc);
create index if not exists reports_visible_idx on public.reports (site_id) where not hidden;
create index if not exists cleanups_site_idx on public.cleanups (site_id, created_at desc);
create index if not exists cleanups_volunteer_idx on public.cleanups (volunteer_id, status);
create index if not exists site_events_site_idx on public.site_events (site_id, created_at desc);
create index if not exists points_ledger_user_idx on public.points_ledger (user_id, created_at desc);

-- A user can only have one active claim per site.
create unique index if not exists cleanups_one_active_per_user_site
  on public.cleanups (site_id, volunteer_id)
  where status in ('claimed', 'submitted');

-- Prevent duplicate point awards for the same reference.
create unique index if not exists points_ledger_unique_ref
  on public.points_ledger (user_id, reason, ref)
  where ref is not null;

-- Keep updated_at honest.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists sites_touch_updated_at on public.sites;
create trigger sites_touch_updated_at
  before update on public.sites
  for each row execute function public.touch_updated_at();

drop trigger if exists app_config_touch_updated_at on public.app_config;
create trigger app_config_touch_updated_at
  before update on public.app_config
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 20261221000400_reference_data.sql
-- ---------------------------------------------------------------------------
-- =============================================================================
-- Nadhif · Phase 2 · 004 · Reference data (idempotent)
-- Every number below is an ASSUMPTION to calibrate, not validated science.
-- =============================================================================

insert into public.waste_classes (slug, label_en, label_fr, label_ar, hazardous, estimated_weight_kg, is_placeholder)
values
  ('plastic',        'Plastic',              'Plastique',             'بلاستيك',            false,  60.00, true),
  ('construction',   'Construction rubble', 'Gravats de construction', 'مخلفات بناء',      false, 1500.00, true),
  ('household',      'Household waste',     'Ordures ménagères',      'نفايات منزلية',      false, 250.00, true),
  ('metal',          'Metal scrap',         'Ferraille',              'معادن',              false, 800.00, true),
  ('organic',        'Organic waste',       'Déchets organiques',     'نفايات عضوية',       false, 400.00, true),
  ('mixed',          'Mixed waste',         'Déchets mixtes',         'نفايات مختلطة',      false, 300.00, true),
  ('cardboard',      'Cardboard & paper',   'Carton et papier',       'كرتون وورق',         false, 100.00, true),
  ('glass',          'Glass',               'Verre',                  'زجاج',               false, 1600.00, true),
  ('textile',        'Textiles',            'Textiles',               'منسوجات',            false, 150.00, true),
  ('tires',          'Tires',               'Pneus',                  'إطارات',             true,  400.00, true),
  ('e_waste',        'Electronic waste',    'Déchets électroniques',  'نفايات إلكترونية',   true,  900.00, true),
  ('medical_waste',  'Medical waste',       'Déchets médicaux',       'نفايات طبية',        true,  300.00, true),
  ('batteries',      'Batteries',           'Batteries',              'بطاريات',            true, 2500.00, true)
on conflict (slug) do nothing;

-- Tunable assumptions. Existing values are never overwritten.
insert into public.app_config (key, value, description)
values
  ('dedupe_radius_m',  '30'::jsonb,
   'Reports within this distance attach to the same site.'),
  ('recurrence_window_days', '90'::jsonb,
   'A new report within this window of a cleanup reopens the site as a recurrence.'),
  ('max_report_accuracy_m', '500'::jsonb,
   'Client GPS accuracy above this is rejected (accuracy can be spoofed; see SECURITY.md).'),
  ('report_rate_hourly', '10'::jsonb, 'Max non-demo reports per user per hour.'),
  ('report_rate_daily', '30'::jsonb, 'Max non-demo reports per user per day.'),
  ('flag_hide_threshold', '3'::jsonb, 'Unique flags that auto-hide a report.'),
  ('max_active_claims', '2'::jsonb, 'Max concurrent claimed/submitted cleanups per volunteer.'),
  ('severity_thresholds', '[20, 40, 60, 80]'::jsonb,
   'Score cut-offs for severity levels 2, 3, 4, 5.'),
  ('severity_coverage_target', '0.35'::jsonb,
   'Weighted detection area that saturates the coverage term of severity-v1.'),
  ('priority_weights',
   '{"severity": 0.45, "confirmations": 0.15, "age": 0.15, "recurrence": 0.15, "hazardous": 0.10}'::jsonb,
   'Priority score weights (must sum to 1). Heuristic, not validated.'),
  ('points',
   '{"report_submitted": 10, "site_confirmed": 2, "cleanup_claimed": 3, "cleanup_verified": 25}'::jsonb,
   'Gamification points per action.')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- 20261221000500_functions_severity_priority.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 20261221000600_function_submit_report.sql
-- ---------------------------------------------------------------------------
-- =============================================================================
-- Nadhif · Phase 2 · 006 · submit_report RPC + rate limiting + photo ownership
-- The server recomputes severity, dedupe, aggregates and priority. Client
-- supplied scores are never accepted.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- assert_own_photo: the storage path must live in the caller's folder and the
-- object must exist. Folder ownership is also enforced by storage RLS.
-- ---------------------------------------------------------------------------
create or replace function public.assert_own_photo(p_bucket text, p_path text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;
  if p_path is null or p_path !~ ('^' || auth.uid()::text || '/[A-Za-z0-9._-]{1,140}$') then
    raise exception 'PHOTO_NOT_OWNED: the photo path must be in your own folder';
  end if;
  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = p_bucket and o.name = p_path
  ) then
    raise exception 'PHOTO_NOT_FOUND: upload the photo before submitting';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- check_report_rate_limit
-- ---------------------------------------------------------------------------
create or replace function public.check_report_rate_limit(p_uid uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hourly integer := public.config_numeric('report_rate_hourly', 10)::integer;
  v_daily integer := public.config_numeric('report_rate_daily', 30)::integer;
  v_count integer;
begin
  select count(*) into v_count
  from public.reports
  where user_id = p_uid and not is_demo and created_at > now() - interval '1 hour';
  if v_count >= v_hourly then
    raise exception 'RATE_LIMITED: hourly report limit (%) reached', v_hourly;
  end if;

  select count(*) into v_count
  from public.reports
  where user_id = p_uid and not is_demo and created_at > now() - interval '24 hours';
  if v_count >= v_daily then
    raise exception 'RATE_LIMITED: daily report limit (%) reached', v_daily;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- award_points: idempotent ledger insert + cached profile total.
-- ---------------------------------------------------------------------------
create or replace function public.award_points(
  p_user_id uuid,
  p_reason public.ledger_reason,
  p_ref text,
  p_delta integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_delta integer := coalesce(
    p_delta,
    (public.config_json('points', '{}'::jsonb) ->> p_reason::text)::integer,
    0
  );
  v_inserted integer;
begin
  if p_user_id is null or v_delta = 0 then
    return;
  end if;

  insert into public.points_ledger (user_id, delta, reason, ref)
  values (p_user_id, v_delta, p_reason, p_ref)
  on conflict (user_id, reason, ref) where ref is not null do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted > 0 then
    update public.profiles set points = greatest(0, points + v_delta) where id = p_user_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- submit_report
-- ---------------------------------------------------------------------------
create or replace function public.submit_report(
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m double precision,
  p_photo_path text,
  p_photo_width integer,
  p_photo_height integer,
  p_detections jsonb,
  p_captured_at timestamptz default null,
  p_note text default null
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

  -- Location validation (GPS accuracy can be spoofed; see docs/SECURITY.md).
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
    'formula_version', v_severity ->> 'formula_version'
  ) into v_summary;

  v_point_geom := extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326);
  v_point := v_point_geom::extensions.geography;

  -- Dedupe: nearest open (or recently cleaned) site inside the radius.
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
      -- Recent cleanup: reopen as a recurrence.
      update public.sites
      set status = 'reported', cleaned_at = null, recurrence_count = recurrence_count + 1
      where id = v_site_id
      returning recurrence_count into v_recurrence;

      insert into public.site_events (site_id, type, actor_id, payload)
      values (v_site_id, 'reopened', v_uid,
        jsonb_build_object('reason', 'new_report_after_cleanup', 'recurrence_count', v_recurrence));
    else
      -- Old cleanup: treat as a brand new site.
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
    model_version, location, accuracy_m, captured_at, note
  ) values (
    v_site_id, v_uid, p_photo_path, p_photo_width, p_photo_height,
    p_detections, v_summary, (v_severity ->> 'score')::numeric, v_severity ->> 'formula_version',
    'mock-v0', v_point, p_accuracy_m,
    least(coalesce(p_captured_at, now()), now()), p_note
  )
  returning id into v_report_id;

  insert into public.site_events (site_id, type, actor_id, payload)
  values (v_site_id, 'reported', v_uid,
    jsonb_build_object(
      'report_id', v_report_id,
      'severity_score', (v_severity ->> 'score')::numeric,
      'severity_level', (v_severity ->> 'level')::smallint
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

comment on function public.submit_report is
  'Validated citizen report: rate limits, photo ownership, detection schema, dedupe/recurrence, server-side severity and priority. Returns {site_id, report_id, severity, priority}.';

revoke all on function public.assert_own_photo(text, text) from public, anon, authenticated;
revoke all on function public.check_report_rate_limit(uuid) from public, anon, authenticated;
revoke all on function public.award_points(uuid, public.ledger_reason, text, integer) from public, anon, authenticated;
revoke all on function public.submit_report(
  double precision, double precision, double precision, text, integer, integer, jsonb, timestamptz, text
) from public, anon;
grant execute on function public.submit_report(
  double precision, double precision, double precision, text, integer, integer, jsonb, timestamptz, text
) to authenticated;

-- ---------------------------------------------------------------------------
-- 20261221000700_functions_actions.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 20261221000800_functions_queries.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 20261221000900_rls_policies.sql
-- ---------------------------------------------------------------------------
-- =============================================================================
-- Nadhif · Phase 2 · 009 · Row Level Security
-- Clients get read-only access to visible rows. Every write goes through RPCs.
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.waste_classes enable row level security;
alter table public.sites enable row level security;
alter table public.reports enable row level security;
alter table public.cleanups enable row level security;
alter table public.site_events enable row level security;
alter table public.site_confirmations enable row level security;
alter table public.report_flags enable row level security;
alter table public.points_ledger enable row level security;
alter table public.app_config enable row level security;

-- ---------------------------------------------------------------------------
-- Public read of non-hidden content
-- ---------------------------------------------------------------------------
drop policy if exists sites_public_read on public.sites;
create policy sites_public_read on public.sites
  for select to anon, authenticated
  using (not hidden);

drop policy if exists reports_public_read on public.reports;
create policy reports_public_read on public.reports
  for select to anon, authenticated
  using (
    not hidden
    and exists (
      select 1 from public.sites s where s.id = site_id and not s.hidden
    )
  );

drop policy if exists cleanups_public_read on public.cleanups;
create policy cleanups_public_read on public.cleanups
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.sites s where s.id = site_id and not s.hidden
    )
  );

drop policy if exists site_events_public_read on public.site_events;
create policy site_events_public_read on public.site_events
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.sites s where s.id = site_id and not s.hidden
    )
  );

-- ---------------------------------------------------------------------------
-- Own-row reads and the single allowed client update
-- ---------------------------------------------------------------------------
drop policy if exists profiles_select_own_or_moderator on public.profiles;
create policy profiles_select_own_or_moderator on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.is_moderator());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists points_ledger_select_own on public.points_ledger;
create policy points_ledger_select_own on public.points_ledger
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists site_confirmations_select_own on public.site_confirmations;
create policy site_confirmations_select_own on public.site_confirmations
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists report_flags_select_own on public.report_flags;
create policy report_flags_select_own on public.report_flags
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Reference data is readable by everyone.
drop policy if exists waste_classes_public_read on public.waste_classes;
create policy waste_classes_public_read on public.waste_classes
  for select to anon, authenticated
  using (true);

drop policy if exists app_config_public_read on public.app_config;
create policy app_config_public_read on public.app_config
  for select to anon, authenticated
  using (true);

-- No INSERT/UPDATE/DELETE policies exist on sites, reports, cleanups,
-- site_events, site_confirmations, report_flags or points_ledger:
-- those tables are effectively write-only through SECURITY DEFINER RPCs.

-- ---------------------------------------------------------------------------
-- 20261221001000_storage.sql
-- ---------------------------------------------------------------------------
-- =============================================================================
-- Nadhif · Phase 2 · 010 · Storage buckets and object policies
-- Decision (docs/DECISIONS.md D016): public read buckets for demo simplicity,
-- with EXIF stripping on the client, a flag/hide flow and moderator tools.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('report-photos', 'report-photos', true, 1572864, array['image/webp', 'image/jpeg']),
  ('cleanup-photos', 'cleanup-photos', true, 1572864, array['image/webp', 'image/jpeg'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Anyone can view photos (public bucket).
drop policy if exists "nadhif public photo read" on storage.objects;
create policy "nadhif public photo read" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('report-photos', 'cleanup-photos'));

-- Authenticated users (including anonymous) may only upload into their own
-- folder: <bucket>/<auth.uid()>/<file>.
drop policy if exists "nadhif own photo upload" on storage.objects;
create policy "nadhif own photo upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('report-photos', 'cleanup-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Users may replace/delete only their own objects.
drop policy if exists "nadhif own photo update" on storage.objects;
create policy "nadhif own photo update" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('report-photos', 'cleanup-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('report-photos', 'cleanup-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "nadhif own photo delete" on storage.objects;
create policy "nadhif own photo delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('report-photos', 'cleanup-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- 20261221001100_views_grants.sql
-- ---------------------------------------------------------------------------
-- =============================================================================
-- Nadhif · Phase 2 · 011 · Safe views and table grants
-- =============================================================================

-- Safe public profile projection (no locale, no email, no auth data).
-- Runs with owner rights on purpose so the RLS-protected base table is never
-- exposed directly; only these six columns are reachable.
create or replace view public.public_profiles as
select
  p.id,
  p.display_name,
  p.avatar_url,
  p.role,
  p.points,
  p.created_at
from public.profiles p;

comment on view public.public_profiles is
  'Public, safe profile fields. Direct profile access stays limited to the owner and moderators.';

-- ---------------------------------------------------------------------------
-- Table grants: read-only for clients, no write grants anywhere.
-- ---------------------------------------------------------------------------
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.waste_classes from anon, authenticated;
revoke all on table public.sites from anon, authenticated;
revoke all on table public.reports from anon, authenticated;
revoke all on table public.cleanups from anon, authenticated;
revoke all on table public.site_events from anon, authenticated;
revoke all on table public.site_confirmations from anon, authenticated;
revoke all on table public.report_flags from anon, authenticated;
revoke all on table public.points_ledger from anon, authenticated;
revoke all on table public.app_config from anon, authenticated;
revoke all on table public.public_profiles from anon, authenticated;

grant select on table public.sites to anon, authenticated;
grant select on table public.reports to anon, authenticated;
grant select on table public.cleanups to anon, authenticated;
grant select on table public.site_events to anon, authenticated;
grant select on table public.waste_classes to anon, authenticated;
grant select on table public.app_config to anon, authenticated;
grant select on table public.public_profiles to anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name, avatar_url, locale) on table public.profiles to authenticated;
grant select on table public.points_ledger to authenticated;
grant select on table public.site_confirmations to authenticated;
grant select on table public.report_flags to authenticated;

-- ---------------------------------------------------------------------------
-- 20261221001200_profile_trigger.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 20261221001300_realtime.sql
-- ---------------------------------------------------------------------------
-- =============================================================================
-- Nadhif · Phase 2 · 013 · Realtime publication
-- Only tables that the client subscribes to. Realtime still applies RLS.
-- =============================================================================

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sites'
    ) then
      alter publication supabase_realtime add table public.sites;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'site_events'
    ) then
      alter publication supabase_realtime add table public.site_events;
    end if;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 20261221001400_impact_stats_extended.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 20261221001500_fix_is_moderator.sql
-- ---------------------------------------------------------------------------
-- =============================================================================
-- Nadhif · Phase 2 · 015 · Fix: is_moderator must bypass RLS
-- Without SECURITY DEFINER, the profiles policy that calls is_moderator()
-- re-enters the same policy (infinite recursion).
-- =============================================================================

create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select role in ('moderator', 'admin') from public.profiles where id = auth.uid()),
    false
  );
$$;

revoke all on function public.is_moderator() from public, anon;
grant execute on function public.is_moderator() to authenticated;

-- ---------------------------------------------------------------------------
-- 20261221001600_fix_moderator_event_cast.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 20261221001700_service_role_recompute.sql
-- ---------------------------------------------------------------------------
-- =============================================================================
-- Nadhif · Phase 2 · 017 · Let the trusted service role run the recompute
-- helper for the explicit demo seeder (scripts/seed-demo.mjs).
-- Clients still cannot execute it.
-- =============================================================================

grant execute on function public.recompute_site(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 20261221001800_severity_v1_1.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 20261221001900_fix_severity_bbox.sql
-- ---------------------------------------------------------------------------
-- =============================================================================
-- Nadhif · Phase 3 · 019 · Fix severity-v1.1 bbox extraction
-- Found by the shared parity fixtures: the SQL aggregated the whole detection
-- object instead of d -> 'bbox', so every box was empty and the score fell back
-- to the confidence term. The formula itself is unchanged.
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

-- ---------------------------------------------------------------------------
-- 20261221002000_severity_rounding_policy.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 20261221002100_report_provenance.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 20261221002200_cigarette_class.sql
-- ---------------------------------------------------------------------------
-- =============================================================================
-- Nadhif · Phase 3 · 022 · Add the cigarette waste class
-- TACO's most frequent category (667 annotations) is a real waste class that
-- the detector can output. Placeholder density stays true until Phase 3 data.
-- =============================================================================

insert into public.waste_classes (slug, label_en, label_fr, label_ar, hazardous, estimated_weight_kg, is_placeholder)
values ('cigarette', 'Cigarette', 'Mégot', 'أعقاب سجائر', false, 60.00, true)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- 20261221002300_severity_hazardous_not_null.sql
-- ---------------------------------------------------------------------------
-- =============================================================================
-- Nadhif · Phase 3 · 023 · severity-v1.1: hazardous_present is never null
-- bool_or() returns null for zero detections; the API contract says boolean.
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
          if v_cx >= v_x1[v_index] and v_cx < v_x2[v_index]
             and v_cy >= v_y1[v_index] and v_cy < v_y2[v_index] then
            v_best := greatest(v_best, v_weight[v_index]);
          end if;
        end loop;
        v_sum := v_sum + v_best;
      end loop;
    end loop;
  end if;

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
    'hazardous_present', coalesce(v_hazard_present, false),
    'grid', v_grid
  );
end;
$$;

commit;

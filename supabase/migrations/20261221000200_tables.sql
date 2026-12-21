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

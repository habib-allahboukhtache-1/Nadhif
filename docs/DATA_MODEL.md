# Nadhif Data Model (Phase 2)

Postgres 17 + PostGIS on Supabase. Every table has RLS enabled. Clients can **read** visible rows but can never write domain tables directly: all mutations go through `SECURITY DEFINER` RPCs (see [API.md](./API.md)).

## Entity relationship diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "trigger on signup"
    AUTH_USERS ||--o{ REPORTS : "submits"
    AUTH_USERS ||--o{ CLEANUPS : "claims"
    AUTH_USERS ||--o{ SITE_CONFIRMATIONS : "confirms"
    AUTH_USERS ||--o{ REPORT_FLAGS : "flags"
    AUTH_USERS ||--o{ POINTS_LEDGER : "earns"

    SITES ||--o{ REPORTS : "aggregates"
    SITES ||--o{ CLEANUPS : "cleanup claims"
    SITES ||--o{ SITE_EVENTS : "audit trail"
    SITES ||--o{ SITE_CONFIRMATIONS : "community checks"
    REPORTS ||--o{ REPORT_FLAGS : "flagged by"
    WASTE_CLASSES ||--o{ REPORTS : "detection classes (JSON)"

    SITES {
        uuid id PK
        geography location "Point,4326 · GiST"
        site_status status
        numeric severity_score "0-100"
        smallint severity_level "1-5"
        numeric priority_score "0-100"
        jsonb priority_breakdown
        int confirmation_count
        int report_count
        int recurrence_count
        timestamptz first_reported_at
        timestamptz last_reported_at
        timestamptz cleaned_at
        bool is_demo
        bool hidden
    }
    REPORTS {
        uuid id PK
        uuid site_id FK
        uuid user_id FK "nullable if user deleted"
        text photo_path "storage path"
        jsonb detections "validated"
        jsonb detection_summary
        numeric severity_score
        text severity_formula_version
        text model_version
        geography location
        numeric accuracy_m
        int flag_count
        bool hidden
        bool is_demo
    }
    CLEANUPS {
        uuid id PK
        uuid site_id FK
        uuid volunteer_id FK
        cleanup_status status
        text after_photo_path
        jsonb after_detections
        numeric after_severity
        jsonb verification "Phase 5"
        timestamptz verified_at
    }
```

## Enums

| Enum              | Values                                                                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `user_role`       | `citizen`, `volunteer`, `moderator`, `admin`                                                                                            |
| `site_status`     | `reported`, `verified`, `claimed`, `cleaned`, `rejected`                                                                                |
| `cleanup_status`  | `claimed`, `submitted`, `verified`, `rejected`, `expired`                                                                               |
| `site_event_type` | `reported`, `confirmed`, `verified`, `claimed`, `cleanup_submitted`, `cleaned`, `rejected`, `reopened`, `hidden`, `unhidden`, `flagged` |
| `ledger_reason`   | `report_submitted`, `site_confirmed`, `cleanup_claimed`, `cleanup_verified`, `moderation_adjustment`                                    |
| `flag_reason`     | `spam`, `fake`, `duplicate`, `inappropriate`, `other`                                                                                   |

## Tables

### `profiles`

One row per `auth.users` row, created by the `on_auth_user_created` trigger. `role` is server-controlled; clients may only update `display_name`, `avatar_url` and `locale` (column-level grant). `points` caches the sum of `points_ledger`.

### `waste_classes`

Reference list of detection classes (13 seeded). `hazardous` feeds the severity and priority formulas.
`estimated_weight_kg` is a **placeholder bulk density in kg/m³**, not a measured weight. Every seeded row has `is_placeholder = true`; Phase 3 replaces these with sourced values.

### `sites`

Aggregated dumping location; one row per dedupe cluster. `location` is `geography(Point,4326)` with a GiST index.

- `report_count`, `confirmation_count`, `severity_*`, `priority_*` are **recomputed server-side** by `recompute_site()` after every mutation. Clients never supply them.
- `hidden` is a moderator flag; every public query and RLS policy excludes hidden sites.
- `priority_breakdown` stores the explainable priority-v1 output (`components`, `weights`, `version`).

### `reports`

One citizen submission with one photo. Photos live in Storage; only the path is stored. `detections` follows the schema below and is validated in SQL. `severity_score` is computed server-side (`severity-v1`). `model_version = 'mock-v0'` until Phase 3.

### `cleanups`

Volunteer claim / after-photo submission. One active claim (`claimed`/`submitted`) per volunteer per site (partial unique index). `verification` is reserved for Phase 5; a submitted cleanup does **not** mark a site cleaned yet.

### `site_events`

Append-only audit trail that feeds the `StepTimeline` UI.

### `site_confirmations`, `report_flags`

Composite primary keys `(target, user)` guarantee one action per user. Flagging auto-hides a report at `flag_hide_threshold`.

### `points_ledger`

Append-only gamification source of truth; a partial unique index prevents duplicate awards for the same reference.

### `app_config`

Tunable assumptions (not validated science):

| Key                                        | Default                                                                 | Meaning                                                      |
| ------------------------------------------ | ----------------------------------------------------------------------- | ------------------------------------------------------------ |
| `dedupe_radius_m`                          | 30                                                                      | Reports within this distance attach to one site              |
| `recurrence_window_days`                   | 90                                                                      | A report after a cleanup reopens the site within this window |
| `max_report_accuracy_m`                    | 500                                                                     | GPS accuracy ceiling (spoofable, see SECURITY.md)            |
| `report_rate_hourly` / `report_rate_daily` | 10 / 30                                                                 | Per-user report rate limits                                  |
| `flag_hide_threshold`                      | 3                                                                       | Unique flags that hide a report                              |
| `max_active_claims`                        | 2                                                                       | Concurrent cleanups per volunteer                            |
| `severity_thresholds`                      | `[20,40,60,80]`                                                         | Score cutoffs for levels 2–5                                 |
| `severity_coverage_target`                 | 0.35                                                                    | Weighted area that saturates severity-v1                     |
| `priority_weights`                         | severity .45, confirmations .15, age .15, recurrence .15, hazardous .10 | Priority-v1 weights                                          |
| `points`                                   | report 10, confirm 2, claim 3, verified cleanup 25                      | Gamification                                                 |

## Detection JSON schema

Validated by `validate_detections()`; max 100 items, max 256 KB, unknown keys rejected.

```json
[
  {
    "class": "plastic",
    "confidence": 0.91,
    "bbox": [0.12, 0.4, 0.32, 0.25]
  }
]
```

- `class`: must exist in `waste_classes.slug`.
- `confidence`: number in `[0, 1]`.
- `bbox`: `[x, y, w, h]` normalized to `[0, 1]`, `w > 0`, `h > 0`, `x + w ≤ 1`, `y + h ≤ 1`.
- No segmentation masks are stored.

## Severity-v1 and priority-v1 (heuristics)

```
weighted_area = Σ bbox_area × confidence × (hazardous ? 1.5 : 1)
severity      = 100 × (0.7 × min(1, weighted_area / 0.35) + 0.3 × max_confidence)
level         = 1 + number of severity_thresholds reached

priority      = Σ weight × component   (each component 0–100)
components    = severity, confirmations (×20, cap 100),
                unresolved age (days/30, cap 100), recurrence (×34, cap 100),
                hazardous class present (100 / 0)
```

Both are explicitly labeled heuristic and versioned (`severity-v1`, `priority-v1`). Phase 3 replaces severity with a calibrated model; Phase 5 validates priority against real cleanup outcomes.

## Storage layout

| Bucket           | Public read | Upload policy                                           | Limit                              |
| ---------------- | ----------- | ------------------------------------------------------- | ---------------------------------- |
| `report-photos`  | yes         | authenticated (incl. anonymous) into `<auth.uid()>/...` | 1.5 MB, `image/webp`, `image/jpeg` |
| `cleanup-photos` | yes         | same                                                    | 1.5 MB, `image/webp`, `image/jpeg` |

Client pipeline: resize ≤1280px, re-encode to WebP/JPEG (strips EXIF), target <1.2 MB.

## Demo data

`60` demo sites across Algiers, Oran, Constantine and Annaba are created only by the explicit seeder (`pnpm seed:demo`, service key from the shell). Every row has `is_demo = true`, and the UI labels demo content. `supabase db reset` never creates demo sites.

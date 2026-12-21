# Nadhif API (Phase 2)

Everything is exposed through Supabase's Data API (`/rest/v1`). **Writes only happen through RPCs.** Table reads are governed by RLS.

Conventions:

- Errors are raised with a machine-readable prefix, e.g. `RATE_LIMITED: hourly report limit (10) reached`. The UI maps the prefix to a localized message.
- `auth.uid()` is required for mutations. Supabase anonymous users have the `authenticated` role and a real `auth.uid()`.
- `p_include_demo` / `is_demo` rows are clearly labeled demo data.
- All functions pin `search_path = ''` and fully qualify objects.

## Public read tables

| Object                                                | Who                     | Notes                                    |
| ----------------------------------------------------- | ----------------------- | ---------------------------------------- |
| `sites`                                               | `anon`, `authenticated` | Only `hidden = false`                    |
| `reports`                                             | `anon`, `authenticated` | Only non-hidden reports on visible sites |
| `cleanups`                                            | `anon`, `authenticated` | Only cleanups on visible sites           |
| `site_events`                                         | `anon`, `authenticated` | Only events on visible sites             |
| `waste_classes`                                       | `anon`, `authenticated` | Reference data                           |
| `app_config`                                          | `anon`, `authenticated` | Tunable parameters                       |
| `public_profiles` (view)                              | `anon`, `authenticated` | Safe fields only (no locale/email)       |
| `profiles`                                            | `authenticated`         | Own row (or moderator)                   |
| `points_ledger`, `site_confirmations`, `report_flags` | `authenticated`         | Own rows only                            |

No client has `INSERT`, `UPDATE` or `DELETE` on domain tables. The only client update is `profiles(display_name, avatar_url, locale)`.

## RPCs

### Query (callable by `anon` and `authenticated`)

| Function                   | Parameters                                                                         | Returns                                                                                                                                                                 | Notes                                                                                                                                                        |
| -------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `sites_in_bbox`            | `p_min_lng, p_min_lat, p_max_lng, p_max_lat, p_status?, p_severity_min?, p_limit?` | table of `id, lat, lng, geojson, status, severity_level, severity_score, priority_score, confirmation_count, report_count, recurrence_count, last_reported_at, is_demo` | Uses the GiST index, excludes hidden rows, ordered by priority. Errors: `BBOX_INVALID`, `LIMIT_INVALID`.                                                     |
| `nearby_sites`             | `p_lat, p_lng, p_radius_m?, p_status?, p_severity_min?, p_limit?`                  | same + `distance_m`                                                                                                                                                     | `ST_DWithin`, ordered by distance. Errors: `LOCATION_INVALID`, `RADIUS_INVALID`, `LIMIT_INVALID`.                                                            |
| `site_detail`              | `p_site_id`                                                                        | `jsonb` with `site`, `reports`, `cleanups`, `events`                                                                                                                    | `null` for hidden/unknown sites. Filters hidden reports/events.                                                                                              |
| `impact_stats`             | `p_include_demo?`                                                                  | `jsonb` (`total_reports`, `sites_total`, `sites_by_status`, `cleaned_count`, `median_hours_to_clean`, `estimated_kg`, `weekly`, `by_class`, …)                          | Real rows only unless `include_demo`. `median_hours_to_clean` and `estimated_kg` are `null` when there is no data. `estimated_kg` is a placeholder estimate. |
| `compute_severity`         | `p_detections`                                                                     | `jsonb` (`score`, `level`, `formula_version`, `weighted_area`, `max_confidence`, `hazardous_present`)                                                                   | Same formula the server applies on submit. Client result is display-only. Errors: `DETECTIONS_INVALID`.                                                      |
| `compute_priority`         | `p_site_id`                                                                        | `jsonb` (`score`, `components`, `weights`, `version`)                                                                                                                   | Explainable priority-v1.                                                                                                                                     |
| `severity_level_for_score` | `p_score`                                                                          | `smallint`                                                                                                                                                              | 1–5 from `severity_thresholds`.                                                                                                                              |
| `health`                   | —                                                                                  | `jsonb` `{ok, server_time}`                                                                                                                                             | For the future keep-alive job.                                                                                                                               |

### Mutations (callable by `authenticated` only)

#### `submit_report(p_lat, p_lng, p_accuracy_m, p_photo_path, p_photo_width, p_photo_height, p_detections, p_captured_at?, p_note?)`

Validates coordinates, accuracy ceiling, note length, rate limits, photo ownership (`<uid>/file` must exist in Storage), and the detection schema. Dedupes within `dedupe_radius_m`, reopens recently cleaned sites as recurrences, recomputes severity/priority, records events and awards points.

Returns `{site_id, report_id, severity, priority}`.
Errors: `AUTH_REQUIRED`, `LOCATION_INVALID`, `ACCURACY_INVALID`, `NOTE_TOO_LONG`, `RATE_LIMITED`, `PHOTO_NOT_OWNED`, `PHOTO_NOT_FOUND`, `DETECTIONS_INVALID`.

#### `confirm_site(p_site_id)`

Adds a community confirmation (once per user, not on your own report), records an event, awards points and recomputes priority. Returns `{confirmed, confirmation_count}`.
Errors: `AUTH_REQUIRED`, `SITE_NOT_FOUND`, `SITE_NOT_OPEN`, `CANNOT_CONFIRM_OWN_REPORT`.

#### `flag_report(p_report_id, p_reason?)`

Flags a report (once per user, not your own). At `flag_hide_threshold` the report is hidden. Returns `{flagged, flag_count, hidden}`.
Errors: `AUTH_REQUIRED`, `REPORT_NOT_FOUND`, `CANNOT_FLAG_OWN_REPORT`.

#### `claim_site(p_site_id)`

Creates a cleanup claim. Max `max_active_claims` active claims per volunteer; one active claim per site per volunteer. Sets the site to `claimed` when it was open. Awards points.
Returns `{cleanup_id, status}`.
Errors: `AUTH_REQUIRED`, `SITE_NOT_FOUND`, `SITE_NOT_OPEN`, `CLAIM_LIMIT`, `ALREADY_CLAIMED`.

#### `submit_cleanup(p_cleanup_id, p_after_photo_path, p_after_detections)`

Owner-only. Stores the after photo path and its severity, moves the claim to `submitted`. **Does not** mark the site cleaned (verification is Phase 5).
Returns `{cleanup_id, status, after_severity}`.
Errors: `AUTH_REQUIRED`, `CLEANUP_NOT_FOUND`, `NOT_OWNER`, `CLEANUP_NOT_CLAIMED`, `PHOTO_NOT_OWNED`, `PHOTO_NOT_FOUND`, `DETECTIONS_INVALID`.

#### `moderator_set_site_hidden(p_site_id, p_hidden)` / `moderator_set_report_hidden(p_report_id, p_hidden)`

Moderator/admin only (`FORBIDDEN` otherwise). Records an event and recomputes the site.

### Internal helpers (not callable by clients)

`validate_detections`, `recompute_site`, `check_report_rate_limit`, `assert_own_photo`, `award_points`, `config_json`, `config_numeric`, `handle_new_user`, `touch_updated_at`, `is_moderator` (authenticated only).

## Storage API

- Upload: `POST /storage/v1/object/{bucket}/{path}` (or `supabase.storage.from(bucket).upload()`), path `{auth.uid()}/{uuid}.webp`.
- Read: public object URLs.
- Policies enforce folder ownership, size and MIME allowlists (see DATA_MODEL.md).

## Client TypeScript

Generated types are committed at `apps/web/src/lib/supabase/database.types.ts` and regenerated with:

```bash
pnpm db:types          # from the local stack
pnpm db:types --linked # from the linked hosted project
```

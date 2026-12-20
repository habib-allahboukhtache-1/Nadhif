# Nadhif Backend (`supabase/`)

Placeholder directory for **Phase 2: Supabase Data & Security Layer**.

## Planned Stack (Verified Free Tier)

- **Database:** Supabase Postgres with **PostGIS** enabled for geospatial queries and hotspot clustering
- **Security:** Strict **Row-Level Security (RLS)** on every table — no service-role keys in client code
- **Auth:** Anonymous/magic-link or OAuth sign-in for citizen reporters & volunteer cleanups
- **Storage:** Public-read / auth-write image buckets for before/after verification photos (size & MIME validated)
- **Realtime:** Live map updates when new sites are reported or claimed

## Planned Contents

- `migrations/` — SQL schema, PostGIS indexes, RLS policies
- `seed.sql` — Demo seed script clearly marked as synthetic data

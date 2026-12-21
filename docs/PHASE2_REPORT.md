# Phase 2 Report — Real Backend (Supabase, PostGIS, RLS, Auth, Storage, Realtime)

**Project:** Nadhif (نظيف) · _Spot it. Pin it. Clear it._
**Hackathon:** Arbiter Hacks V1 — Rethinking Waste
**Repo:** https://github.com/habib-allahboukhtache-1/Nadhif
**Sub-phase:** P2 only (CV still mocked, map canvas still placeholder, verification logic is Phase 5)

---

## 1. What was built

### Database (Supabase Postgres 17 + PostGIS)

- **17 migrations** in `supabase/migrations`, applied from scratch by `supabase db reset`.
- **10 tables**: `profiles`, `waste_classes`, `sites`, `reports`, `cleanups`, `site_events`, `site_confirmations`, `report_flags`, `points_ledger`, `app_config`, plus the safe `public_profiles` view.
- 6 enums, GiST indexes on both `geography(Point,4326)` columns, partial unique indexes (one active claim per volunteer/site, no duplicate point awards), `updated_at` triggers and an `auth.users` → `profiles` trigger.
- **13 waste classes** seeded with placeholder bulk densities (`is_placeholder = true`) and all tunable parameters in `app_config`.

### Server-side logic (RPC only)

`compute_severity` (severity-v1) · `compute_priority` (priority-v1, explainable breakdown) · `severity_level_for_score` · `submit_report` · `confirm_site` · `flag_report` · `claim_site` · `submit_cleanup` · `sites_in_bbox` · `nearby_sites` · `site_detail` · `impact_stats` · `health` · `moderator_set_site_hidden` · `moderator_set_report_hidden`.

Clients have **no INSERT/UPDATE/DELETE** on domain tables. Every mutation validates input, derives scores server-side, writes an event, and recomputes aggregates.

### Security

- RLS on every table; public read limited to non-hidden content; profiles limited to the owner (plus a safe public view).
- Storage buckets `report-photos` / `cleanup-photos`: public read, authenticated uploads only into `<auth.uid()>/`, 1.5 MB max, WebP/JPEG only.
- Threat model, spoofing honesty and deferred work in [`SECURITY.md`](./SECURITY.md).

### Auth

- Silent anonymous sign-in on first visit (`signInAnonymously`), with a graceful error banner and retry.
- Upgrade path to a permanent account in a design-system Sheet: `updateUser({email})` → `verifyOtp(type: 'email_change')` → `refreshSession()` (per Supabase's official guide). 6-digit OTP, rate-limit errors surfaced, 2 emails/hour free-tier note shown.

### App integration

- SSR-safe Supabase clients (`@supabase/ssr` 0.12.7, `getAll`/`setAll` cookies), zod-validated env, generated TypeScript types committed with `pnpm db:types`.
- Typed data layer with TanStack Query: sites, site detail, waste classes, impact stats, mutations, throttled Realtime bridge.
- Client image pipeline: resize ≤1280px, WebP (JPEG fallback), EXIF stripped by re-encoding, <1.2 MB target, real upload progress.
- `/report/new` now uses a real file/camera input, real Geolocation with accuracy and permission-denied states, the Phase 1 mock detections for step 2, a server-computed severity preview, and `submit_report`.
- `/map` lists real sites with working status/severity filters, `/sites/[id]` uses `site_detail` (real photos, timeline, confirm/claim/flag), `/impact` uses `impact_stats` with a real/demo toggle, and a second tab updates live via Realtime.

### Demo data

- `pnpm seed:demo` only (never automatic) creates **60 demo sites** across Algiers, Oran, Constantine and Annaba with **123 reports**, **15 cleanups** and **113 events**; every row is `is_demo = true` and photos are locally generated illustrations.
- The seeder needs `SUPABASE_SECRET_KEY` from the developer shell; it is never in the repo.

---

## 2. Decisions and why (full log in DECISIONS.md)

| Decision                                                                       | Why                                                                                                                         |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| **D016** Public-read photo buckets (with EXIF stripping, flagging, moderation) | Instant, cacheable, zero-cost demo images. Signed URLs are the alternative to revisit in Phase 6 with blurring.             |
| **D017** RPC-only writes + `SECURITY DEFINER` + `search_path = ''`             | One testable authorization surface; clients can never forge scores or ownership.                                            |
| **D018** `geography(Point,4326)` + GiST                                        | Meter-accurate dedupe/radius search that stays correct when MapLibre arrives.                                               |
| **D019** Anonymous-first auth with email upgrade                               | Zero friction to report; data survives if the citizen keeps it. Verified against the official docs.                         |
| **D020** Static pages + client data fetching                                   | Supabase warns that static rendering can cache user metadata across anonymous users; client-only auth state avoids it.      |
| **D021** Versioned heuristics in SQL + `app_config`                            | Explainable to judges, tunable without schema changes, clearly labeled as assumptions.                                      |
| **D022** Explicit demo seeder, `is_demo` everywhere                            | The public repo stays key-free and the app stays honest by default.                                                         |
| **D023** New `sb_publishable_` / `sb_secret_` keys                             | Verified Dec 2026: legacy `anon`/`service_role` JWTs are deprecated in early 2027, and secret keys are blocked in browsers. |
| **D024** Backend e2e gated by `NADHIF_E2E_BACKEND=1`                           | Free CI runners have no Supabase project; the proof runs locally and honestly.                                              |
| **D025** Unknown site id → client not-found state (HTTP 200)                   | Avoids a second server query and a fully dynamic route; documented tradeoff.                                                |

---

## 3. How to run everything

### Local development (no card, no hosted project needed)

```bash
pnpm install
pnpm exec supabase start          # Docker; pulls images once
pnpm db:reset                    # 17 migrations + seed.sql
cp .env.example apps/web/.env.local   # fill URL + publishable key from `supabase status`
pnpm dev
```

Optional demo content:

```powershell
$env:SUPABASE_SECRET_KEY = (supabase status -o env | Select-String '^SECRET_KEY=').ToString().Split('=')[1].Trim('"')
pnpm seed:demo
```

### Verification

```bash
pnpm lint
pnpm typecheck
pnpm test                 # 15 Vitest tests
pnpm build
pnpm db:test              # 114 pgTAP tests
$env:NADHIF_E2E_BACKEND="1"; pnpm test:e2e   # 28 Playwright tests
pnpm --filter @nadhif/web screenshots        # docs/screenshots
```

### Hosted project (manual steps for Habib)

1. Go to https://supabase.com/dashboard, sign in with GitHub, click **New project**. No credit card is requested for the Free plan.
2. Choose the organization, name it `nadhif`, set a strong database password (store it in a password manager), and pick the region closest to Algeria (e.g., `West EU (Paris)` or `Frankfurt`).
3. Wait for provisioning, then open **Project Settings → API Keys** and copy the **publishable** key (`sb_publishable_...`) and the project URL.
4. Paste them into `apps/web/.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
5. **Authentication → Sign In / Providers**: enable **Anonymous sign-ins** and keep **Email** enabled (OTP).
6. **Authentication → Email Templates**: make sure the _Change Email Address_ template includes `{{ .Token }}` (needed for the upgrade flow).
7. In the dashboard **SQL Editor**, paste and run each file from `supabase/migrations` in order (or link the CLI: `npx supabase login`, `npx supabase link --project-ref <ref>`, `npx supabase db push`).
8. Run `pnpm seed:demo` with the hosted URL and secret key if you want demo content on the hosted project.
9. Tell me when the project is linked and I will verify the hosted migrations, RLS and the app end-to-end.

---

## 4. Verification results (measured)

| Check                                      | Result                                                                                    |
| ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `supabase db reset` (from scratch)         | **Pass** twice (initial + final), 17 migrations + seed                                    |
| pgTAP database tests                       | **114 passed** (3 suites: schema/RLS, client access, RPC rules)                           |
| Vitest unit/component tests                | **15 passed**                                                                             |
| Playwright e2e (desktop 1440 + mobile 390) | **28 passed** (24 smoke + 4 real-backend)                                                 |
| Real-backend flow                          | Guest sign-in → photo upload → `submit_report` → detail page, and two-tab Realtime update |
| Production build                           | **Pass**, 41 static pages + dynamic `/sites/[id]`                                         |
| Demo seed                                  | 60 sites · 123 reports · 15 cleanups · 113 events, all `is_demo`                          |

### Lighthouse (mobile, landing page, `lighthouse@12.8.2`)

| Category       | Phase 2 | Phase 1 |
| -------------- | ------- | ------- |
| Performance    | **77**  | 83      |
| Accessibility  | **100** | 100     |
| Best Practices | **100** | 100     |
| SEO            | **100** | 100     |

FCP 1.5s · LCP 4.1s · TBT 370ms · CLS **0** · Speed Index 1.5s · TTI 4.8s.

**Bundle impact:** initial JS is now **21 requests / ~340 KB transferred** (Phase 1: 17 requests / ~241 KB). The increase is the Supabase client, TanStack Query, the auth provider and schema validation now running in the shell. Performance dropped 83 → 77 for that reason; LCP is the hero headline on simulated slow 4G. Query/Motion code stays lazy where possible, and the data client is a singleton.

---

## 5. Known gaps

- **Hosted Supabase project is not created yet** (needs Habib's account). Everything was built and tested against the local Docker stack.
- **CV is mocked** (`model_version = mock-v0`); severity is computed by `severity-v1`, not a trained model.
- **The interactive map is still the Phase 1 canvas** with real coordinates projected onto it; MapLibre + OpenFreeMap arrive in Phase 4.
- **Cleanups stay `submitted`**: verification and hotspot logic are Phase 5.
- **Anonymous accounts are never cleaned up** automatically; Supabase does not delete them. A Phase 6 job should remove stale anonymous users.
- **Public photo buckets**: a deliberate tradeoff (see SECURITY.md); private buckets with signed URLs and blurring are the Phase 6 alternative.
- **Email OTP is limited to 2 emails/hour** with Supabase's built-in sender on the free tier; a custom SMTP is the Phase 6 option.
- **Unknown site ids return HTTP 200** with a client not-found state (documented tradeoff).
- DB tests are not on every CI push (the Docker stack is multi-GB); `.github/workflows/db-tests.yml` runs them manually.

---

## 6. What I need from you for Phase 3

1. **Dataset choice** for waste detection (e.g., TACO or another open dataset) — I will verify its license before training and record it in `docs/LICENSES.md`.
2. A **Kaggle or Google Colab account** (free GPU) or confirmation that we should train on CPU only (slower, smaller model).
3. Confirmation of the target classes (start from the 13 table classes or a smaller subset that matches the dataset).
4. Proofreading of the new French/Arabic strings in `docs/I18N_REVIEW.md` (now 335 strings).

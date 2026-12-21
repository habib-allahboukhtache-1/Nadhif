# Nadhif — Project Guide for Contributors & AI Sessions

**Nadhif** (Arabic: **نظيف**, meaning "clean", pronounced _nah-DEEF_).
**Tagline:** _Spot it. Pin it. Clear it._
**Package / repo name:** `nadhif` (GitHub: `habib-allahboukhtache-1/Nadhif`). Do not rename the project.

## Hackathon Context

- **Event:** Arbiter Hacks V1 — Theme Track: **Rethinking Waste**
- **Judging weights:** Impact on the waste problem (35%), Technical execution (25%), Feasibility (20%), Demo & writeup clarity (20%).
- **Core rule:** The waste theme must be central, not bolted on. A finished simple product beats an ambitious half-built one.
- **Required submission:** Public GitHub repo, 2–3 minute demo video, written description, and a paragraph on the waste problem and how success is measured.

## What Nadhif Does

Citizens photograph illegal dumping sites. An in-browser computer-vision model (Phase 3) detects and measures the waste with zero server GPU cost. Reports appear on a live map ranked by cleanup priority. Volunteers claim cleanups and upload an "after" photo that the system verifies.

## Hard Constraints

- **Total cost: $0.** No credit card anywhere. Verify current free-tier terms in official docs before adding any service.
- **Public repo:** No secrets, no private keys, no proprietary assets. Record all licenses in `docs/LICENSES.md`.
- **Honesty:** Never invent facts, metrics, or benchmark numbers in UI copy or docs. All mock data must be labeled as **demo data**.
- **Accessibility & polish:** WCAG AA contrast on every glass surface, keyboard navigation, visible focus rings, `prefers-reduced-motion`, loading/error/empty states, responsive from 390px mobile to desktop.
- **RTL first-class:** Always use CSS logical properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`). Never hardcode `left`/`right` for layout direction.

## Tech Stack (see `docs/DECISIONS.md`)

- **Frontend:** Next.js 16 (App Router, `src/proxy.ts`), TypeScript strict, Tailwind CSS v4 (`@theme` CSS-first), Radix UI primitives, Motion (`motion/react`), `next-intl` v4 (`en`, `fr`, `ar` with full RTL), `lucide-react`, `pnpm`.
- **Map (Phase 4):** MapLibre GL JS + OpenFreeMap keyless vector tiles (MIT; requires OpenMapTiles & OSM attribution).
- **Backend (Phase 2, current):** Supabase (Postgres 17 + PostGIS, Auth, Storage, Realtime, RLS). Local stack via Docker; free-tier hosted project for deployment. Clients never write tables directly: all mutations go through RPCs.
- **ML (Phase 3):** Trained on free Kaggle/Colab GPU, exported to ONNX, executed in-browser via ONNX Runtime Web (WASM + WebGPU when available).
- **Hosting (Phase 7):** Vercel Hobby ($0, hard usage caps) or Cloudflare Pages.
- **Quality:** GitHub Actions CI (lint, typecheck, test, build), Vitest + Testing Library, Playwright.

## Repository Structure

- `apps/web/` — Next.js App Router web app
- `ml/` — Training scripts, notebooks, and ONNX export pipeline (Phase 3 placeholder)
- `supabase/` — SQL migrations, PostGIS schema, RLS policies, pgTAP tests, local config
- `docs/` — Architecture decisions, licenses, i18n review, reports, screenshots
- `scripts/` — Root tooling (`db-types.mjs`)

## Common Commands (from repo root)

- `pnpm install` — Install all workspace dependencies
- `pnpm dev` — Run Next.js dev server (`apps/web`)
- `pnpm build` — Build production bundle
- `pnpm lint` — Run ESLint
- `pnpm typecheck` — Run `tsc --noEmit`
- `pnpm test` — Run Vitest unit/component tests
- `pnpm test:e2e` — Run Playwright smoke tests
- `pnpm format` — Format code with Prettier
- `pnpm format:check` — Verify Prettier formatting
- `pnpm db:types` — Regenerate TypeScript types from the local Supabase DB
- `pnpm db:reset` — Reapply all migrations + `supabase/seed.sql` locally
- `pnpm db:test` — Run the pgTAP security/business test suite
- `pnpm seed:demo` — Explicitly seed ~60 demo sites (requires `SUPABASE_SECRET_KEY` in the shell; never automatic)
- `$env:NADHIF_E2E_BACKEND="1"; pnpm test:e2e` — Include the real-backend Playwright flow

## Roadmap

- **P1 (done):** Foundation, design system, logo, app shell (mock data only)
- **P2 (current):** Supabase schema, PostGIS, RLS, auth, storage, realtime, real data in the app
- **P3:** Computer vision pipeline (train → ONNX → ONNX Runtime Web)
- **P4:** Core flows (camera report, detection overlay, live MapLibre map)
- **P5:** Verification & intelligence (before/after verify, hotspots, volunteer claims, impact dashboard)
- **P6:** Hardening (i18n proofread, PWA/offline queue, a11y, security, perf, tests)
- **P7:** Deploy & hackathon submission pack

## Conventions

- **Commits:** Conventional Commits (`feat:`, `fix:`, `docs:`, `style:`, `chore:`, `test:`, `refactor:`). Keep commits small and focused.
- **Code style:** Simple, readable TypeScript. Strict mode enabled. Comment only when intent is non-obvious.
- **Mock data:** Keep inside `apps/web/src/lib/mock/` and surface the demo-data badge on every page displaying mock records.
- **Demo rows:** Any seeded or demo database row must have `is_demo = true`, and the UI must label it.
- **Secrets:** Only `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` may reach the app. `SUPABASE_SECRET_KEY` lives only in the developer shell for explicit scripts.
- **Database writes:** Always through `SECURITY DEFINER` RPCs with `set search_path = ''`; never add client INSERT/UPDATE/DELETE grants.
- **SQL style:** One migration per concern, idempotent where practical, commented.
- **i18n:** Add every UI string to `apps/web/messages/{en,fr,ar}.json`. Document new/updated `fr` and `ar` strings in `docs/I18N_REVIEW.md` for human proofreading.

## Phase 2 Definition of Done

- `supabase db reset` applies every migration and the seed file cleanly
- pgTAP security/business tests pass (`pnpm db:test`)
- Lint, typecheck, unit tests, production build pass
- Real report submission from the app appears on the detail page, in the site list and in a second tab via Realtime
- `impact_stats` shows real figures or honest empty states
- No secret is committed (`.env.local` ignored; only publishable keys in the app)
- `docs/PHASE2_REPORT.md`, `DATA_MODEL.md`, `API.md`, `SECURITY.md` complete

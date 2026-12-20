# Nadhif · نظيف

> **Spot it. Pin it. Clear it.**

Nadhif (Arabic: **نظيف**, meaning _clean_, pronounced _nah-DEEF_) is a free, mobile-first civic web app where citizens photograph illegal dumping sites. A computer-vision model running directly in the browser (Phase 3) detects and estimates the waste, pins it to a live priority-ranked map, and lets volunteers claim cleanups and verify results with an "after" photo.

Built for **Arbiter Hacks V1** — Theme Track: **Rethinking Waste**.

## Status: Phase 1 Complete (Foundation & Design System)

This milestone ships the complete front-end shell, brand identity, design system, trilingual UI (`en`, `fr`, `ar` with full RTL), dark/light themes, and mock demo data. **All data currently shown in the app is clearly labeled demo data.**

## Repository Structure

- `apps/web/` — Next.js 16 (App Router), TypeScript strict, Tailwind CSS v4, Radix UI, Motion, `next-intl`
- `ml/` — Placeholder for Phase 3 waste detection training & ONNX export
- `supabase/` — Placeholder for Phase 2 Postgres + PostGIS schema and RLS policies
- `docs/` — Decisions (`DECISIONS.md`), licenses (`LICENSES.md`), i18n review (`I18N_REVIEW.md`), report (`PHASE1_REPORT.md`), and screenshots

## Quick Start

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) (auto-redirects to `/en`, `/fr`, or `/ar`).

## Scripts

- `pnpm dev` — Start development server
- `pnpm build` — Build production bundle
- `pnpm lint` — Run ESLint
- `pnpm typecheck` — Run TypeScript type check
- `pnpm test` — Run Vitest unit & component tests
- `pnpm test:e2e` — Run Playwright smoke tests
- `pnpm format` / `pnpm format:check` — Format or verify formatting with Prettier

## License

MIT — see [LICENSE](./LICENSE) and [docs/LICENSES.md](./docs/LICENSES.md).

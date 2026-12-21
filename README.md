# Nadhif · نظيف

> **Spot it. Pin it. Clear it.**

Nadhif (Arabic: **نظيف**, meaning _clean_, pronounced _nah-DEEF_) is a free, mobile-first civic web app where citizens photograph illegal dumping sites. A computer-vision model running directly in the browser detects and estimates the waste, pins it to a live priority-ranked map, and lets volunteers claim cleanups and verify results with an "after" photo.

Started at **Arbiter Hacks V1** (Theme Track: _Rethinking Waste_) and now continuing as a portfolio and case-study project.

## Status

| Phase | Scope                                                    | State                                |
| ----- | -------------------------------------------------------- | ------------------------------------ |
| P1    | Foundation, design system, brand, app shell              | Done                                 |
| P2    | Supabase + PostGIS + RLS + auth + storage + realtime     | Done                                 |
| P3    | Waste detector, ONNX in the browser, severity v1         | In progress (model training pending) |
| P4–P7 | Live map, verification & hotspots, hardening, deployment | Planned                              |

The app currently runs with demo data clearly labeled as demo. See `docs/PHASE1_REPORT.md` and `docs/PHASE2_REPORT.md`.

## Results so far (honest status)

| Claim                                         | Evidence                                                                       |
| --------------------------------------------- | ------------------------------------------------------------------------------ |
| The client cannot write the database directly | 114 pgTAP tests, RLS on every table                                            |
| Severity is identical in SQL and TypeScript   | 12 shared fixtures run by both suites via an independent Python reference      |
| The browser detector never blocks a report    | Editable detections + manual fallback covered by Playwright                    |
| The waste detector's accuracy                 | **Not measured yet** — the training notebook has not run; no number is claimed |

Full details: `docs/SEVERITY.md`, `docs/MODEL_CARD.md`, `docs/EVALUATION.md`.

## Repository Structure

- `apps/web/` — Next.js 16 (App Router), TypeScript strict, Tailwind CSS v4, Radix UI, Motion, `next-intl`, ONNX Runtime Web
- `ml/` — TACO taxonomy and split tooling, YOLOX training/eval/export scripts, Kaggle/Colab notebook
- `supabase/` — Postgres + PostGIS migrations, RPCs, RLS policies, pgTAP tests, local config
- `docs/` — Decisions, data model, API, security, model card, evaluation, reports and screenshots

## Quick Start

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) (auto-redirects to `/en`, `/fr`, or `/ar`). Without a Supabase environment the UI renders honest empty states instead of crashing.

## Scripts

- `pnpm dev` / `pnpm build` / `pnpm start`
- `pnpm lint` / `pnpm typecheck` / `pnpm test` / `pnpm test:e2e`
- `pnpm format` / `pnpm format:check`
- `pnpm db:types` / `pnpm db:reset` / `pnpm db:test`
- `pnpm seed:demo` (explicit demo data, requires a secret key in the shell)
- `pnpm severity:sql` (regenerate the severity parity SQL test)

## License

MIT for the code — see [LICENSE](./LICENSE) and [docs/LICENSES.md](./docs/LICENSES.md). Datasets and model weights keep their own licenses (documented there and in `docs/DATA.md`).

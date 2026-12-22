# Licenses & Third-Party Attribution

All assets, fonts, libraries, and future models/services used in Nadhif must be free, legally redistributable in a public repository, and recorded here.

## Brand & Original Assets

| Asset                                             | Author                      | License            | Notes                                                                                   |
| ------------------------------------------------- | --------------------------- | ------------------ | --------------------------------------------------------------------------------------- |
| Nadhif Logo & Lockups (`apps/web/public/brand/*`) | Nadhif project contributors | MIT (same as repo) | Hand-coded geometric SVG, PNG exports generated via `sharp`.                            |
| Mock photo illustrations (Phase 1 SVG scenes)     | Nadhif project contributors | MIT (same as repo) | Generated geometric vector illustrations for demo sites (clearly labeled as demo data). |

## Fonts (Self-Hosted, committed in `apps/web/src/fonts`)

| Font                 | Designer / Foundry | License                   | Verification                           |
| -------------------- | ------------------ | ------------------------- | -------------------------------------- |
| Bricolage Grotesque  | Mathieu Triay      | SIL Open Font License 1.1 | Google Fonts official license metadata |
| Plus Jakarta Sans    | Tokotype           | SIL Open Font License 1.1 | Google Fonts official license metadata |
| JetBrains Mono       | JetBrains          | SIL Open Font License 1.1 | Google Fonts official license metadata |
| IBM Plex Sans Arabic | IBM                | SIL Open Font License 1.1 | Google Fonts official license metadata |

> The woff2 files were obtained from the official Fontsource npm packages (which redistribute the Google Fonts files) and are committed with their OFL license. No font is fetched at build time.

## Core Runtime Dependencies

| Package                    | License    | Purpose                                                        |
| -------------------------- | ---------- | -------------------------------------------------------------- |
| `next`                     | MIT        | React full-stack App Router framework                          |
| `react` / `react-dom`      | MIT        | UI library                                                     |
| `next-intl`                | MIT        | i18n routing, translations, RTL support (`en`, `fr`, `ar`)     |
| `motion`                   | MIT        | Purposeful spring & scroll-free micro-interactions             |
| `lucide-react`             | ISC        | UI icons                                                       |
| `radix-ui`                 | MIT        | Accessible headless primitives (Dialog, Select, Tabs, Tooltip) |
| `cmdk`                     | MIT        | Command palette (`Cmd/Ctrl+K`)                                 |
| `sonner`                   | MIT        | Toast notifications                                            |
| `next-themes`              | MIT        | Dark/light theme switching with SSR-safe class toggle          |
| `class-variance-authority` | Apache-2.0 | Typed component variants                                       |
| `clsx` / `tailwind-merge`  | MIT        | Safe conditional Tailwind class merging                        |
| `zod`                      | MIT        | Schema validation (report wizard & future backend contracts)   |

## Dev & Test Dependencies

| Package                                                                     | License    | Purpose                                                    |
| --------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------- |
| `typescript`                                                                | Apache-2.0 | Strict static typing                                       |
| `tailwindcss` / `@tailwindcss/postcss`                                      | MIT        | CSS-first design token utility engine                      |
| `eslint` / `eslint-config-next`                                             | MIT        | Linting                                                    |
| `prettier`                                                                  | MIT        | Formatting                                                 |
| `vitest` / `@testing-library/react` / `@testing-library/jest-dom` / `jsdom` | MIT        | Unit & component testing                                   |
| `@playwright/test`                                                          | Apache-2.0 | E2E smoke tests & screenshot verification                  |
| `sharp`                                                                     | Apache-2.0 | Generating PNG app icons, favicons, and OG image from SVGs |

## Planned External Services & Data (Later Phases — NOT used yet in Phase 1)

| Service / Resource                       | License / Tier                        | Attribution / Terms                                                                                           |
| ---------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| OpenFreeMap (`https://openfreemap.org/`) | MIT (tiles public instance)           | Free, keyless; must show `OpenMapTiles © OpenStreetMap contributors` attribution (auto-added by MapLibre).    |
| MapLibre GL JS                           | BSD-3-Clause                          | Open-source WebGL map renderer.                                                                               |
| Supabase Free Tier                       | Apache-2.0 (platform) / $0 cloud tier | 500 MB DB, 1 GB storage, 50K MAUs, pauses after 1 week idle.                                                  |
| Vercel Hobby                             | $0 non-commercial tier                | Hard usage limits, no credit card.                                                                            |
| Waste detection dataset & model          | TBD in Phase 3                        | Must verify dataset license (e.g., TACO / open datasets) before training and record exact URL + license here. |

## Phase 2 Additions

| Package / Component     | License            | Purpose                                                      |
| ----------------------- | ------------------ | ------------------------------------------------------------ |
| `@supabase/supabase-js` | MIT                | Postgres/Auth/Storage/Realtime client                        |
| `@supabase/ssr`         | MIT                | SSR-safe cookie-based Supabase clients                       |
| `@tanstack/react-query` | MIT                | Typed data fetching, caching and realtime invalidation       |
| `supabase` CLI          | MIT                | Local stack management, migrations and type generation       |
| Supabase platform       | Apache-2.0         | Hosted Postgres/Auth/Storage/Realtime (free tier)            |
| PostgreSQL              | PostgreSQL License | Database engine                                              |
| PostGIS                 | GPL-2.0-or-later   | Spatial extension (server-side only, not redistributed here) |
| pgTAP                   | PostgreSQL License | Database test framework installed in the local stack         |

## Phase 3 Additions (ML)

| Component                             | License                 | Notes                                                                                                                                                                                                                                                                   |
| ------------------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TACO repository / annotations tooling | MIT                     | The **images** are not covered by that MIT license. The Zenodo dataset release (TACO.zip, 2.72 GB) is **CC BY 4.0** (verified via the Zenodo API); per-image Flickr fields: 715 unknown, 319 CC, 466 ODbL (OpenLitterMap). Images are never redistributed in this repo. |
| YOLOX                                 | Apache-2.0              | Verified on https://github.com/Megvii-BaseDetection/YOLOX                                                                                                                                                                                                               |
| ONNX Runtime / `onnxruntime-web`      | MIT                     | Browser + Python runtime                                                                                                                                                                                                                                                |
| ONNX                                  | Apache-2.0              | Model format and Python tooling                                                                                                                                                                                                                                         |
| ONNX Script                           | Apache-2.0              | Export tooling                                                                                                                                                                                                                                                          |
| onnxconverter-common                  | MIT                     | fp16 conversion                                                                                                                                                                                                                                                         |
| onnxsim                               | Apache-2.0              | Optional graph simplification                                                                                                                                                                                                                                           |
| pycocotools                           | BSD-2-Clause            | COCO evaluation                                                                                                                                                                                                                                                         |
| OpenCV (`opencv-python-headless`)     | Apache-2.0              | Image preprocessing                                                                                                                                                                                                                                                     |
| Loguru / thop / tqdm / ninja          | MIT (ninja: Apache-2.0) | Training utilities                                                                                                                                                                                                                                                      |
| CVAT                                  | MIT                     | Suggested annotation tool                                                                                                                                                                                                                                               |
| Label Studio                          | Apache-2.0              | Suggested annotation tool                                                                                                                                                                                                                                               |

> The trained weights' license with respect to TACO's mixed image licenses is an open question and is not settled here. Model card states the provenance; ask a lawyer before commercial use.

## Repository License

MIT — see `LICENSE`.

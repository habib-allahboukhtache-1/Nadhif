# Architecture & Design Decisions

Short, judge-ready log of important choices, alternatives considered, and why.

## D001 — Monorepo layout with `pnpm` workspaces

- **Decision:** Keep `apps/web`, `ml`, `supabase`, and `docs` in one public repository managed by `pnpm` workspaces.
- **Why:** Judges can inspect the entire product (UI, ML pipeline, DB schema, docs) in a single repository with shared CI and zero duplication.

## D002 — Next.js 16 App Router + `src/proxy.ts` for `next-intl` v4

- **Decision:** Use Next.js `16.5.3` with `next-intl` `4.17.4` using the Next.js 16 `src/proxy.ts` convention (which replaces `middleware.ts`).
- **Why:** Verified in `next-intl` official docs. Prefix-based routing (`/en`, `/fr`, `/ar`) cleanly separates SSR HTML `lang` and `dir` attributes (`ltr` vs `rtl`) with zero flash of wrong direction.

## D003 — Tailwind CSS v4 CSS-first tokens

- **Decision:** Use Tailwind CSS `4.3.5` with `@theme` and CSS custom properties rather than a JS `tailwind.config.ts`.
- **Why:** Tokens live in one source of truth (`src/styles/globals.css`), support dark/light switching cleanly via `@custom-variant dark`, and map directly to browser DevTools for debugging.

## D004 — Client-side CV architecture (Phase 3 preview)

- **Decision:** Run waste detection in the browser via ONNX Runtime Web (WASM with WebGPU fallback when available) instead of hosting a Python inference server.
- **Why:** Zero ongoing GPU cost, zero cold starts, instant demo reliability, and citizen photos never leave the device during detection.

## D005 — Free-tier service verification (checked December 2026)

- **Supabase Free** (`https://supabase.com/pricing`): $0/mo, 2 active projects, 500 MB Postgres (PostGIS supported), 1 GB storage, 5 GB egress, 50K MAUs, 200 concurrent Realtime connections. Pauses after 1 week of inactivity. No credit card required for Free plan.
- **OpenFreeMap** (`https://openfreemap.org/`): MIT-licensed open-source vector tile server. Public instance has no registration, no API key, no cookies, and no request limits. Requires attribution (`OpenMapTiles` & `OpenStreetMap`), added automatically by MapLibre GL JS.
- **Vercel Hobby** (`https://vercel.com/pricing`): $0/mo personal/non-commercial plan with hard usage caps (cannot incur accidental overage bills), 100 GB Fast Data Transfer, 1M CDN requests, 1M function invocations.

## D006 — Brand Mark: Concept A (Noon Pin / ن)

- **Decision:** Refine Concept A — the Arabic letter **ن** (noon) reinterpreted geometrically as a map pin bowl and floating beacon dot.
- **Why:** Uniquely anchors the brand in the Arabic word _Nadhif_ (نظيف) while remaining instantly readable as a location pin at 16px across languages. Hand-coded geometric SVG keeps bundle size under 1 KB and ensures crisp rendering on dark glass, light surfaces, and monochrome print.

## D007 — Color Direction: Deep Forest-Obsidian + Luminous Emerald

- **Decision:** Use a deep green-tinted near-black canvas (`#070D0B`) paired with emerald (`#34E59D`) as the single signature accent, plus a consistent 5-step severity ramp (emerald → lime → amber → orange → coral).
- **Why:** Evokes "calm intelligence for a messy problem" — purposeful civic tooling that feels warm and trustworthy rather than generic SaaS indigo or harsh neon-on-black sci-fi. In light mode, the accent deepens to `#047857` to maintain WCAG AA contrast.

## D008 — Typography: Bricolage Grotesque + Plus Jakarta Sans + JetBrains Mono + IBM Plex Sans Arabic

- **Decision:** Load all four families via `next/font/google` (self-hosted at build time, zero external runtime requests, zero license risk).
- **Why:** `Bricolage Grotesque` gives headings warm civic character; `Plus Jakarta Sans` keeps body copy airy and crisp; `JetBrains Mono` aligns coordinates and `tabular-nums` stats; `IBM Plex Sans Arabic` provides modern, balanced RTL typography.

## D009 — Lightweight Custom SVG Charts for Phase 1

- **Decision:** Build the Phase 1 `/impact` charts as accessible, theme-aware custom SVG components instead of bundling a heavy charting library.
- **Why:** Keeps JS bundle tiny for high mobile Lighthouse performance, guarantees exact match with the 5-step severity palette, and works natively in RTL mode without layout bugs. Can evaluate Recharts/Visx in Phase 5 if interactive brush/zoom is needed.

## D010 — Radix UI Primitives (`radix-ui`) + Custom Glass Primitives

- **Decision:** Combine accessible Radix UI primitives (`Dialog`, `Tabs`, `Select`, `Tooltip`) with hand-crafted glassmorphism CSS surfaces and `class-variance-authority`.
- **Why:** Full keyboard navigation, focus trapping, and ARIA semantics out of the box while maintaining tight control over glass refraction, `@supports not (backdrop-filter)` fallbacks, and RTL mirroring.

## D011 — Demo Data Transparency

- **Decision:** All Phase 1 data lives in `apps/web/src/lib/mock/` and every screen displaying it renders an honest demo-data notice. No fabricated benchmark claims or real-world impact statistics are presented as fact.
- **Why:** Respects hackathon integrity rules and makes it crystal clear to judges what is mocked in Phase 1 vs. wired to Supabase and ONNX in later phases.

## D012 — Zero-Cost Icon & OG Asset Generation

- **Decision:** Hand-code brand SVGs and render PNG favicons, app icons, and the OG image with local tooling (`sharp` for icons, Playwright + embedded fonts for the OG image) instead of paid design tools.
- **Why:** Reproducible, license-clean, pixel-sharp exports directly inside the repository, with no network dependency.

## D013 — Self-Hosted Fonts (next/font/local)

- **Decision:** Commit the OFL woff2 files under `apps/web/src/fonts` and load them with `next/font/local` instead of `next/font/google`.
- **Why:** The first production build failed when `fonts.googleapis.com` timed out. Self-hosting makes builds deterministic offline, keeps CI green, and is still zero cost (SIL OFL 1.1 allows redistribution).

## D014 — Route Prefetch Off + Scoped Motion Runtime

- **Decision:** Set `prefetch={false}` on navigation and card links, lazy-load the command palette, and mount the Motion `LazyMotion` provider only on pages that animate `m` components.
- **Why:** Measured Lighthouse mobile performance went from **57 → 83** and TBT from **1180ms → 300ms**. Next.js prefetches every static route by default, which pulled all page chunks into the landing page. Motion is a design feature, not a need on every route.

## D015 — Honest Lighthouse Reporting

- **Decision:** Report the real mobile Lighthouse scores (Performance 83, Accessibility 100, Best Practices 100, SEO 100) rather than claiming the ≥90 performance target was met.
- **Why:** The remaining bottleneck is LCP/hydration under simulated slow 4G with 4× CPU throttling. `font-display: optional` was tested and produced no measurable gain, so it was reverted in favor of brand fidelity. The hackathon rules forbid inventing metrics.

## D016 — Public-read photo buckets (demo simplicity) with a privacy plan

- **Decision:** `report-photos` and `cleanup-photos` are public-read buckets; uploads are restricted to `<auth.uid()>/...` with 1.5 MB and WebP/JPEG limits. Privacy relies on client-side EXIF stripping, flag/hide and moderator tools.
- **Alternative considered:** private buckets with signed URLs (stronger privacy, but slower demo, no CDN caching, more moving parts).
- **Why:** For a 2-minute demo, public read keeps image loading instant and zero-cost. Revisit in Phase 6 together with face/plate blurring and a retention policy. Recorded in `docs/SECURITY.md`.

## D017 — RPC-only writes with SECURITY DEFINER

- **Decision:** Clients get no INSERT/UPDATE/DELETE grants on domain tables. Every mutation is an RPC with `SECURITY DEFINER`, `set search_path = ''` and fully qualified names. Internal helpers are revoked from `anon`/`authenticated`.
- **Why:** A single authorization surface that can be tested (pgTAP) and reasoned about, instead of trusting the client to send correct scores, counts or ownership.

## D018 — PostGIS geography(Point,4326) with GiST indexes

- **Decision:** Store site and report locations as `geography(Point,4326)` with GiST indexes and use `ST_DWithin`/`ST_Distance` for dedupe and radius search.
- **Why:** Meter-accurate distance on the sphere, index-backed nearest-first queries, and no projection bugs when the map arrives in Phase 4.

## D019 — Anonymous-first auth with an upgrade path

- **Decision:** Sign in anonymously on first visit (`signInAnonymously`), then upgrade to a permanent email account with `updateUser({email})` → `verifyOtp(type: 'email_change')` → `refreshSession()`.
- **Why:** Zero friction for citizens reporting waste; data survives when they choose to keep it. Verified in Supabase's official "Convert an anonymous user" guide. Anonymous accounts are not auto-deleted by Supabase, so Phase 6 should add a cleanup job.

## D020 — Static pages + client-side data fetching

- **Decision:** Keep marketing pages static; fetch dynamic data in the browser with TanStack Query against RLS-protected RPCs. Do not render per-user metadata in shared static HTML.
- **Why:** Supabase explicitly cautions that static rendering can cache user metadata across anonymous users. Client-only auth state avoids that class of bug while keeping pages fast and cacheable.

## D021 — Heuristics are versioned, centralized and tunable

- **Decision:** `severity-v1` and `priority-v1` live only in SQL, are recorded on each report/site, and their weights/thresholds are rows in `app_config`.
- **Why:** Judges and reviewers can see exactly why a site ranks where it does, and Phase 3 can replace one formula without touching the schema. These are documented assumptions, not validated science.

## D022 — Explicit demo seeder, never automatic

- **Decision:** ~60 demo sites come only from `pnpm seed:demo`, which needs `SUPABASE_SECRET_KEY` in the shell and sets `is_demo = true` on every row. `supabase db reset` never creates fake content.
- **Why:** The app must be honest by default and the public repo must never contain a key. A judge running a clean clone gets an empty database with honest empty states, not fake data.

## D023 — New Supabase API key names

- **Decision:** Use `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`) in the app and `SUPABASE_SECRET_KEY` (`sb_secret_...`) only in the developer shell. Legacy `anon`/`service_role` JWTs are not used.
- **Why:** Verified in the official API keys docs (December 2026): Supabase is deprecating the legacy keys in early 2027 and blocks secret keys in browsers.

## D024 — Backend end-to-end tests are opt-in

- **Decision:** The Playwright flow that submits a real report and proves Realtime runs only with `NADHIF_E2E_BACKEND=1` (and a local Supabase stack).
- **Why:** CI on free GitHub runners has no Supabase project or keys; keeping the test gated means CI stays green and honest while developers can run the full proof locally. Ran locally: 4 backend tests pass in both desktop and mobile projects.

## D025 — Unknown site IDs show a client not-found state (HTTP 200)

- **Decision:** `/sites/[id]` is a dynamic shell with client data fetching; an unknown id renders the localized "Site not found" state with HTTP 200.
- **Why:** Returning a real 404 would require a second server-side query and making the page fully dynamic per request. Documented as a Phase 2 tradeoff; revisit with server-side preflight in Phase 4.

## D026 — Detector: YOLOX-Nano (Apache-2.0), not Ultralytics YOLO (AGPL-3.0)

Comparison (accuracy numbers are **published by the authors**, not re-measured here):

| Candidate              | License        | Params | Published COCO mAP | ONNX                   | Browser feasibility            |
| ---------------------- | -------------- | -----: | -----------------: | ---------------------- | ------------------------------ |
| **YOLOX-Nano**         | **Apache-2.0** | 0.91 M |          25.8 @416 | Official export script | Excellent (small, fixed shape) |
| YOLO11n                | AGPL-3.0       |  2.6 M |               39.5 | Best tooling           | Excellent, but copyleft        |
| NanoDet-Plus-m         | Apache-2.0     |  1.2 M |               27.0 | Supported              | Good, less maintained          |
| SSDLite320-MobileNetV3 | BSD-3-Clause   |  3.4 M |                ~22 | Trivial                | Good, weak on small objects    |
| RT-DETR-R18            | Apache-2.0     |  ~20 M |                42+ | Possible               | Too large for the 15 MB target |

- **Decision:** YOLOX-Nano as the primary detector.
- **Why:** permissive license, tiny footprint, official ONNX path, anchor-free output that is simple to decode in JS. The higher-accuracy YOLO option is AGPL-3.0: strong copyleft with a network-use clause. What that means for a public repo and for exported weights is **genuinely debated**; Habib should double-check with a lawyer before shipping YOLO-based weights. I do not state a legal conclusion.

## D027 — Detection only (no instance segmentation)

- **Decision:** train a detector, not a segmentation model. Waste coverage = **union of box areas** (grid approximation), documented in `docs/SEVERITY.md`.
- **Why:** YOLOX-Nano is a detector; segmentation masks would multiply browser compute and model size for a severity score that is already heuristic. TACO masks stay unused. Revisit if masks become cheap enough in Phase 5.

## D028 — Taxonomy: 9 Nadhif classes, 6 trainable

- **Decision:** map all 60 TACO categories into 9 Nadhif classes; only classes with enough annotations are model outputs (`plastic`, `metal`, `cardboard`, `glass`, `cigarette`, `mixed`). `textile`, `organic`, `e_waste` are merged into `mixed`.
- **Why:** real counts from the official annotations: plastic 2,252, cigarette 667, mixed 563, metal 551, cardboard 497, glass 254, vs 7–8 for textile/organic and 2 for e-waste. Training classes with <20 examples produces misleading per-class metrics.

## D029 — NMS in JavaScript, not inside the ONNX graph

- **Decision:** the exported graph returns raw YOLOX predictions; decode and class-aware NMS run in the worker.
- **Why:** boxes stay editable (human-in-the-loop), thresholds stay tunable without re-exporting, and raw outputs can be compared for PyTorch↔ONNX parity.

## D030 — Single-threaded WASM and same-origin ORT assets

- **Decision:** `ort.env.wasm.numThreads = 1`; ORT `.wasm` files are copied from `node_modules` into `public/ort` by a script (gitignored).
- **Why:** multi-threaded WASM needs `crossOriginIsolated` (COOP/COEP), which can break third-party embeds; single-thread keeps deployment simple. Same-origin wasm avoids CDN and version-mismatch risks (the ORT docs require the JS glue and wasm to come from the same build).

## D031 — Cache API + sha256 model manifest

- **Decision:** `public/models/manifest.json` versions each ONNX file with its sha256, and the worker verifies + caches it in the Cache API.
- **Why:** no re-download on every visit (essential on unreliable connections), integrity against corrupted downloads, and a simple way to invalidate when a new model is published.

## D032 — Severity v1.1 with three-way parity and a precision policy

- **Decision:** finalize severity as `severity-v1.1` (union grid coverage + max confidence), with 6-decimal intermediate rounding and 2-decimal half-away final rounding.
- **Why:** the first shared fixture landed exactly on a half-cent boundary and float64 (TS) disagreed with numeric (SQL). The policy makes all three implementations deterministic and testable. Old reports keep their stored version and score.

## D033 — Local test set is never used for tuning

- **Decision:** Habib's 50–150 annotated photos are used once, after freezing, for the final external evaluation.
- **Why:** it is the only data from the real deployment domain; tuning on it would make the external metric meaningless.

## D034 — Editable detections and a manual fallback

- **Decision:** model output is a suggestion that can be removed, reclassified or extended by drawing boxes; if the model fails to load the user still submits manually. Edits set `reports.user_edited`.
- **Why:** a detector this small will be wrong sometimes, and a broken model download must never block a citizen report. The server still recomputes severity.

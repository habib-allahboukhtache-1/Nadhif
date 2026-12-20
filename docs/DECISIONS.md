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
- **Why:** Uniquely anchors the brand in the Arabic word *Nadhif* (نظيف) while remaining instantly readable as a location pin at 16px across languages. Hand-coded geometric SVG keeps bundle size under 1 KB and ensures crisp rendering on dark glass, light surfaces, and monochrome print.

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
- **Decision:** Hand-code brand SVGs and render PNG favicons, app icons, and the OG image using `sharp` directly from those SVGs (no paid design tools, no external stock imagery).
- **Why:** Reproducible, license-clean, pixel-sharp exports directly inside the repository.

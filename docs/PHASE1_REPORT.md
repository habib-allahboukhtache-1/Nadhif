# Phase 1 Report — Foundation, Design System, Brand & App Shell

**Project:** Nadhif (نظيف) · _Spot it. Pin it. Clear it._
**Hackathon:** Arbiter Hacks V1 — Rethinking Waste
**Repo:** https://github.com/habib-allahboukhtache-1/Nadhif
**Sub-phase:** P1 only (no backend, auth, real model, real map data or deployment)

---

## 1. What was built

### App shell

- Next.js **16.5.3** App Router, strict TypeScript, Tailwind CSS **v4.3.5** (CSS-first `@theme` tokens), `pnpm` workspace (`apps/web`, `ml/`, `supabase/`, `docs/`).
- `next-intl` **4.17.4** with prefix routing (`/en`, `/fr`, `/ar`) via Next 16's `src/proxy.ts` (the renamed `middleware.ts`).
- Full RTL: `dir="rtl"` + `lang="ar"` on `<html>`, IBM Plex Sans Arabic, and CSS logical properties everywhere (`ps/pe/ms/me/start/end`). The map is intentionally **not** mirrored because geography is not reading direction.
- Dark-first theme with a working light theme (`next-themes`), language switcher, theme toggle, keyboard command palette (`Ctrl/⌘ + K`), skip link, sticky header, mobile bottom tab bar with an elevated camera action.

### Pages (all with clearly labeled demo data)

| Route         | Content                                                                                                        |
| ------------- | -------------------------------------------------------------------------------------------------------------- |
| `/`           | Hero with faux map + floating glass detection panels, 3-step explainer, priority site cards, zero-cost strip   |
| `/map`        | Interactive faux map canvas, glass filter/list panel, priority ranking, selected-site overlay                  |
| `/report/new` | 3-step wizard: photo → mock detections (animated boxes + scan line) → details with validation                  |
| `/sites/[id]` | Photo, detection overlay, before/after comparison slider, severity ring, facts, claim action, cleanup timeline |
| `/impact`     | Animated stat tiles, custom SVG weekly chart, category breakdown, empty state for live metrics                 |
| `/about`      | Waste problem, how Nadhif works, how success will be measured, zero-cost architecture, roadmap                 |
| `/brand`      | 3 concepts, refined lockups in dark/light, 16–48px legibility, OG preview, exported file list                  |
| `/design`     | Living style guide: colors, 5-step severity ramp, 3 glass tiers, typography, every component                   |

### Brand

- **Concept A (Noon Pin)** selected: the bowl of the Arabic letter **ن** becomes a geometric map-pin cradle; the letter's dot floats as the pinned beacon.
- Delivered in `apps/web/public/brand/`: mark (dark/light/mono), horizontal, bilingual (Nadhif | نظيف) and stacked lockups, favicon SVG, 16/32px favicons, 180px Apple touch icon, 192/512px app icons, maskable 512px icon, and a 1200×630 OG image (rendered from HTML with real brand fonts).
- PNGs are generated reproducibly with `sharp` and Playwright scripts (`brand:export`, `brand:og`), no paid design tools.

### Design system

- Deep forest-obsidian canvas + luminous emerald accent, warm amber warning, coral severe, cool cyan info.
- One **5-step severity ramp** reused by rings, badges, map pins, detection labels, charts and the legend.
- Three glass elevations with 1px inner highlight, soft colored shadow, grain overlay, solid fallback when `backdrop-filter` is unsupported, and an animated aurora background that pauses when the tab is hidden and is static under `prefers-reduced-motion`.
- Components: GlassCard, SpotlightCard, Button (6 variants), Input/Textarea/Label, Select, Tabs, Dialog, Sheet, Tooltip, Toast, Badge/SeverityBadge/StatusBadge, Skeleton, EmptyState, ErrorState, Logo, SeverityRing, StatTile (count-up), BeforeAfterSlider, DetectionOverlay, StepTimeline, FauxMap, SiteScene, ImpactCharts, SiteCard, CommandPalette, MagneticCta, HeroMapPreview, MapExplorer, ReportWizard, ClaimButton.

### Quality & tooling

- ESLint (Next core-web-vitals + TS), Prettier, strict TS with `noUncheckedIndexedAccess`.
- Vitest + Testing Library (15 tests), Playwright smoke suite (24 tests across desktop 1440px and mobile 390px).
- GitHub Actions CI: format check, lint, typecheck, unit tests, production build.
- Security basics: no secrets, `.env.example`, security headers (`X-Content-Type-Options`, `X-Frame-Options`, Referrer-Policy, Permissions-Policy), no `dangerouslySetInnerHTML`.
- Languages: **en / fr / ar**; every French and Arabic string is listed for proofreading in [`I18N_REVIEW.md`](./I18N_REVIEW.md).

---

## 2. Important decisions (short version)

Full log in [`DECISIONS.md`](./DECISIONS.md).

1. **Monorepo + pnpm workspaces** so judges see UI, ML and DB in one public repo.
2. **Next.js 16 `proxy.ts`** for next-intl v4 locale routing (verified against the official docs, not memory).
3. **Tailwind v4 CSS-first tokens** in `globals.css` as the single source of truth.
4. **Client-side CV architecture** (Phase 3): ONNX Runtime Web + WASM/WebGPU = zero GPU cost, zero cold starts, photos stay on device.
5. **Free tiers verified December 2026**: Supabase Free ($0, pauses after a week idle), OpenFreeMap (MIT, keyless, no limits, OSM/OpenMapTiles attribution), Vercel Hobby ($0, hard caps).
6. **Noon Pin mark** because it ties the Arabic name to a universally readable location pin and stays legible at 16px.
7. **Self-hosted OFL fonts** committed under `src/fonts` so builds never depend on `fonts.googleapis.com` (the first build failed when Google Fonts timed out).
8. **No chart library**: custom SVG charts keep the bundle small and match the severity palette exactly.
9. **Demo data honesty**: all synthetic data lives in `lib/mock` and every screen showing it displays a "Demo data" label.

---

## 3. How to run

```bash
pnpm install
pnpm dev          # http://localhost:3000 → redirects to /en, /fr or /ar
```

Verification:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e     # requires the production server (playwright starts it)
pnpm --filter @nadhif/web screenshots   # writes docs/screenshots (needs `pnpm start`)
```

---

## 4. Verification results (real, measured)

| Check                              | Result                                     |
| ---------------------------------- | ------------------------------------------ |
| ESLint                             | Pass, 0 errors / 0 warnings                |
| TypeScript strict (`tsc --noEmit`) | Pass                                       |
| Vitest unit/component tests        | **15 passed** (3 files)                    |
| Playwright smoke tests             | **24 passed** (desktop + mobile)           |
| Production build                   | Pass, all 41 routes statically prerendered |
| Screenshots                        | 22 captured in `docs/screenshots/`         |

### Lighthouse (mobile, production build, `lighthouse@12.8.2`)

| Category           | Score              |
| ------------------ | ------------------ |
| **Performance**    | **83** (target 90) |
| **Accessibility**  | **100**            |
| **Best Practices** | **100**            |
| **SEO**            | **100**            |

Metrics: FCP 1.5s · LCP 3.6s · TBT 300ms · CLS **0** · Speed Index 2.0s · TTI 4.3s · total transfer ~451 KiB.

**Why performance is 83 and not 90:** the remaining cost is the LCP of the hero headline on Lighthouse's simulated slow 4G + 4× CPU, followed by hydration time. Already applied: disabled Next.js route prefetching (it was pulling every page chunk on the landing page), lazy-loaded the command palette (cmdk/Radix Dialog), scoped the Motion runtime to only the pages that animate, self-hosted fonts with Arabic and mono not preloaded, no charting library, and no server round-trips (fully static). Attempting `font-display: optional` produced no measurable LCP gain and was reverted to keep the brand typeface. Accessibility, Best Practices and SEO are at 100, CLS is 0, and real-world/local loads are substantially faster than the throttled lab simulation.

---

## 5. Known gaps

- **Real features are placeholders:** no Supabase, auth, uploads, real MapLibre tiles, ONNX model, or deployment yet (Phases 2–4).
- **Translations need native review:** French (B1/B2) and Arabic are carefully written but should be proofread by Habib; see `I18N_REVIEW.md`.
- **Standalone SVG lockups use live text:** they are editable vector sources; in-app lockups use the loaded brand fonts and the OG PNG is rendered with them. Rasterizing the lockup SVGs with embedded fonts is a possible polish item.
- **Lighthouse performance** is below the 90 goal, explained above.
- The Arabic font ships 4 weights (~175 KB); only the needed weight loads per page.

---

## 6. What I need from you for Phase 2

1. A **Supabase project** (free, no card) and `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `apps/web/.env.local` (never commit them).
2. Confirmation that **PostGIS** is enabled on that project (Database → Extensions).
3. Your preference for auth: anonymous-first reporting vs. magic-link accounts (I recommend anonymous reports + magic link for volunteers).
4. Proofreading of `docs/I18N_REVIEW.md` (especially French).
5. Later for Phase 3: which waste dataset you want to train on (we must verify its license first) and a Kaggle/Colab account for the free GPU.

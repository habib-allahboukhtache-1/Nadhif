/* eslint-disable @next/next/no-img-element -- brand SVGs are static hand-coded files in /public */
import { Check, Download } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Logo, LogoMark } from "@/components/brand/logo";
import { PageHeader } from "@/components/layout/page-header";
import { GlassCard } from "@/components/ui/glass-card";

const CONCEPTS = [
  { key: "conceptA", src: "/brand/concept-a-noon-pin.svg", selected: true },
  { key: "conceptB", src: "/brand/concept-b-viewfinder-pin.svg", selected: false },
  { key: "conceptC", src: "/brand/concept-c-spark-pin.svg", selected: false },
] as const;

const EXPORTS = [
  "nadhif-mark.svg",
  "nadhif-mark-light.svg",
  "nadhif-mark-mono-dark.svg",
  "nadhif-mark-mono-light.svg",
  "nadhif-lockup-horizontal.svg",
  "nadhif-lockup-bilingual.svg",
  "nadhif-lockup-stacked.svg",
  "favicon.svg",
  "favicon-16.png",
  "favicon-32.png",
  "apple-touch-icon.png",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "og-image.svg",
  "og-image.png",
];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "brandPage" });
  return { title: t("title") };
}

export default async function BrandPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const tb = await getTranslations("brandPage");

  return (
    <div className="space-y-12">
      <PageHeader title={tb("title")} subtitle={tb("subtitle")} />

      {/* Concepts */}
      <section aria-labelledby="concepts" className="space-y-4">
        <h2 id="concepts" className="font-display text-xl font-bold text-foreground">
          {tb("conceptsTitle")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {CONCEPTS.map((concept) => (
            <GlassCard key={concept.key} elevation={1} className="flex flex-col gap-3 p-5">
              <div className="flex items-start justify-between">
                <img src={concept.src} alt="" width={64} height={64} className="size-16" />
                {concept.selected ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-accent">
                    <Check aria-hidden="true" className="size-3" />A
                  </span>
                ) : null}
              </div>
              <h3 className="font-display text-sm font-semibold text-foreground">
                {tb(concept.key)}
              </h3>
              <p className="text-xs leading-relaxed text-foreground-muted">
                {tb(
                  concept.key === "conceptA"
                    ? "conceptADesc"
                    : concept.key === "conceptB"
                      ? "conceptBDesc"
                      : "conceptCDesc",
                )}
              </p>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* Refined lockups */}
      <section aria-labelledby="refined" className="space-y-4">
        <h2 id="refined" className="font-display text-xl font-bold text-foreground">
          {tb("refinedTitle")}
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[#070d0b] p-8">
            <p className="mb-6 font-mono text-[10px] uppercase tracking-wider text-[#849d91]">
              Dark
            </p>
            <div className="grid grid-cols-2 items-center justify-items-center gap-8">
              <LogoMark size="xl" tone="dark" />
              <Logo variant="horizontal" size="lg" tone="dark" />
              <Logo variant="bilingual" size="lg" tone="dark" arabicName={t("brand.arabicName")} />
              <Logo
                variant="stacked"
                tone="dark"
                arabicName={t("brand.arabicName")}
                tagline={t("brand.tagline")}
              />
            </div>
          </div>
          <div className="rounded-2xl border border-black/10 bg-[#f2f7f4] p-8">
            <p className="mb-6 font-mono text-[10px] uppercase tracking-wider text-[#526e62]">
              Light
            </p>
            <div className="grid grid-cols-2 items-center justify-items-center gap-8">
              <LogoMark size="xl" tone="light" />
              <Logo variant="horizontal" size="lg" tone="light" />
              <Logo variant="bilingual" size="lg" tone="light" arabicName={t("brand.arabicName")} />
              <Logo
                variant="stacked"
                tone="light"
                arabicName={t("brand.arabicName")}
                tagline={t("brand.tagline")}
              />
            </div>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3 text-xs text-foreground-muted">
          <p>{tb("lockupHorizontal")}</p>
          <p>{tb("lockupBilingual")}</p>
          <p>{tb("lockupStacked")}</p>
        </div>
      </section>

      {/* Legibility */}
      <section aria-labelledby="legibility" className="space-y-4">
        <h2 id="legibility" className="font-display text-xl font-bold text-foreground">
          {tb("legibilityTitle")}
        </h2>
        <GlassCard elevation={1} className="flex flex-wrap items-center gap-8 p-6">
          {[16, 24, 32, 48].map((size) => (
            <div key={size} className="flex flex-col items-center gap-2">
              <span className="flex size-20 items-center justify-center rounded-xl bg-[#070d0b]">
                <img
                  src="/brand/nadhif-mark.svg"
                  alt=""
                  width={size}
                  height={size}
                  style={{ width: size, height: size }}
                />
              </span>
              <span className="font-mono text-[10px] text-foreground-muted">{size}px</span>
            </div>
          ))}
          {[16, 24, 32, 48].map((size) => (
            <div key={`light-${size}`} className="flex flex-col items-center gap-2">
              <span className="flex size-20 items-center justify-center rounded-xl bg-[#f2f7f4]">
                <img
                  src="/brand/nadhif-mark-light.svg"
                  alt=""
                  width={size}
                  height={size}
                  style={{ width: size, height: size }}
                />
              </span>
              <span className="font-mono text-[10px] text-foreground-muted">{size}px</span>
            </div>
          ))}
        </GlassCard>
      </section>

      {/* OG preview */}
      <section aria-labelledby="og" className="space-y-4">
        <h2 id="og" className="font-display text-xl font-bold text-foreground">
          {tb("ogTitle")}
        </h2>
        <GlassCard elevation={1} className="overflow-hidden p-2">
          <img
            src="/brand/og-image.png"
            alt="Nadhif OpenGraph preview"
            width={1200}
            height={630}
            className="w-full rounded-lg"
          />
        </GlassCard>
      </section>

      {/* Exports */}
      <section aria-labelledby="exports" className="space-y-4">
        <h2
          id="exports"
          className="flex items-center gap-2 font-display text-xl font-bold text-foreground"
        >
          <Download aria-hidden="true" className="size-4 text-accent" />
          {tb("downloadsTitle")}
        </h2>
        <GlassCard elevation={1} className="p-5">
          <ul className="grid grid-cols-1 gap-x-6 gap-y-1.5 font-mono text-[11px] text-foreground-muted sm:grid-cols-2 lg:grid-cols-3">
            {EXPORTS.map((file) => (
              <li key={file} className="truncate">
                {file}
              </li>
            ))}
          </ul>
        </GlassCard>
      </section>
    </div>
  );
}

import { Cpu, Leaf, MapPinned, ArrowRight, Camera, ScanLine, Sparkles } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { DemoBanner } from "@/components/layout/demo-banner";
import { HeroMapPreview } from "@/components/nadhif/hero-map-preview";
import { MagneticCta } from "@/components/nadhif/magnetic-cta";
import { SiteCard } from "@/components/nadhif/site-card";
import { DEMO_SITES } from "@/lib/mock/sites";

export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();

  const steps = [
    { key: "step1", icon: Camera },
    { key: "step2", icon: MapPinned },
    { key: "step3", icon: Sparkles },
  ] as const;

  return (
    <div className="space-y-20 sm:space-y-28">
      {/* Hero */}
      <section className="grid items-center gap-12 pt-2 lg:grid-cols-[1.02fr_1fr] lg:gap-8 lg:pt-6">
        <div className="space-y-6">
          <DemoBanner />
          <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight text-balance text-foreground sm:text-5xl xl:text-[3.6rem]">
            {t("landing.heroTitle")}
          </h1>
          <p className="max-w-lg text-base leading-relaxed text-foreground-muted">
            {t("landing.heroSubtitle")}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <MagneticCta>
              <Button asChild size="lg">
                <Link href="/report/new">
                  <Camera aria-hidden="true" />
                  {t("landing.ctaReport")}
                </Link>
              </Button>
            </MagneticCta>
            <Button asChild size="lg" variant="secondary">
              <Link href="/map">
                {t("landing.ctaMap")}
                <ArrowRight aria-hidden="true" className="rtl:rotate-180" />
              </Link>
            </Button>
          </div>
          <p className="text-xs text-foreground-muted">{t("landing.heroCaption")}</p>
        </div>
        <HeroMapPreview />
      </section>

      {/* How it works */}
      <section aria-labelledby="how-title" className="space-y-8">
        <div className="max-w-xl space-y-3">
          <h2
            id="how-title"
            className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            {t("landing.howTitle")}
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <SpotlightCard key={step.key} elevation={1} className="p-6">
                <div className="flex items-center justify-between">
                  <span className="flex size-10 items-center justify-center rounded-full bg-[var(--accent-soft)] text-accent">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <span className="font-mono text-xs tabular-nums text-foreground-muted">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-foreground">
                  {t(`landing.${step.key}Title`)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
                  {t(`landing.${step.key}Body`)}
                </p>
              </SpotlightCard>
            );
          })}
        </div>
      </section>

      {/* Featured sites */}
      <section aria-labelledby="featured-title" className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-2">
            <h2
              id="featured-title"
              className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              {t("landing.featuredTitle")}
            </h2>
            <p className="max-w-xl text-sm text-foreground-muted">
              {t("landing.featuredSubtitle")}
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/map">
              {t("landing.viewAll")}
              <ArrowRight aria-hidden="true" className="rtl:rotate-180" />
            </Link>
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_SITES.slice(0, 3).map((site) => (
            <SiteCard key={site.id} site={site} />
          ))}
        </div>
      </section>

      {/* Zero-cost strip */}
      <section aria-labelledby="cost-title">
        <SpotlightCard
          elevation={2}
          className="flex flex-col gap-6 p-7 sm:flex-row sm:items-center sm:justify-between sm:p-9"
        >
          <div className="max-w-xl space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-accent">
              <Leaf aria-hidden="true" className="size-3" />
              $0
            </span>
            <h2
              id="cost-title"
              className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl"
            >
              {t("landing.zeroCostTitle")}
            </h2>
            <p className="text-sm leading-relaxed text-foreground-muted">
              {t("landing.zeroCostBody")}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-foreground-muted">
            <Cpu aria-hidden="true" className="size-8 text-accent" />
            <ScanLine aria-hidden="true" className="size-8 text-info" />
            <MapPinned aria-hidden="true" className="size-8 text-warning" />
          </div>
        </SpotlightCard>
      </section>
    </div>
  );
}

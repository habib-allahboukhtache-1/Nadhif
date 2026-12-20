import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { MotionProvider } from "@/components/providers/motion-provider";
import { GlassCard } from "@/components/ui/glass-card";
import { Skeleton } from "@/components/ui/skeleton";
import { DesignShowcase } from "@/components/design/design-showcase";

const COLOR_TOKENS = [
  { name: "accent", value: "var(--accent)", label: "Signature emerald" },
  { name: "info", value: "var(--info)", label: "Info cyan" },
  { name: "warning", value: "var(--warning)", label: "Warning amber" },
  { name: "severe", value: "var(--severe)", label: "Severe coral" },
  { name: "foreground", value: "var(--fg-primary)", label: "Foreground" },
  { name: "muted", value: "var(--fg-muted)", label: "Muted text" },
  { name: "canvas", value: "var(--bg-canvas)", label: "Canvas" },
];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "designPage" });
  return { title: t("title") };
}

export default async function DesignPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();

  return (
    <div className="space-y-10">
      <PageHeader title={t("designPage.title")} subtitle={t("designPage.subtitle")} />

      {/* Color tokens */}
      <section aria-labelledby="colors" className="space-y-4">
        <h2 id="colors" className="font-display text-xl font-bold text-foreground">
          {t("designPage.colorsTitle")}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {COLOR_TOKENS.map((token) => (
            <div key={token.name} className="space-y-2">
              <div
                className="h-20 rounded-lg border border-[var(--border-subtle)]"
                style={{ backgroundColor: token.value }}
              />
              <div>
                <p className="font-mono text-[11px] text-foreground">{token.name}</p>
                <p className="text-[10px] text-foreground-muted">{token.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Severity scale */}
      <section aria-labelledby="severity" className="space-y-4">
        <h2 id="severity" className="font-display text-xl font-bold text-foreground">
          {t("designPage.severityTitle")}
        </h2>
        <div
          className="h-3 w-full rounded-full"
          style={{ backgroundImage: "var(--severity-gradient)" }}
        />
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((level) => (
            <div key={level} className="rounded-lg bg-[var(--glass-1-bg)] p-3 text-center">
              <span
                aria-hidden="true"
                className="mx-auto block size-3 rounded-full"
                style={{ backgroundColor: `var(--severity-${level})` }}
              />
              <p className="mt-2 font-mono text-[10px] text-foreground-muted">{level}</p>
              <p className="text-[10px] text-foreground-secondary">
                {t(`severity.${level as 1 | 2 | 3 | 4 | 5}`)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Glass tiers */}
      <section aria-labelledby="glass" className="space-y-4">
        <h2 id="glass" className="font-display text-xl font-bold text-foreground">
          {t("designPage.glassTitle")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {([1, 2, 3] as const).map((level) => (
            <GlassCard key={level} elevation={level} className="min-h-28 p-5">
              <p className="font-mono text-[11px] text-accent">glass-{level}</p>
              <p className="mt-2 text-xs leading-relaxed text-foreground-muted">
                {t(`designPage.glass${level}`)}
              </p>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* Typography */}
      <section aria-labelledby="type" className="space-y-4">
        <h2 id="type" className="font-display text-xl font-bold text-foreground">
          {t("designPage.typeTitle")}
        </h2>
        <GlassCard elevation={1} className="space-y-5 p-6">
          <div>
            <p className="text-[10px] font-mono text-foreground-muted">
              Bricolage Grotesque · display
            </p>
            <p className="font-display text-3xl font-bold tracking-tight text-foreground">
              {t("landing.heroTitle")}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-mono text-foreground-muted">Plus Jakarta Sans · body</p>
            <p className="max-w-2xl text-sm leading-relaxed text-foreground-secondary">
              {t("landing.heroSubtitle")}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-6">
            <div>
              <p className="text-[10px] font-mono text-foreground-muted">
                JetBrains Mono · tabular
              </p>
              <p className="font-mono text-lg tabular-nums text-foreground">
                36.7538°N, 3.0588°E · 92/100
              </p>
            </div>
            <div>
              <p className="text-[10px] font-mono text-foreground-muted">IBM Plex Sans Arabic</p>
              <p lang="ar" dir="rtl" className="font-arabic text-2xl font-semibold text-foreground">
                نظيف · التقطها. ثبّتها. نظّفها.
              </p>
            </div>
          </div>
        </GlassCard>
      </section>

      {/* Live component showcase */}
      <section aria-labelledby="components" className="space-y-4">
        <h2 id="components" className="font-display text-xl font-bold text-foreground">
          {t("designPage.domainTitle")}
        </h2>
        <MotionProvider>
          <DesignShowcase />
        </MotionProvider>
      </section>

      {/* Skeleton state */}
      <section aria-labelledby="skeleton" className="space-y-4">
        <h2 id="skeleton" className="font-display text-xl font-bold text-foreground">
          {t("designPage.statesTitle")}
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="glass-1 space-y-3 rounded-xl p-4">
              <Skeleton className="h-24 w-full rounded-lg" />
              <Skeleton className="h-3 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

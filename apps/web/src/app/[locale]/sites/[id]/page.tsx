import { ArrowLeft, Clock3, MapPin, Ruler, Tag } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatCoords } from "@/lib/utils";
import { DEMO_SITES, getDemoSiteById } from "@/lib/mock/sites";
import { DemoBanner } from "@/components/layout/demo-banner";
import { MotionProvider } from "@/components/providers/motion-provider";
import { SeverityBadge, StatusBadge } from "@/components/ui/badge";
import { GlassCard } from "@/components/ui/glass-card";
import { BeforeAfterSlider } from "@/components/nadhif/before-after-slider";
import { ClaimButton } from "@/components/nadhif/claim-button";
import { DetectionOverlay } from "@/components/nadhif/detection-overlay";
import { SeverityRing } from "@/components/nadhif/severity-ring";
import { SiteScene } from "@/components/nadhif/site-scene";
import { StepTimeline } from "@/components/nadhif/step-timeline";

type PageParams = Promise<{ locale: string; id: string }>;

export function generateStaticParams() {
  return DEMO_SITES.map((site) => ({ id: site.id }));
}

export async function generateMetadata({ params }: { params: PageParams }): Promise<Metadata> {
  const { locale, id } = await params;
  const site = getDemoSiteById(id);
  if (!site) return {};
  const t = await getTranslations({ locale });
  return { title: t(`sites.${site.titleKey}`) };
}

export default async function SiteDetailPage({ params }: { params: PageParams }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const site = getDemoSiteById(id);
  if (!site) notFound();
  const t = await getTranslations();

  const categoryLabels = Object.fromEntries(
    ["plastic", "construction", "household", "metal", "organic", "mixed"].map((key) => [
      key,
      t(`categories.${key}`),
    ]),
  );

  const facts = [
    { icon: Ruler, label: t("detail.volume"), value: `${site.estimatedVolumeM3} m³` },
    {
      icon: Tag,
      label: t("detail.category"),
      value: categoryLabels[site.primaryCategory] ?? site.primaryCategory,
    },
    { icon: MapPin, label: t("detail.coordinates"), value: formatCoords(site.lat, site.lng) },
    { icon: Clock3, label: t("detail.reportedAt"), value: site.reportedAt.slice(0, 10) },
  ];

  return (
    <MotionProvider>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/map"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted transition-colors hover:text-accent"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5 rtl:rotate-180" />
            {t("detail.backToMap")}
          </Link>
          <DemoBanner />
        </div>

        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--glass-1-bg)] px-2.5 py-0.5 font-mono text-[11px] text-foreground-muted">
              {site.code}
            </span>
            <StatusBadge status={site.status} label={t(`status.${site.status}`)} />
            <SeverityBadge level={site.severity} label={t(`severity.${site.severity}`)} />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-balance text-foreground sm:text-3xl">
            {t(`sites.${site.titleKey}`)}
          </h1>
          <p className="inline-flex items-center gap-1.5 text-sm text-foreground-muted">
            <MapPin aria-hidden="true" className="size-4" />
            {site.area}
          </p>
        </header>

        <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
          <div className="space-y-5">
            <GlassCard elevation={1} className="overflow-hidden p-1.5">
              <div className="relative aspect-[16/10] overflow-hidden rounded-lg">
                <SiteScene
                  variant={site.sceneVariant}
                  cleaned={site.status === "cleaned"}
                  label={`${t(`sites.${site.titleKey}`)} (demo illustration)`}
                />
              </div>
              <p className="px-2 pb-1 pt-2 text-[10px] text-foreground-muted">{t("demo.banner")}</p>
            </GlassCard>

            <GlassCard elevation={1} className="space-y-3 p-4">
              <h2 className="font-display text-sm font-semibold text-foreground">
                {t("detail.detectionsTitle")}
              </h2>
              <DetectionOverlay
                detections={site.detections}
                categoryLabels={categoryLabels}
                className="aspect-[16/10] border border-[var(--border-subtle)]"
              >
                <SiteScene
                  variant={site.sceneVariant}
                  label={`${t("detail.detectionsTitle")} (demo illustration)`}
                />
              </DetectionOverlay>
            </GlassCard>

            <GlassCard elevation={1} className="space-y-3 p-4">
              <h2 className="font-display text-sm font-semibold text-foreground">
                {t("detail.compareTitle")}
              </h2>
              <BeforeAfterSlider
                beforeLabel={t("detail.beforeLabel")}
                afterLabel={t("detail.afterLabel")}
                hint={t("detail.compareHint")}
                before={
                  <SiteScene
                    variant={site.sceneVariant}
                    label={`${t("detail.beforeLabel")} (demo illustration)`}
                  />
                }
                after={
                  <SiteScene
                    variant={site.sceneVariant}
                    cleaned
                    label={`${t("detail.afterLabel")} (demo illustration)`}
                  />
                }
              />
            </GlassCard>

            <GlassCard elevation={1} className="space-y-4 p-4">
              <h2 className="font-display text-sm font-semibold text-foreground">
                {t("detail.timelineTitle")}
              </h2>
              <StepTimeline
                timeline={site.timeline}
                locale={locale}
                statusLabels={{
                  reported: t("status.reported"),
                  verified: t("status.verified"),
                  claimed: t("status.claimed"),
                  cleaned: t("status.cleaned"),
                }}
                pendingLabel={t("detail.pending")}
              />
            </GlassCard>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <GlassCard elevation={2} className="space-y-5 p-5">
              <div className="flex items-center justify-center">
                <SeverityRing
                  level={site.severity}
                  score={site.priorityScore}
                  size={128}
                  strokeWidth={9}
                  label={t("detail.priorityScore")}
                />
              </div>
              <dl className="space-y-3">
                {facts.map((fact) => {
                  const Icon = fact.icon;
                  return (
                    <div key={fact.label} className="flex items-center gap-3 text-xs">
                      <span className="flex size-7 items-center justify-center rounded-full bg-[var(--glass-1-bg)] text-foreground-muted">
                        <Icon aria-hidden="true" className="size-3.5" />
                      </span>
                      <dt className="text-foreground-muted">{fact.label}</dt>
                      <dd className="ms-auto font-mono text-[11px] tabular-nums text-foreground-secondary">
                        {fact.value}
                      </dd>
                    </div>
                  );
                })}
              </dl>
              <ClaimButton
                cta={t("detail.claimCta")}
                claimed={t("detail.claimedCta")}
                toastTitle={t("detail.claimToastTitle")}
                toastBody={t("detail.claimToastBody")}
              />
            </GlassCard>
          </aside>
        </div>
      </div>
    </MotionProvider>
  );
}

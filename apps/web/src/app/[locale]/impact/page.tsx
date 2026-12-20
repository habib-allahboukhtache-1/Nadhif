import { ChartColumn, MapPin, Timer, Users } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DemoBanner } from "@/components/layout/demo-banner";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { GlassCard } from "@/components/ui/glass-card";
import { CategoryBreakdownChart, WeeklyActivityChart } from "@/components/nadhif/impact-charts";
import { StatTile } from "@/components/nadhif/stat-tile";
import {
  DEMO_CATEGORY_BREAKDOWN,
  DEMO_IMPACT_SUMMARY,
  DEMO_WEEKLY_ACTIVITY,
} from "@/lib/mock/impact";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "impact" });
  return { title: t("title") };
}

export default async function ImpactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();

  const categoryLabels = Object.fromEntries(
    ["plastic", "construction", "household", "metal", "organic", "mixed"].map((key) => [
      key,
      t(`categories.${key}`),
    ]),
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title={t("impact.title")}
        subtitle={t("impact.subtitle")}
        badge={<DemoBanner />}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label={t("impact.reports")}
          value={DEMO_IMPACT_SUMMARY.demoReports}
          icon={<MapPin className="size-4" />}
          accent="var(--info)"
        />
        <StatTile
          label={t("impact.cleared")}
          value={DEMO_IMPACT_SUMMARY.demoCleared}
          icon={<ChartColumn className="size-4" />}
          accent="var(--accent)"
        />
        <StatTile
          label={t("impact.volume")}
          value={DEMO_IMPACT_SUMMARY.demoVolumeM3}
          icon={<Timer className="size-4" />}
          accent="var(--warning)"
        />
        <StatTile
          label={t("impact.volunteers")}
          value={DEMO_IMPACT_SUMMARY.demoVolunteers}
          icon={<Users className="size-4" />}
          accent="var(--severity-4)"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <GlassCard elevation={1} className="p-5">
          <WeeklyActivityChart
            points={DEMO_WEEKLY_ACTIVITY}
            title={t("impact.weeklyTitle")}
            reportedLabel={t("impact.weeklyLegendReported")}
            clearedLabel={t("impact.weeklyLegendCleared")}
            reportedLegend={t("impact.weeklyLegendReported")}
            clearedLegend={t("impact.weeklyLegendCleared")}
          />
        </GlassCard>
        <GlassCard elevation={1} className="p-5">
          <CategoryBreakdownChart
            rows={DEMO_CATEGORY_BREAKDOWN}
            title={t("impact.categoryTitle")}
            categoryLabels={categoryLabels}
          />
        </GlassCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <GlassCard elevation={1} className="flex items-center gap-4 p-5">
          <span className="flex size-11 items-center justify-center rounded-full bg-[var(--accent-soft)] text-accent">
            <Timer aria-hidden="true" className="size-5" />
          </span>
          <div>
            <p className="text-xs text-foreground-muted">{t("impact.medianClear")}</p>
            <p className="font-display text-2xl font-bold text-foreground tabular-nums">
              {DEMO_IMPACT_SUMMARY.medianClearHours}
              <span className="ms-1 text-sm font-medium text-foreground-muted">
                {t("impact.hours")}
              </span>
            </p>
          </div>
        </GlassCard>
        <EmptyState title={t("impact.emptyTitle")} description={t("impact.emptyBody")} />
      </div>

      <p className="text-center text-[11px] leading-relaxed text-foreground-muted">
        {t("impact.methodology")}
      </p>
    </div>
  );
}

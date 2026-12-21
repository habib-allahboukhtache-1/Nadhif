"use client";

import { ChartColumn, MapPin, Timer, TriangleAlert, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";
import { useImpactStats } from "@/lib/data/use-impact";
import { localizedClassLabel, useWasteClasses } from "@/lib/data/use-waste-classes";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { GlassCard } from "@/components/ui/glass-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CategoryBreakdownChart, WeeklyActivityChart } from "./impact-charts";
import { StatTile } from "./stat-tile";

export function ImpactDashboard() {
  const t = useTranslations();
  const locale = useLocale();
  const [includeDemo, setIncludeDemo] = React.useState(false);
  const { data, isLoading, isError, refetch } = useImpactStats(includeDemo);
  const { data: wasteClasses } = useWasteClasses();

  if (isLoading) {
    return (
      <div className="space-y-4" aria-label={t("common.loading")}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-28 rounded-xl" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorState
        title={t("errors.genericTitle")}
        description={t("errors.genericBody")}
        retryLabel={t("errors.retry")}
        onRetry={() => void refetch()}
      />
    );
  }

  const hasWeekly = data.weekly.some((point) => point.reported > 0 || point.cleaned > 0);
  const classRows = Object.entries(data.by_class)
    .map(([slug, count]) => {
      const wasteClass = wasteClasses?.find((entry) => entry.slug === slug);
      return { label: localizedClassLabel(wasteClass, locale, slug), count };
    })
    .sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs defaultValue="real" onValueChange={(value) => setIncludeDemo(value === "demo")}>
          <TabsList aria-label={t("impact.dataSource")}>
            <TabsTrigger value="real">{t("impact.realTab")}</TabsTrigger>
            <TabsTrigger value="demo">{t("impact.demoTab")}</TabsTrigger>
          </TabsList>
        </Tabs>
        {includeDemo ? (
          <span className="rounded-full bg-[var(--warning-soft)] px-3 py-1 text-[11px] font-semibold text-warning">
            {t("demo.badge")}
          </span>
        ) : (
          <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-accent">
            {t("impact.liveData")}
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label={t("impact.reports")}
          value={data.total_reports}
          icon={<MapPin className="size-4" />}
          accent="var(--info)"
        />
        <StatTile
          label={t("impact.cleared")}
          value={data.cleaned_count}
          icon={<ChartColumn className="size-4" />}
          accent="var(--accent)"
        />
        <StatTile
          label={t("impact.sitesTotal")}
          value={data.sites_total}
          icon={<Users className="size-4" />}
          accent="var(--warning)"
        />
        <GlassCard elevation={1} className="p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-medium text-foreground-muted">{t("impact.medianClear")}</p>
            <Timer aria-hidden="true" className="size-4 text-severity-4" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold tracking-tight text-foreground tabular-nums">
            {data.median_hours_to_clean === null ? "—" : data.median_hours_to_clean}
            {data.median_hours_to_clean === null ? null : (
              <span className="ms-1 text-base font-medium text-foreground-muted">
                {t("impact.hours")}
              </span>
            )}
          </p>
          {data.median_hours_to_clean === null ? (
            <p className="mt-1 text-[11px] text-foreground-muted">{t("impact.noDataYet")}</p>
          ) : null}
        </GlassCard>
      </div>

      <GlassCard elevation={1} className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-[var(--warning-soft)] text-warning">
            <TriangleAlert aria-hidden="true" className="size-5" />
          </span>
          <div>
            <p className="text-xs text-foreground-muted">{t("impact.estimatedKg")}</p>
            <p className="font-display text-xl font-bold text-foreground tabular-nums">
              {data.estimated_kg === null ? "—" : `${data.estimated_kg} kg`}
            </p>
          </div>
        </div>
        <p className="max-w-sm text-[10px] leading-relaxed text-foreground-muted">
          {t("impact.estimatedKgNote")}
        </p>
      </GlassCard>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <GlassCard elevation={1} className="p-5">
          {hasWeekly ? (
            <WeeklyActivityChart
              points={data.weekly}
              title={t("impact.weeklyTitle")}
              reportedLabel={t("impact.weeklyLegendReported")}
              clearedLabel={t("impact.weeklyLegendCleared")}
              reportedLegend={t("impact.weeklyLegendReported")}
              clearedLegend={t("impact.weeklyLegendCleared")}
            />
          ) : (
            <EmptyState title={t("impact.noWeeklyTitle")} description={t("impact.noWeeklyBody")} />
          )}
        </GlassCard>
        <GlassCard elevation={1} className="p-5">
          {classRows.length > 0 ? (
            <CategoryBreakdownChart
              rows={classRows.map((row) => ({ ...row, color: "var(--accent)" }))}
              title={t("impact.categoryTitle")}
            />
          ) : (
            <EmptyState
              title={t("impact.noCategoryTitle")}
              description={t("impact.noCategoryBody")}
            />
          )}
        </GlassCard>
      </div>

      <p className="text-center text-[11px] leading-relaxed text-foreground-muted">
        {t("impact.methodology")}
      </p>
    </div>
  );
}

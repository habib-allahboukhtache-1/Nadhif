"use client";

import { ArrowRight, MapPin, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { Link } from "@/i18n/navigation";
import { DEMO_BBOX, useSitesInBbox, type SiteStatus } from "@/lib/data/use-sites";
import { supabaseEnv } from "@/lib/supabase/env";
import type { SeverityLevel } from "@/lib/types";
import { SeverityBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { GlassCard } from "@/components/ui/glass-card";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { FauxMap, type FauxMapPin } from "./faux-map";

const STATUSES: SiteStatus[] = ["reported", "verified", "claimed", "cleaned", "rejected"];

const toX = (lng: number) =>
  Math.min(
    97,
    Math.max(3, ((lng - DEMO_BBOX.minLng) / (DEMO_BBOX.maxLng - DEMO_BBOX.minLng)) * 100),
  );
const toY = (lat: number) =>
  Math.min(
    97,
    Math.max(3, ((DEMO_BBOX.maxLat - lat) / (DEMO_BBOX.maxLat - DEMO_BBOX.minLat)) * 100),
  );

export function MapExplorer() {
  const t = useTranslations();
  const [status, setStatus] = React.useState<"all" | SiteStatus>("all");
  const [minSeverity, setMinSeverity] = React.useState(1);
  const [selectedId, setSelectedId] = React.useState<string | undefined>();

  const { data, isLoading, isError, refetch } = useSitesInBbox({
    status: status === "all" ? null : status,
    severityMin: minSeverity,
  });

  const pins: FauxMapPin[] = (data ?? []).map((site) => ({
    id: site.id,
    x: toX(site.lng),
    y: toY(site.lat),
    severity: site.severity_level as SeverityLevel,
    label: `${site.status} · ${t("severity.label")} ${site.severity_level}/5`,
  }));

  const selected = data?.find((site) => site.id === selectedId) ?? data?.[0];
  const hasFilters = status !== "all" || minSeverity > 1;
  const hasDemoRows = (data ?? []).some((site) => site.is_demo);

  function resetFilters() {
    setStatus("all");
    setMinSeverity(1);
  }

  if (!supabaseEnv.configured) {
    return (
      <EmptyState
        title={t("backend.notConfiguredTitle")}
        description={t("backend.notConfiguredBody")}
        action={
          <Button asChild variant="secondary" size="sm">
            <Link prefetch={false} href="/about">
              {t("nav.about")}
            </Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      {/* Controls + ranked list */}
      <GlassCard
        elevation={2}
        className="order-2 flex flex-col gap-4 p-4 lg:order-1 lg:max-h-[640px]"
      >
        <div className="grid grid-cols-2 gap-2">
          <Select
            aria-label={t("map.filterStatus")}
            value={status}
            onChange={(event) => setStatus(event.target.value as "all" | SiteStatus)}
          >
            <option value="all">{t("map.filterAll")}</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {t(`status.${value}`)}
              </option>
            ))}
          </Select>
          <Select
            aria-label={t("map.filterSeverity")}
            value={minSeverity}
            onChange={(event) => setMinSeverity(Number(event.target.value))}
          >
            {[1, 2, 3, 4, 5].map((level) => (
              <option key={level} value={level}>
                {`${level}+ · ${t(`severity.${level as 1 | 2 | 3 | 4 | 5}`)}`}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold tracking-wide text-foreground-secondary">
            {t("map.listTitle")}
            <span className="ms-1.5 font-mono text-[10px] font-normal text-foreground-muted">
              ({data?.length ?? 0})
            </span>
          </h2>
          <div className="flex items-center gap-1.5">
            {hasDemoRows ? (
              <span className="rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-[10px] font-semibold text-warning">
                {t("demo.badge")}
              </span>
            ) : null}
            {hasFilters ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-7 px-2 text-[11px]"
              >
                <RotateCcw aria-hidden="true" className="size-3" />
                {t("map.resetFilters")}
              </Button>
            ) : null}
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-2" aria-label={t("common.loading")}>
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="space-y-2 rounded-lg p-3">
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            title={t("errors.genericTitle")}
            description={t("errors.genericBody")}
            retryLabel={t("errors.retry")}
            onRetry={() => void refetch()}
          />
        ) : (data?.length ?? 0) === 0 ? (
          <EmptyState
            title={t("map.emptyTitle")}
            description={t("map.emptyBody")}
            action={
              hasFilters ? (
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  {t("map.resetFilters")}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul
            className="flex flex-col gap-1.5 overflow-y-auto pe-1 lg:min-h-0 lg:flex-1"
            aria-label={t("map.listTitle")}
          >
            {(data ?? []).map((site) => {
              const active = selected?.id === site.id;
              return (
                <li key={site.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(site.id)}
                    aria-pressed={active}
                    className={`w-full rounded-lg border p-3 text-start transition-colors duration-200 focus-visible:outline-none ${
                      active
                        ? "border-accent/50 bg-[var(--accent-soft)]"
                        : "border-transparent bg-[var(--glass-1-bg)] hover:border-[var(--border-subtle)]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: `var(--severity-${site.severity_level})` }}
                      />
                      <span className="truncate font-mono text-[11px] font-semibold text-foreground">
                        NDH-{site.id.slice(0, 6).toUpperCase()}
                      </span>
                      {site.is_demo ? (
                        <span className="rounded-full bg-[var(--warning-soft)] px-1.5 py-0.5 text-[9px] font-semibold text-warning">
                          {t("demo.badge")}
                        </span>
                      ) : null}
                      <span className="ms-auto font-mono text-[10px] tabular-nums text-foreground-muted">
                        #{site.priority_score.toFixed(0)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <StatusBadge status={site.status} label={t(`status.${site.status}`)} />
                      <SeverityBadge
                        level={site.severity_level as SeverityLevel}
                        label={t(`severity.${site.severity_level as 1 | 2 | 3 | 4 | 5}`)}
                      />
                      <span className="ms-auto font-mono text-[9px] text-foreground-muted">
                        {site.report_count} × · {site.confirmation_count} ✓
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </GlassCard>

      {/* Map canvas */}
      <div className="order-1 lg:order-2">
        <GlassCard
          elevation={1}
          className="relative h-[380px] overflow-hidden p-1.5 sm:h-[460px] lg:h-[640px]"
        >
          <div className="relative h-full w-full overflow-hidden rounded-lg">
            <FauxMap
              pins={pins}
              selectedId={selected?.id}
              onSelect={setSelectedId}
              attribution={t("map.attribution")}
              attributionPosition="top"
            />
            {selected ? (
              <div className="glass-3 glass-grain absolute inset-x-2 bottom-6 rounded-xl p-3 sm:inset-x-3 sm:bottom-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-full bg-[var(--accent-soft)] text-accent">
                    <MapPin aria-hidden="true" className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-xs font-semibold text-foreground">
                      NDH-{selected.id.slice(0, 6).toUpperCase()}
                    </p>
                    <p className="truncate text-[10px] text-foreground-muted">
                      {selected.lat.toFixed(4)}, {selected.lng.toFixed(4)} · {t("severity.label")}{" "}
                      {selected.severity_level}/5
                    </p>
                  </div>
                  <Button asChild size="sm">
                    <Link prefetch={false} href={`/sites/${selected.id}`}>
                      {t("map.openDetail")}
                      <ArrowRight aria-hidden="true" className="rtl:rotate-180" />
                    </Link>
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}

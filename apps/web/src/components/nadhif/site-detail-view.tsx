"use client";

import {
  ArrowLeft,
  CheckCheck,
  Clock3,
  Flag,
  HeartHandshake,
  MapPin,
  Repeat2,
  ShieldCheck,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";
import { Link } from "@/i18n/navigation";
import { errorCodeFromMessage } from "@/lib/data/errors";
import { useConfirmSite, useFlagReport, useClaimSite } from "@/lib/data/use-mutations";
import { useSiteDetail } from "@/lib/data/use-site-detail";
import { localizedClassLabel, useWasteClasses } from "@/lib/data/use-waste-classes";
import { publicPhotoUrl } from "@/lib/supabase/storage";
import { formatCoords } from "@/lib/utils";
import type { SiteStatus, TimelineEvent } from "@/lib/types";
import { SeverityBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { GlassCard } from "@/components/ui/glass-card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { BeforeAfterSlider } from "./before-after-slider";
import { DetectionOverlay } from "./detection-overlay";
import { SeverityRing } from "./severity-ring";
import { SiteScene } from "./site-scene";
import { StepTimeline } from "./step-timeline";

const STATUS_ORDER: SiteStatus[] = ["reported", "verified", "claimed", "cleaned"];

function eventToStatus(type: string): SiteStatus | null {
  switch (type) {
    case "reported":
    case "reopened":
      return "reported";
    case "confirmed":
    case "verified":
      return "verified";
    case "claimed":
    case "cleanup_submitted":
      return "claimed";
    case "cleaned":
      return "cleaned";
    default:
      return null;
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function SiteDetailView({ siteId }: { siteId: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const validId = UUID_RE.test(siteId);
  const { data, isLoading, isError, refetch } = useSiteDetail(validId ? siteId : "");
  const { data: wasteClasses } = useWasteClasses();
  const confirm = useConfirmSite(siteId);
  const claim = useClaimSite(siteId);
  const flag = useFlagReport(siteId);

  const classLabels = React.useMemo(
    () =>
      Object.fromEntries(
        (wasteClasses ?? []).map((wasteClass) => [
          wasteClass.slug,
          localizedClassLabel(wasteClass, locale, wasteClass.slug),
        ]),
      ),
    [wasteClasses, locale],
  );

  if (isLoading) {
    return (
      <div className="space-y-5" aria-label={t("common.loading")}>
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-10 w-2/3" />
        <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
          <Skeleton className="aspect-[16/10] w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        title={t("errors.genericTitle")}
        description={t("errors.genericBody")}
        retryLabel={t("errors.retry")}
        onRetry={() => void refetch()}
      />
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <EmptyState title={t("detail.notFoundTitle")} description={t("detail.notFoundBody")} />
        <div className="text-center">
          <Button asChild variant="secondary">
            <Link prefetch={false} href="/map">
              {t("detail.backToMap")}
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const latestReport = data.reports[0];
  const beforeUrl = latestReport ? publicPhotoUrl("report-photos", latestReport.photo_path) : null;
  const completedCleanup = data.cleanups.find((cleanup) => cleanup.after_photo_path);
  const afterUrl = completedCleanup?.after_photo_path
    ? publicPhotoUrl("cleanup-photos", completedCleanup.after_photo_path)
    : null;

  const timeline: TimelineEvent[] = STATUS_ORDER.map((status) => {
    const match = [...data.events].reverse().find((event) => eventToStatus(event.type) === status);
    if (!match) return null;
    return {
      status,
      dateIso: match.created_at,
      actor: match.actor ?? "Nadhif",
      note: t(`detail.eventTypes.${match.type}`),
    };
  }).filter((event): event is TimelineEvent => event !== null);

  if (timeline.length === 0) {
    timeline.push({
      status: "reported",
      dateIso: data.first_reported_at,
      actor: "Nadhif",
      note: t("detail.eventTypes.reported"),
    });
  }

  const code = `NDH-${data.id.slice(0, 6).toUpperCase()}`;
  const detections = latestReport?.detections ?? [];
  const isOpen = !["cleaned", "rejected"].includes(data.status);

  function handleConfirm() {
    confirm.mutate(undefined, {
      onSuccess: (result) => {
        toast.success(t("detail.confirmToastTitle"), {
          description: result.confirmed
            ? t("detail.confirmToastBody")
            : t("detail.alreadyConfirmed"),
        });
      },
      onError: (error) => toast.error(t(`errors.codes.${errorCodeFromMessage(error.message)}`)),
    });
  }

  function handleClaim() {
    claim.mutate(undefined, {
      onSuccess: () =>
        toast.success(t("detail.claimToastTitle"), { description: t("detail.claimToastBody") }),
      onError: (error) => toast.error(t(`errors.codes.${errorCodeFromMessage(error.message)}`)),
    });
  }

  function handleFlag(reportId: string) {
    flag.mutate(reportId, {
      onSuccess: (result) =>
        toast.success(t("detail.flagToastTitle"), {
          description: result.hidden ? t("detail.flagHiddenBody") : t("detail.flagToastBody"),
        }),
      onError: (error) => toast.error(t(`errors.codes.${errorCodeFromMessage(error.message)}`)),
    });
  }

  const facts = [
    { icon: MapPin, label: t("detail.coordinates"), value: formatCoords(data.lat, data.lng) },
    { icon: Repeat2, label: t("detail.recurrence"), value: String(data.recurrence_count) },
    { icon: CheckCheck, label: t("detail.confirmations"), value: String(data.confirmation_count) },
    {
      icon: Clock3,
      label: t("detail.reportedAt"),
      value: new Date(data.first_reported_at).toISOString().slice(0, 10),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          prefetch={false}
          href="/map"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted transition-colors hover:text-accent"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5 rtl:rotate-180" />
          {t("detail.backToMap")}
        </Link>
        {data.is_demo ? (
          <span className="rounded-full bg-[var(--warning-soft)] px-3 py-1 text-[11px] font-semibold text-warning">
            {t("demo.badge")}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-accent">
            <ShieldCheck aria-hidden="true" className="size-3" />
            {t("detail.liveData")}
          </span>
        )}
      </div>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[var(--glass-1-bg)] px-2.5 py-0.5 font-mono text-[11px] text-foreground-muted">
            {code}
          </span>
          <StatusBadge status={data.status} label={t(`status.${data.status}`)} />
          <SeverityBadge
            level={data.severity_level as 1 | 2 | 3 | 4 | 5}
            label={t(`severity.${data.severity_level as 1 | 2 | 3 | 4 | 5}`)}
          />
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {t("detail.siteHeading", { code })}
        </h1>
        <p className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-foreground-muted">
          <MapPin aria-hidden="true" className="size-3.5" />
          {formatCoords(data.lat, data.lng)}
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-5">
          <GlassCard elevation={1} className="overflow-hidden p-1.5">
            <div className="relative aspect-[16/10] overflow-hidden rounded-lg bg-[var(--bg-canvas-elevated)]">
              {beforeUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage public URL
                <img
                  src={beforeUrl}
                  alt={t("detail.photoAlt", { code })}
                  className="h-full w-full object-cover"
                />
              ) : (
                <SiteScene variant="lot" label={t("detail.illustrationAlt")} />
              )}
            </div>
            <p className="px-2 pb-1 pt-2 text-[10px] text-foreground-muted">
              {latestReport
                ? `${t("detail.reportedBy")} ${latestReport.reporter ?? "Nadhif"} · ${new Date(latestReport.created_at).toISOString().slice(0, 10)}`
                : t("detail.noPhoto")}
            </p>
          </GlassCard>

          <GlassCard elevation={1} className="space-y-3 p-4">
            <h2 className="font-display text-sm font-semibold text-foreground">
              {t("detail.detectionsTitle")}
            </h2>
            {detections.length > 0 ? (
              <DetectionOverlay
                detections={detections.map((detection, index) => ({
                  id: `det-${index}`,
                  labelKey: detection.class,
                  confidence: detection.confidence,
                  x: detection.bbox[0] * 100,
                  y: detection.bbox[1] * 100,
                  width: detection.bbox[2] * 100,
                  height: detection.bbox[3] * 100,
                  severity: data.severity_level as 1 | 2 | 3 | 4 | 5,
                }))}
                categoryLabels={classLabels}
                className="aspect-[16/10] border border-[var(--border-subtle)] bg-[var(--bg-canvas-elevated)]"
              >
                {beforeUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage public URL
                  <img
                    src={beforeUrl}
                    alt={t("detail.detectionsTitle")}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <SiteScene variant="lot" label={t("detail.illustrationAlt")} />
                )}
              </DetectionOverlay>
            ) : (
              <EmptyState
                title={t("detail.noDetectionsTitle")}
                description={t("detail.noDetectionsBody")}
              />
            )}
            <p className="text-[10px] text-foreground-muted">
              {t("detail.modelVersion")}: {latestReport?.model_version ?? "mock-v0"}
            </p>
          </GlassCard>

          {afterUrl ? (
            <GlassCard elevation={1} className="space-y-3 p-4">
              <h2 className="font-display text-sm font-semibold text-foreground">
                {t("detail.compareTitle")}
              </h2>
              <BeforeAfterSlider
                beforeLabel={t("detail.beforeLabel")}
                afterLabel={t("detail.afterLabel")}
                hint={t("detail.compareHint")}
                before={
                  // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage public URL
                  <img
                    src={beforeUrl ?? ""}
                    alt={t("detail.beforeLabel")}
                    className="h-full w-full object-cover"
                  />
                }
                after={
                  // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage public URL
                  <img
                    src={afterUrl}
                    alt={t("detail.afterLabel")}
                    className="h-full w-full object-cover"
                  />
                }
              />
            </GlassCard>
          ) : null}

          <GlassCard elevation={1} className="space-y-4 p-4">
            <h2 className="font-display text-sm font-semibold text-foreground">
              {t("detail.timelineTitle")}
            </h2>
            <StepTimeline
              timeline={timeline}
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

          <GlassCard elevation={1} className="space-y-3 p-4">
            <h2 className="font-display text-sm font-semibold text-foreground">
              {t("detail.reportsTitle")}
              <span className="ms-1.5 font-mono text-[10px] font-normal text-foreground-muted">
                ({data.reports.length})
              </span>
            </h2>
            {data.reports.length === 0 ? (
              <EmptyState
                title={t("detail.noReportsTitle")}
                description={t("detail.noReportsBody")}
              />
            ) : (
              <ul className="space-y-2">
                {data.reports.map((report) => (
                  <li
                    key={report.id}
                    className="flex items-center gap-2 rounded-lg bg-[var(--glass-1-bg)] px-3 py-2"
                  >
                    <SeverityBadge
                      level={data.severity_level as 1 | 2 | 3 | 4 | 5}
                      label={`${report.severity_score ?? 0}/100`}
                    />
                    <span className="truncate text-[11px] text-foreground-secondary">
                      {report.reporter ?? "Nadhif"}
                    </span>
                    <span className="ms-auto font-mono text-[10px] text-foreground-muted">
                      {new Date(report.created_at).toISOString().slice(0, 10)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleFlag(report.id)}
                      disabled={flag.isPending}
                      aria-label={t("detail.flagReport")}
                      title={t("detail.flagReport")}
                      className="rounded-full p-1.5 text-foreground-muted transition-colors hover:bg-[var(--severe-soft)] hover:text-severe disabled:opacity-40"
                    >
                      <Flag aria-hidden="true" className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <GlassCard elevation={2} className="space-y-5 p-5">
            <div className="flex items-center justify-center">
              <SeverityRing
                level={data.severity_level as 1 | 2 | 3 | 4 | 5}
                score={data.priority_score}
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

            <div className="space-y-2">
              <Button
                onClick={handleClaim}
                disabled={!isOpen || claim.isPending}
                className="w-full"
              >
                <HeartHandshake aria-hidden="true" />
                {claim.isPending ? t("common.loading") : t("detail.claimCta")}
              </Button>
              <Button
                onClick={handleConfirm}
                disabled={!isOpen || confirm.isPending}
                variant="secondary"
                className="w-full"
              >
                <CheckCheck aria-hidden="true" />
                {confirm.isPending ? t("common.loading") : t("detail.confirmCta")}
              </Button>
            </div>
          </GlassCard>

          <GlassCard
            elevation={1}
            className="space-y-2 p-4 text-[11px] leading-relaxed text-foreground-muted"
          >
            <p className="font-semibold text-foreground-secondary">
              {t("detail.priorityExplainedTitle")}
            </p>
            <p>{t("detail.priorityExplainedBody")}</p>
            <p className="font-mono text-[10px]">
              severity {data.severity_score} · priority {data.priority_score}
            </p>
          </GlassCard>
        </aside>
      </div>
    </div>
  );
}

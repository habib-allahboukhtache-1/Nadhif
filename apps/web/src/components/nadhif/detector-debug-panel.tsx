"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { GlassCard } from "@/components/ui/glass-card";

export interface DetectorDebugInfo {
  status: string;
  backend: string | null;
  loadMs: number | null;
  inferenceMs: number | null;
  modelVersion: string | null;
  errorCode: string | null;
}

/** Hidden diagnostics panel, only rendered with ?debug=1. Sends no telemetry. */
export function DetectorDebugPanel({ info }: { info: DetectorDebugInfo }) {
  const t = useTranslations("debug");
  const params = useSearchParams();
  if (params.get("debug") !== "1") return null;

  const rows = [
    [t("status"), info.status],
    [t("backend"), info.backend ?? t("noValue")],
    [t("loadTime"), info.loadMs === null ? t("noValue") : `${info.loadMs} ms`],
    [t("inferenceTime"), info.inferenceMs === null ? t("noValue") : `${info.inferenceMs} ms`],
    [t("modelVersion"), info.modelVersion ?? t("noModel")],
    [t("errorCode"), info.errorCode ?? t("noValue")],
  ] as const;

  return (
    <GlassCard elevation={1} className="p-4">
      <p className="font-mono text-[11px] font-semibold text-accent">{t("title")}</p>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[10px] sm:grid-cols-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-2">
            <dt className="text-foreground-muted">{label}</dt>
            <dd className="truncate text-foreground-secondary">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-[10px] text-foreground-muted">{t("noTelemetry")}</p>
    </GlassCard>
  );
}

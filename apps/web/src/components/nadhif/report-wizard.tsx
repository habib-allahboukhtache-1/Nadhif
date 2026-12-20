"use client";

import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ImageUp,
  RotateCcw,
  ScanLine,
} from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { z } from "zod";
import { Link } from "@/i18n/navigation";
import { cn, formatCoords } from "@/lib/utils";
import type { WasteCategory } from "@/lib/types";
import { DEMO_SITES } from "@/lib/mock/sites";
import { SeverityBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { DetectionOverlay } from "./detection-overlay";
import { SiteScene } from "./site-scene";

const CATEGORIES: WasteCategory[] = [
  "plastic",
  "construction",
  "household",
  "metal",
  "organic",
  "mixed",
];
const DEMO_COORDS = { lat: 36.7538, lng: 3.0588 };
const DEMO_SITE = DEMO_SITES[3] ?? DEMO_SITES[0];

type Photo = { kind: "demo" } | { kind: "upload"; url: string };

export function ReportWizard() {
  const t = useTranslations();
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [photo, setPhoto] = React.useState<Photo | null>(null);
  const [scanKey, setScanKey] = React.useState(0);
  const [showBoxes, setShowBoxes] = React.useState(true);
  const [category, setCategory] = React.useState<WasteCategory>("household");
  const [area, setArea] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);
  const areaId = React.useId();
  const categoryId = React.useId();
  const notesId = React.useId();

  React.useEffect(() => {
    if (photo?.kind !== "upload") return;
    return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  const detections = DEMO_SITE?.detections ?? [];
  const categoryLabels = Object.fromEntries(CATEGORIES.map((key) => [key, t(`categories.${key}`)]));

  function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhoto({ kind: "upload", url: URL.createObjectURL(file) });
  }

  function goNext() {
    setStep((current) => (current === 1 ? 2 : 3));
  }

  function goBack() {
    setStep((current) => (current === 3 ? 2 : 1));
  }

  function submit() {
    const parsed = z.string().trim().min(3).safeParse(area);
    if (!parsed.success) {
      setError(t("report.validationArea"));
      return;
    }
    setError(null);
    setSubmitted(true);
    toast.success(t("report.successTitle"), { description: t("report.successBody") });
  }

  function restart() {
    setSubmitted(false);
    setStep(1);
    setPhoto(null);
    setArea("");
    setNotes("");
    setError(null);
  }

  if (submitted) {
    return (
      <GlassCard elevation={2} className="mx-auto max-w-lg p-8 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[var(--accent-soft)] text-accent">
          <CheckCircle2 aria-hidden="true" className="size-7" />
        </span>
        <h2 className="mt-4 font-display text-xl font-bold text-foreground">
          {t("report.successTitle")}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
          {t("report.successBody")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button onClick={restart} variant="secondary">
            {t("report.startAnother")}
          </Button>
          <Button asChild>
            <Link prefetch={false} href="/map">
              {t("map.title")}
            </Link>
          </Button>
        </div>
      </GlassCard>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Step indicator */}
      <ol className="flex items-center gap-2" aria-label={t("report.title")}>
        {([1, 2, 3] as const).map((value, index) => {
          const label = t(`report.step${value}`);
          const active = step === value;
          const done = step > value;
          return (
            <li key={value} className="flex flex-1 items-center gap-2">
              <span
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors",
                  active
                    ? "border-transparent bg-accent text-accent-foreground"
                    : done
                      ? "border-transparent bg-[var(--accent-soft)] text-accent"
                      : "border-[var(--border-subtle)] bg-[var(--glass-1-bg)] text-foreground-muted",
                )}
              >
                {done ? <Check aria-hidden="true" className="size-4" /> : value}
              </span>
              <span
                className={cn(
                  "hidden text-xs font-medium sm:inline",
                  active ? "text-foreground" : "text-foreground-muted",
                )}
              >
                {label}
              </span>
              {index < 2 ? (
                <span
                  aria-hidden="true"
                  className={cn("h-px flex-1", done ? "bg-accent/40" : "bg-[var(--border-subtle)]")}
                />
              ) : null}
            </li>
          );
        })}
      </ol>

      {step === 1 ? (
        <GlassCard elevation={2} className="space-y-4 p-5 sm:p-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-foreground">
              {t("report.uploadTitle")}
            </h2>
            <p className="mt-1 text-sm text-foreground-muted">{t("report.uploadHint")}</p>
          </div>

          <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--glass-1-bg)]">
            {photo?.kind === "demo" ? (
              <SiteScene
                variant="lot"
                label={`${t("report.demoSceneSelected")} (demo illustration)`}
              />
            ) : photo?.kind === "upload" ? (
              // eslint-disable-next-line @next/next/no-img-element -- local blob preview, not a remote image
              <img
                src={photo.url}
                alt={t("report.uploadTitle")}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-foreground-muted">
                <ImageUp aria-hidden="true" className="size-8" />
                <p className="text-xs">{t("report.uploadHint")}</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <label
              className={cn(
                "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent",
              )}
            >
              <Camera aria-hidden="true" className="size-4" />
              {t("report.choosePhoto")}
              <input type="file" accept="image/*" onChange={onFileChange} className="sr-only" />
            </label>
            <Button variant="secondary" onClick={() => setPhoto({ kind: "demo" })}>
              <ScanLine aria-hidden="true" />
              {t("report.useDemoScene")}
            </Button>
          </div>
        </GlassCard>
      ) : null}

      {step === 2 ? (
        <GlassCard elevation={2} className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-foreground">
              {t("report.step2")}
            </h2>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => setScanKey((key) => key + 1)}>
                <RotateCcw aria-hidden="true" />
                {t("report.replayScan")}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                aria-pressed={showBoxes}
                onClick={() => setShowBoxes((value) => !value)}
              >
                {t("report.toggleBoxes")}
              </Button>
            </div>
          </div>

          <DetectionOverlay
            detections={detections}
            categoryLabels={categoryLabels}
            scanKey={scanKey}
            showBoxes={showBoxes}
            className="aspect-[16/10] border border-[var(--border-subtle)]"
          >
            <SiteScene variant="lot" label={`${t("report.step2")} (demo illustration)`} />
          </DetectionOverlay>

          <p className="text-xs leading-relaxed text-foreground-muted">{t("report.overlayHint")}</p>

          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-foreground-secondary">
                {t("report.detectedItems")}
              </h3>
              <ul className="space-y-1.5">
                {detections.map((detection) => (
                  <li
                    key={detection.id}
                    className="flex items-center gap-2 rounded-lg bg-[var(--glass-1-bg)] px-3 py-2 text-xs"
                  >
                    <SeverityBadge
                      level={detection.severity}
                      label={categoryLabels[detection.labelKey] ?? detection.labelKey}
                    />
                    <span className="ms-auto font-mono text-[10px] tabular-nums text-foreground-muted">
                      {Math.round(detection.confidence * 100)}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col justify-center rounded-lg bg-[var(--accent-soft)] px-4 py-3 text-center">
              <span className="text-[10px] font-medium text-foreground-muted">
                {t("report.estimatedVolume")}
              </span>
              <span className="font-mono text-2xl font-semibold tabular-nums text-accent">
                {DEMO_SITE?.estimatedVolumeM3 ?? 5.1}
                <span className="ms-1 text-xs">m³</span>
              </span>
              <span className="text-[9px] text-foreground-muted">{t("demo.badge")}</span>
            </div>
          </div>
        </GlassCard>
      ) : null}

      {step === 3 ? (
        <GlassCard elevation={2} className="space-y-4 p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">
            {t("report.step3")}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor={categoryId}>{t("report.categoryLabel")}</Label>
              <Select
                id={categoryId}
                value={category}
                onChange={(event) => setCategory(event.target.value as WasteCategory)}
              >
                {CATEGORIES.map((key) => (
                  <option key={key} value={key}>
                    {t(`categories.${key}`)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor={areaId}>{t("report.areaLabel")}</Label>
              <Input
                id={areaId}
                value={area}
                onChange={(event) => setArea(event.target.value)}
                placeholder={t("report.areaPlaceholder")}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${areaId}-error` : undefined}
              />
              {error ? (
                <p id={`${areaId}-error`} role="alert" className="mt-1.5 text-xs text-severe">
                  {error}
                </p>
              ) : null}
            </div>
          </div>
          <div>
            <Label htmlFor={notesId}>{t("report.notesLabel")}</Label>
            <Textarea
              id={notesId}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={t("report.notesPlaceholder")}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--glass-1-bg)] px-4 py-3">
            <span className="text-xs text-foreground-muted">{t("report.coordsLabel")}</span>
            <span className="font-mono text-xs tabular-nums text-foreground-secondary">
              {formatCoords(DEMO_COORDS.lat, DEMO_COORDS.lng)}
            </span>
          </div>
        </GlassCard>
      ) : null}

      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" onClick={goBack} disabled={step === 1}>
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
          {t("report.back")}
        </Button>
        {step < 3 ? (
          <Button onClick={goNext} disabled={step === 1 && !photo}>
            {t("report.next")}
            <ArrowRight aria-hidden="true" className="rtl:rotate-180" />
          </Button>
        ) : (
          <Button onClick={submit}>
            <Check aria-hidden="true" />
            {t("report.submit")}
          </Button>
        )}
      </div>
    </div>
  );
}

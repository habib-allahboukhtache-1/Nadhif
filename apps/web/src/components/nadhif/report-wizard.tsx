"use client";

import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Crosshair,
  ImageUp,
  LoaderCircle,
  MapPin,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";
import { Link } from "@/i18n/navigation";
import { errorCodeFromMessage } from "@/lib/data/errors";
import { useSubmitReport } from "@/lib/data/use-mutations";
import { useSeverityPreview } from "@/lib/data/use-site-detail";
import { localizedClassLabel, useWasteClasses } from "@/lib/data/use-waste-classes";
import { compressImage, type CompressedImage } from "@/lib/images/compress-image";
import { useDetector } from "@/lib/ml/use-detector";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { supabaseEnv } from "@/lib/supabase/env";
import { uploadPhoto } from "@/lib/supabase/upload";
import { cn, formatCoords } from "@/lib/utils";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { GlassCard } from "@/components/ui/glass-card";
import { Label, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import {
  EditableDetections,
  type ClassOption,
  type EditableDetection,
} from "./editable-detections";
import { DetectorDebugPanel } from "./detector-debug-panel";
import { SeverityRing } from "./severity-ring";

type GeoState =
  | { status: "idle" | "requesting" | "denied" | "unavailable" | "error" }
  | { status: "granted"; lat: number; lng: number; accuracy: number };

type Phase = "idle" | "compressing" | "uploading" | "saving";

export function ReportWizard() {
  const t = useTranslations();
  const locale = useLocale();
  const { status: authStatus, user, retry: retryAuth } = useAuth();
  const submitReport = useSubmitReport();
  const detector = useDetector();
  const { data: wasteClasses } = useWasteClasses();

  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [file, setFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [compressed, setCompressed] = React.useState<CompressedImage | null>(null);
  const [photoError, setPhotoError] = React.useState<string | null>(null);
  const [geo, setGeo] = React.useState<GeoState>({ status: "idle" });
  const [note, setNote] = React.useState("");
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [progress, setProgress] = React.useState(0);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<{ siteId: string } | null>(null);
  const [override, setOverride] = React.useState<EditableDetection[] | null>(null);
  const [manualMode, setManualMode] = React.useState(false);
  const noteId = React.useId();

  React.useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const classOptions: ClassOption[] = React.useMemo(() => {
    if (wasteClasses && wasteClasses.length > 0) {
      return wasteClasses.map((wasteClass) => ({
        slug: wasteClass.slug,
        label: localizedClassLabel(wasteClass, locale, wasteClass.slug),
      }));
    }
    return ["plastic", "metal", "cardboard", "glass", "cigarette", "mixed"].map((slug) => ({
      slug,
      label: slug,
    }));
  }, [wasteClasses, locale]);

  // The model output is the default; any human edit replaces it.
  const editable: EditableDetection[] = React.useMemo(
    () =>
      override ??
      detector.detections.map((detection, index) => ({
        id: `model-${index}`,
        classSlug: detection.classSlug,
        confidence: detection.confidence,
        bbox: detection.bbox,
        source: "model" as const,
        edited: false,
      })),
    [override, detector.detections],
  );

  const apiDetections = React.useMemo(
    () =>
      editable.map((detection) => ({
        class: detection.classSlug,
        confidence: detection.confidence,
        bbox: detection.bbox,
      })),
    [editable],
  );

  const severityPreview = useSeverityPreview(apiDetections);
  const userEdited = override !== null;

  function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const nextFile = event.target.files?.[0] ?? null;
    setPhotoError(null);
    setCompressed(null);
    setFile(nextFile);
    setPreviewUrl(nextFile ? URL.createObjectURL(nextFile) : null);
  }

  function locate() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeo({ status: "unavailable" });
      return;
    }
    setGeo({ status: "requesting" });
    navigator.geolocation.getCurrentPosition(
      (position) =>
        setGeo({
          status: "granted",
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: Math.round(position.coords.accuracy),
        }),
      (error) => setGeo({ status: error.code === error.PERMISSION_DENIED ? "denied" : "error" }),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 },
    );
  }

  async function goNext() {
    if (step === 1) {
      if (!file) return;
      setPhase("compressing");
      setPhotoError(null);
      try {
        const encoded = await compressImage(file);
        setCompressed(encoded);
        if (geo.status === "idle") locate();
        setStep(2);
        if (!manualMode) void detector.run(encoded.blob);
      } catch {
        setPhotoError(t("report.errors.photo"));
      } finally {
        setPhase("idle");
      }
      return;
    }
    if (step === 2) setStep(3);
  }

  function continueManually() {
    setManualMode(true);
    setOverride((current) => current ?? []);
  }

  async function submit() {
    if (!compressed) {
      setSubmitError(t("report.errors.photo"));
      return;
    }
    if (geo.status !== "granted") {
      setSubmitError(t("report.errors.location"));
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user) {
      setSubmitError(t("report.errors.auth"));
      return;
    }

    setSubmitError(null);
    setPhase("uploading");
    setProgress(0);

    const extension = compressed.mimeType === "image/webp" ? "webp" : "jpg";
    const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
    const upload = await uploadPhoto(supabase, "report-photos", path, compressed.blob, setProgress);
    if (upload.error) {
      setSubmitError(upload.error);
      setPhase("idle");
      return;
    }

    setPhase("saving");
    try {
      const submission = await submitReport.mutateAsync({
        lat: geo.lat,
        lng: geo.lng,
        accuracyM: geo.accuracy,
        photoPath: upload.path,
        photoWidth: compressed.width,
        photoHeight: compressed.height,
        detections: apiDetections,
        note: note.trim() || undefined,
        modelVersion: detector.modelVersion ?? "mock-v0",
        userEdited,
      });
      setResult({ siteId: submission.site_id });
      toast.success(t("report.submittedToast"));
    } catch (error) {
      setSubmitError((error as Error).message);
    } finally {
      setPhase("idle");
    }
  }

  function restart() {
    setResult(null);
    setStep(1);
    setFile(null);
    setPreviewUrl(null);
    setCompressed(null);
    setNote("");
    setSubmitError(null);
    setGeo({ status: "idle" });
    setOverride(null);
    setManualMode(false);
    detector.reset();
  }

  if (!supabaseEnv.configured) {
    return (
      <EmptyState
        title={t("backend.notConfiguredTitle")}
        description={t("backend.notConfiguredBody")}
      />
    );
  }

  if (result) {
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
          <Button asChild>
            <Link prefetch={false} href={`/sites/${result.siteId}`}>
              {t("report.viewSite")}
            </Link>
          </Button>
          <Button variant="secondary" onClick={restart}>
            <RotateCcw aria-hidden="true" />
            {t("report.startAnother")}
          </Button>
        </div>
      </GlassCard>
    );
  }

  const busy = phase !== "idle";
  const locationGranted = geo.status === "granted";
  const detectorBusy =
    !manualMode && (detector.status === "loading" || detector.status === "running");
  const detectorFailed = !manualMode && detector.status === "error";
  const stageLabel = detector.stage
    ? t(`detector.stages.${detector.stage}`)
    : t("detector.stages.downloading");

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

      {authStatus === "error" ? (
        <GlassCard
          elevation={1}
          role="alert"
          className="flex flex-wrap items-center gap-3 p-4 text-xs text-severe"
        >
          <ShieldAlert aria-hidden="true" className="size-4" />
          {t("report.errors.auth")}
          <Button variant="secondary" size="sm" onClick={retryAuth} className="ms-auto">
            {t("errors.retry")}
          </Button>
        </GlassCard>
      ) : null}

      {step === 1 ? (
        <GlassCard elevation={2} className="space-y-4 p-5 sm:p-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-foreground">
              {t("report.uploadTitle")}
            </h2>
            <p className="mt-1 text-sm text-foreground-muted">{t("report.uploadHint")}</p>
          </div>

          <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--glass-1-bg)]">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- local blob preview
              <img
                src={previewUrl}
                alt={t("report.photoAlt")}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-foreground-muted">
                <ImageUp aria-hidden="true" className="size-8" />
                <p className="text-xs">{t("report.uploadHint")}</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
              <Camera aria-hidden="true" className="size-4" />
              {t("report.choosePhoto")}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={onFileChange}
                className="sr-only"
                aria-label={t("report.choosePhoto")}
              />
            </label>
          </div>

          {compressed ? (
            <p className="font-mono text-[11px] tabular-nums text-foreground-muted">
              {compressed.width}×{compressed.height} · {(compressed.blob.size / 1024).toFixed(0)} KB
              · {compressed.mimeType.split("/")[1]?.toUpperCase()} · {t("report.exifStripped")}
            </p>
          ) : null}
          {photoError ? (
            <p role="alert" className="text-xs text-severe">
              {photoError}
            </p>
          ) : null}

          {/* Location */}
          <div className="space-y-2 rounded-lg bg-[var(--glass-1-bg)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground-secondary">
                <MapPin aria-hidden="true" className="size-3.5" />
                {t("report.locationTitle")}
              </h3>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={locate}
                disabled={geo.status === "requesting"}
              >
                {geo.status === "requesting" ? (
                  <LoaderCircle aria-hidden="true" className="animate-spin" />
                ) : (
                  <Crosshair aria-hidden="true" />
                )}
                {geo.status === "requesting" ? t("report.locating") : t("report.useLocation")}
              </Button>
            </div>
            {locationGranted ? (
              <p className="font-mono text-[11px] tabular-nums text-foreground-secondary">
                {formatCoords(geo.lat, geo.lng)} · ±{geo.accuracy} m
              </p>
            ) : geo.status === "denied" ? (
              <p role="alert" className="text-xs leading-relaxed text-severe">
                {t("report.locationDenied")}
              </p>
            ) : geo.status === "unavailable" ? (
              <p role="alert" className="text-xs text-severe">
                {t("report.locationUnavailable")}
              </p>
            ) : geo.status === "error" ? (
              <p role="alert" className="text-xs text-severe">
                {t("report.locationError")}
              </p>
            ) : (
              <p className="text-[11px] text-foreground-muted">{t("report.locationHint")}</p>
            )}
          </div>
        </GlassCard>
      ) : null}

      {step === 2 ? (
        <GlassCard elevation={2} className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-foreground">
              {t("report.step2")}
            </h2>
            <div className="flex flex-wrap gap-2">
              {manualMode ? null : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void detector.run(compressed!.blob)}
                  disabled={detectorBusy}
                >
                  <RotateCcw aria-hidden="true" />
                  {t("detector.retry")}
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => setStep(1)}>
                {t("report.changePhoto")}
              </Button>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-foreground-muted">{t("detector.hint")}</p>

          {detectorBusy ? (
            <div className="space-y-3 rounded-xl bg-[var(--glass-1-bg)] p-4" aria-live="polite">
              <div className="flex items-center gap-2 text-xs font-medium text-foreground-secondary">
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-accent" />
                {stageLabel}
                {detector.stage === "downloading" && detector.progress !== null
                  ? ` ${detector.progress}%`
                  : null}
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-200"
                  style={{
                    width:
                      detector.stage === "downloading" && detector.progress !== null
                        ? `${detector.progress}%`
                        : "35%",
                  }}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" size="sm" onClick={continueManually}>
                  {t("detector.continueManual")}
                </Button>
              </div>
            </div>
          ) : null}

          {detectorFailed ? (
            <ErrorState
              title={t("detector.unavailableTitle")}
              description={t(`detector.errors.${detector.error?.code ?? "UNKNOWN"}` as never)}
              retryLabel={t("detector.retry")}
              onRetry={() => void detector.run(compressed!.blob)}
            />
          ) : null}

          {detectorFailed || manualMode ? (
            <Button variant="secondary" size="sm" onClick={continueManually}>
              <Sparkles aria-hidden="true" />
              {t("detector.continueManual")}
            </Button>
          ) : null}

          {!detectorBusy ? (
            <EditableDetections
              imageUrl={previewUrl}
              detections={editable}
              onChange={setOverride}
              classOptions={classOptions}
              defaultClass="mixed"
            />
          ) : null}

          {apiDetections.length > 0 ? (
            <div className="flex flex-wrap items-center gap-4 rounded-lg bg-[var(--accent-soft)] px-4 py-3">
              <SeverityRing
                level={(severityPreview.data?.level ?? 1) as 1 | 2 | 3 | 4 | 5}
                score={severityPreview.data?.score ?? 0}
                size={76}
                strokeWidth={6}
                label={t("severity.label")}
              />
              <div className="text-[11px] text-foreground-muted">
                <p className="font-semibold text-foreground-secondary">
                  {t("report.serverPreview")}
                </p>
                <p className="mt-0.5 max-w-xs leading-relaxed">{t("detector.severityNote")}</p>
              </div>
            </div>
          ) : null}

          <DetectorDebugPanel
            info={{
              status: manualMode ? "manual" : detector.status,
              backend: detector.backend,
              loadMs: detector.loadMs,
              inferenceMs: detector.inferenceMs,
              modelVersion: detector.modelVersion,
              errorCode: detector.error?.code ?? null,
            }}
          />
        </GlassCard>
      ) : null}

      {step === 3 ? (
        <GlassCard elevation={2} className="space-y-4 p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">
            {t("report.step3")}
          </h2>

          <dl className="grid gap-2 rounded-lg bg-[var(--glass-1-bg)] p-4 text-xs sm:grid-cols-2">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-foreground-muted">{t("report.locationTitle")}</dt>
              <dd className="font-mono tabular-nums text-foreground-secondary">
                {locationGranted
                  ? `${geo.lat.toFixed(4)}, ${geo.lng.toFixed(4)}`
                  : t("report.errors.location")}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-foreground-muted">{t("report.accuracy")}</dt>
              <dd className="font-mono tabular-nums text-foreground-secondary">
                {locationGranted ? `±${geo.accuracy} m` : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-foreground-muted">{t("report.photoLabel")}</dt>
              <dd className="font-mono tabular-nums text-foreground-secondary">
                {compressed ? `${compressed.width}×${compressed.height}` : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-foreground-muted">{t("detector.title")}</dt>
              <dd className="font-mono tabular-nums text-foreground-secondary">
                {apiDetections.length}
                {userEdited ? ` · ${t("detector.sourceEdited")}` : ""}
              </dd>
            </div>
          </dl>

          <div>
            <Label htmlFor={noteId}>{t("report.notesLabel")}</Label>
            <Textarea
              id={noteId}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t("report.notesPlaceholder")}
              maxLength={500}
            />
            <p className="mt-1 text-[10px] text-foreground-muted">{note.length}/500</p>
          </div>

          {submitError ? (
            <p role="alert" className="text-xs leading-relaxed text-severe">
              {t(`errors.codes.${errorCodeFromMessage(submitError)}` as never)}
            </p>
          ) : null}

          {phase === "uploading" ? (
            <div className="space-y-1.5">
              <div className="h-2 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-end font-mono text-[10px] tabular-nums text-foreground-muted">
                {t("report.uploading")} {progress}%
              </p>
            </div>
          ) : null}
          {phase === "saving" ? (
            <p className="flex items-center gap-2 text-xs text-foreground-muted">
              <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
              {t("report.saving")}
            </p>
          ) : null}
        </GlassCard>
      ) : null}

      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          onClick={() => setStep((value) => (value === 3 ? 2 : 1))}
          disabled={step === 1 || busy}
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
          {t("report.back")}
        </Button>
        {step < 3 ? (
          <Button onClick={goNext} disabled={busy || (step === 1 && !file)}>
            {phase === "compressing" ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              <ScanLine aria-hidden="true" />
            )}
            {phase === "compressing" ? t("report.preparing") : t("report.next")}
            <ArrowRight aria-hidden="true" className="rtl:rotate-180" />
          </Button>
        ) : (
          <Button onClick={submit} disabled={busy}>
            {busy ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              <Check aria-hidden="true" />
            )}
            {t("report.submit")}
          </Button>
        )}
      </div>

      {authStatus === "loading" ? (
        <p className="text-center text-[10px] text-foreground-muted">{t("report.authLoading")}</p>
      ) : null}
    </div>
  );
}

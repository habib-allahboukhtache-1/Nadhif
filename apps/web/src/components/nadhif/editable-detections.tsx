"use client";

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface EditableDetection {
  id: string;
  classSlug: string;
  confidence: number;
  /** Normalized [x, y, w, h]. */
  bbox: [number, number, number, number];
  source: "model" | "manual";
  edited: boolean;
}

export interface ClassOption {
  slug: string;
  label: string;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Human-in-the-loop detection editor: remove boxes, correct classes, and draw
 * missing boxes by dragging on the photo. All suggestions are editable.
 */
export function EditableDetections({
  imageUrl,
  detections,
  onChange,
  classOptions,
  defaultClass,
  disabled = false,
}: {
  imageUrl: string | null;
  detections: EditableDetection[];
  onChange: (next: EditableDetection[]) => void;
  classOptions: ClassOption[];
  defaultClass: string;
  disabled?: boolean;
}) {
  const t = useTranslations("detector");
  const containerRef = React.useRef<HTMLDivElement>(null);
  const startRef = React.useRef<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = React.useState<[number, number, number, number] | null>(null);

  function toPoint(event: React.PointerEvent<HTMLDivElement>) {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: clamp01((event.clientX - rect.left) / rect.width),
      y: clamp01((event.clientY - rect.top) / rect.height),
    };
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (disabled || event.button !== 0) return;
    if ((event.target as HTMLElement).closest("[data-detection-control]")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = toPoint(event);
    startRef.current = point;
    setDraft([point.x, point.y, 0, 0]);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!startRef.current) return;
    const point = toPoint(event);
    const start = startRef.current;
    setDraft([
      Math.min(start.x, point.x),
      Math.min(start.y, point.y),
      Math.abs(point.x - start.x),
      Math.abs(point.y - start.y),
    ]);
  }

  function handlePointerUp() {
    if (draft && draft[2] > 0.02 && draft[3] > 0.02) {
      onChange([
        ...detections,
        {
          id: `manual-${crypto.randomUUID()}`,
          classSlug: defaultClass,
          confidence: 1,
          bbox: draft,
          source: "manual",
          edited: true,
        },
      ]);
    }
    startRef.current = null;
    setDraft(null);
  }

  function updateDetection(id: string, patch: Partial<EditableDetection>) {
    onChange(
      detections.map((detection) =>
        detection.id === id ? { ...detection, ...patch, edited: true } : detection,
      ),
    );
  }

  function removeDetection(id: string) {
    onChange(detections.filter((detection) => detection.id !== id));
  }

  return (
    <div className="space-y-3">
      <div
        ref={containerRef}
        data-testid="detection-editor"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={cn(
          "relative aspect-[16/10] touch-none select-none overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas-elevated)]",
          disabled ? "cursor-default" : "cursor-crosshair",
        )}
      >
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- local blob preview
          <img
            src={imageUrl}
            alt={t("imageAlt")}
            className="pointer-events-none h-full w-full object-cover"
            draggable={false}
          />
        ) : null}

        {detections.map((detection, index) => {
          const [x, y, w, h] = detection.bbox;
          const color =
            detection.source === "model" && !detection.edited ? "var(--accent)" : "var(--warning)";
          return (
            <div
              key={detection.id}
              className="pointer-events-none absolute rounded-sm border-2"
              style={{
                left: `${x * 100}%`,
                top: `${y * 100}%`,
                width: `${w * 100}%`,
                height: `${h * 100}%`,
                borderColor: color,
                backgroundColor: `color-mix(in oklab, ${color} 8%, transparent)`,
              }}
            >
              <span
                className="absolute -top-5 start-0 inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#06120d]"
                style={{ backgroundColor: color }}
              >
                {classOptions.find((option) => option.slug === detection.classSlug)?.label ??
                  detection.classSlug}
                <span className="opacity-80">{Math.round(detection.confidence * 100)}%</span>
              </span>
              <button
                type="button"
                data-detection-control
                onClick={() => removeDetection(detection.id)}
                aria-label={`${t("remove")} ${index + 1}`}
                className="pointer-events-auto absolute -end-2 -top-2 flex size-5 items-center justify-center rounded-full bg-[var(--severe)] text-white shadow"
              >
                <Trash2 aria-hidden="true" className="size-2.5" />
              </button>
            </div>
          );
        })}

        {draft ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute rounded-sm border-2 border-dashed border-accent bg-accent/10"
            style={{
              left: `${draft[0] * 100}%`,
              top: `${draft[1] * 100}%`,
              width: `${draft[2] * 100}%`,
              height: `${draft[3] * 100}%`,
            }}
          />
        ) : null}
      </div>

      <p className="text-[11px] text-foreground-muted">{t("drawHint")}</p>

      {detections.length > 0 ? (
        <ul className="space-y-1.5">
          {detections.map((detection, index) => (
            <li
              key={detection.id}
              className="flex flex-wrap items-center gap-2 rounded-lg bg-[var(--glass-1-bg)] px-3 py-2 text-xs"
            >
              <span className="font-mono text-[10px] text-foreground-muted">#{index + 1}</span>
              <Select
                aria-label={t("classLabel")}
                value={detection.classSlug}
                onChange={(event) =>
                  updateDetection(detection.id, { classSlug: event.target.value })
                }
                containerClassName="w-auto min-w-36"
                className="h-7 rounded-full px-2.5 pe-7 text-[11px]"
              >
                {classOptions.map((option) => (
                  <option key={option.slug} value={option.slug}>
                    {option.label}
                  </option>
                ))}
              </Select>
              <span className="font-mono text-[10px] tabular-nums text-foreground-muted">
                {Math.round(detection.confidence * 100)}%
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[9px] font-semibold",
                  detection.source === "model" && !detection.edited
                    ? "bg-[var(--accent-soft)] text-accent"
                    : "bg-[var(--warning-soft)] text-warning",
                )}
              >
                {detection.source === "manual"
                  ? t("sourceManual")
                  : detection.edited
                    ? t("sourceEdited")
                    : t("sourceModel")}
              </span>
              <button
                type="button"
                onClick={() => removeDetection(detection.id)}
                aria-label={`${t("remove")} ${index + 1}`}
                className="ms-auto rounded-full p-1.5 text-foreground-muted transition-colors hover:bg-[var(--severe-soft)] hover:text-severe"
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg bg-[var(--glass-1-bg)] px-3 py-2 text-[11px] text-foreground-muted">
          {t("noDetections")}
        </p>
      )}
    </div>
  );
}

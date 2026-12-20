"use client";

import { m, useReducedMotion } from "motion/react";
import * as React from "react";
import { cn } from "@/lib/utils";
import type { DetectionBox } from "@/lib/types";

const cornerBase = "absolute size-3 border-[color:var(--box-color)]";

export function DetectionOverlay({
  detections,
  categoryLabels,
  scanKey = 0,
  showBoxes = true,
  className,
  children,
}: {
  detections: DetectionBox[];
  categoryLabels: Record<string, string>;
  scanKey?: number;
  showBoxes?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const summary = detections
    .map((d) => `${categoryLabels[d.labelKey] ?? d.labelKey} ${Math.round(d.confidence * 100)}%`)
    .join(", ");

  return (
    <div
      className={cn("relative overflow-hidden rounded-xl", className)}
      role="img"
      aria-label={summary}
    >
      {children}

      {showBoxes ? (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute inset-x-0 top-0 h-px bg-accent/70 shadow-[0_0_12px_2px_var(--accent-glow)] scan-line-sweep" />

          {detections.map((detection, index) => (
            <m.div
              key={`${detection.id}-${scanKey}`}
              initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.25 + index * 0.18, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="absolute"
              style={
                {
                  insetInlineStart: `${detection.x}%`,
                  top: `${detection.y}%`,
                  width: `${detection.width}%`,
                  height: `${detection.height}%`,
                  "--box-color": `var(--severity-${detection.severity})`,
                } as React.CSSProperties
              }
            >
              <div className="absolute inset-0 rounded-sm border border-[color:var(--box-color)] bg-[color:var(--box-color)]/[0.06]">
                <span className={cn(cornerBase, "start-0 top-0 border-s-2 border-t-2")} />
                <span className={cn(cornerBase, "end-0 top-0 border-e-2 border-t-2")} />
                <span className={cn(cornerBase, "bottom-0 start-0 border-b-2 border-s-2")} />
                <span className={cn(cornerBase, "bottom-0 end-0 border-b-2 border-e-2")} />
              </div>
              <span className="absolute -top-5 start-0 inline-flex items-center gap-1 rounded-sm bg-[color:var(--box-color)] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#06120d] tabular-nums">
                {categoryLabels[detection.labelKey] ?? detection.labelKey}
                <span className="opacity-80">{Math.round(detection.confidence * 100)}%</span>
              </span>
            </m.div>
          ))}
        </div>
      ) : null}

      <ul className="sr-only">
        {detections.map((d) => (
          <li key={d.id}>
            {categoryLabels[d.labelKey] ?? d.labelKey} · {Math.round(d.confidence * 100)}% · severity{" "}
            {d.severity}
          </li>
        ))}
      </ul>
    </div>
  );
}

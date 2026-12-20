"use client";

import { m, useReducedMotion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import type { SeverityLevel } from "@/lib/types";

export function SeverityRing({
  level,
  score,
  size = 104,
  strokeWidth = 8,
  label,
  className,
  showValue = true,
}: {
  level: SeverityLevel;
  /** 0–100 priority score. Falls back to the level's midpoint when omitted. */
  score?: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  className?: string;
  showValue?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const titleId = useId();
  const value = score ?? level * 20;
  const clamped = Math.min(100, Math.max(0, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const color = `var(--severity-${level})`;

  return (
    <div
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-labelledby={titleId}
        className="-rotate-90"
      >
        <title id={titleId}>{`${label ? `${label}: ` : ""}${clamped}/100`}</title>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={strokeWidth}
        />
        <m.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: reduceMotion ? offset : circumference }}
          whileInView={{ strokeDashoffset: offset }}
          viewport={{ once: true }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          style={{ filter: `drop-shadow(0 0 6px color-mix(in oklab, ${color} 45%, transparent))` }}
        />
      </svg>
      {showValue ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
          <span className="font-mono text-xl font-semibold tabular-nums text-foreground">
            {clamped}
          </span>
          {label ? (
            <span className="max-w-[80%] text-center text-[10px] font-medium leading-tight text-foreground-muted">
              {label}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

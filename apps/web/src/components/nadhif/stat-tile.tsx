"use client";

import { useInView, useReducedMotion } from "motion/react";
import * as React from "react";
import { cn } from "@/lib/utils";

const formatter = (value: number, decimals: number) =>
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);

export function StatTile({
  label,
  value,
  suffix,
  prefix,
  decimals = 0,
  icon,
  hint,
  accent,
  className,
}: {
  label: string;
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  icon?: React.ReactNode;
  hint?: string;
  accent?: string;
  className?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const valueRef = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduceMotion = useReducedMotion() ?? false;

  // Animate by writing textContent directly in rAF: no state, no re-renders.
  React.useEffect(() => {
    const node = valueRef.current;
    if (!node) return;
    if (!inView || reduceMotion) {
      node.textContent = formatter(value, decimals);
      return;
    }
    let frame = 0;
    const duration = 1200;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      node.textContent = formatter(value * eased, decimals);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      node.textContent = formatter(value, decimals);
    };
  }, [inView, value, decimals, reduceMotion]);

  return (
    <div
      ref={ref}
      className={cn("glass-1 glass-grain rounded-xl p-5", className)}
      style={
        accent
          ? ({
              borderColor: `color-mix(in oklab, ${accent} 30%, transparent)`,
            } as React.CSSProperties)
          : undefined
      }
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-foreground-muted">{label}</p>
        {icon ? (
          <span className="text-accent" aria-hidden="true">
            {icon}
          </span>
        ) : null}
      </div>
      <p className="mt-3 font-display text-3xl font-bold tracking-tight text-foreground tabular-nums">
        {prefix}
        <span ref={valueRef}>{formatter(value, decimals)}</span>
        {suffix ? (
          <span className="ms-1 text-base font-medium text-foreground-muted">{suffix}</span>
        ) : null}
      </p>
      {hint ? <p className="mt-1 text-[11px] text-foreground-muted">{hint}</p> : null}
    </div>
  );
}

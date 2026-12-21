"use client";

import { cn } from "@/lib/utils";
import type { SeverityLevel } from "@/lib/types";

export interface FauxMapPin {
  id: string;
  /** Normalized position (0–100) inside the canvas. */
  x: number;
  y: number;
  severity: SeverityLevel;
  label: string;
}

/**
 * Phase 1/2 placeholder map canvas. Real MapLibre GL JS + OpenFreeMap tiles land
 * in Phase 4. Pin positions use physical left/top percentages on purpose:
 * geographic coordinates must never mirror in RTL layouts.
 */
export function FauxMap({
  pins,
  selectedId,
  onSelect,
  className,
  attribution,
  attributionPosition = "bottom",
}: {
  pins: FauxMapPin[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  className?: string;
  attribution?: string;
  attributionPosition?: "top" | "bottom";
}) {
  return (
    <div className={cn("relative h-full w-full overflow-hidden", className)}>
      <svg
        aria-hidden="true"
        viewBox="0 0 800 500"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <rect width="800" height="500" fill="var(--bg-canvas-elevated)" />

        {/* parks */}
        <path
          d="M60 70 Q150 40 210 110 T170 230 Q80 250 50 170 Z"
          fill="var(--accent)"
          opacity="0.07"
        />
        <path
          d="M600 300 Q690 280 740 350 T680 450 Q600 440 580 370 Z"
          fill="var(--accent)"
          opacity="0.06"
        />
        <path
          d="M330 30 Q400 20 430 70 T390 130 Q330 120 310 80 Z"
          fill="var(--accent)"
          opacity="0.05"
        />

        {/* river */}
        <path
          d="M-20 430 C120 400 180 330 300 320 S520 380 620 300 S760 170 830 150"
          fill="none"
          stroke="var(--info)"
          strokeWidth="34"
          strokeLinecap="round"
          opacity="0.14"
        />
        <path
          d="M-20 430 C120 400 180 330 300 320 S520 380 620 300 S760 170 830 150"
          fill="none"
          stroke="var(--info)"
          strokeWidth="10"
          strokeLinecap="round"
          opacity="0.2"
        />

        {/* city blocks */}
        <g fill="var(--fg-primary)" opacity="0.045">
          <rect x="90" y="120" width="120" height="80" rx="10" />
          <rect x="240" y="90" width="90" height="60" rx="8" />
          <rect x="250" y="180" width="110" height="70" rx="10" />
          <rect x="390" y="110" width="130" height="90" rx="12" />
          <rect x="550" y="80" width="100" height="70" rx="8" />
          <rect x="120" y="260" width="100" height="70" rx="10" />
          <rect x="450" y="240" width="120" height="80" rx="10" />
          <rect x="640" y="200" width="90" height="60" rx="8" />
          <rect x="300" y="390" width="130" height="70" rx="10" />
          <rect x="650" y="390" width="110" height="70" rx="10" />
        </g>

        {/* minor streets */}
        <g stroke="var(--fg-primary)" strokeWidth="1.4" opacity="0.12">
          <path d="M0 110 H800" />
          <path d="M0 250 H800" />
          <path d="M0 360 H800" />
          <path d="M80 0 V500" />
          <path d="M225 0 V500" />
          <path d="M370 0 V500" />
          <path d="M520 0 V500" />
          <path d="M680 0 V500" />
        </g>

        {/* main roads */}
        <g stroke="var(--fg-primary)" strokeWidth="3.2" opacity="0.2" strokeLinecap="round">
          <path d="M-10 190 C160 180 300 220 460 200 S700 160 810 190" />
          <path d="M175 -10 C190 150 160 340 210 510" />
          <path d="M590 -10 C560 160 620 340 590 510" />
        </g>

        {/* ring road */}
        <path
          d="M120 420 C260 470 560 470 700 400"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="4"
          strokeDasharray="14 10"
          opacity="0.25"
          strokeLinecap="round"
        />
      </svg>

      {pins.map((pin) => {
        const selected = pin.id === selectedId;
        const dot = (
          <span className="relative flex items-center justify-center">
            {selected ? (
              <span
                aria-hidden="true"
                className="absolute size-7 animate-ping rounded-full opacity-30 motion-reduce:animate-none"
                style={{ backgroundColor: `var(--severity-${pin.severity})` }}
              />
            ) : null}
            <span
              className="relative flex size-6 items-center justify-center rounded-full border-2 border-white/70 shadow-lg transition-transform duration-200"
              style={{
                backgroundColor: `var(--severity-${pin.severity})`,
                transform: selected ? "scale(1.18)" : undefined,
              }}
            >
              <span className="size-1.5 rounded-full bg-white/90" />
            </span>
          </span>
        );

        if (!onSelect) {
          return (
            <span
              key={pin.id}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
            >
              {dot}
            </span>
          );
        }

        return (
          <button
            key={pin.id}
            type="button"
            onClick={() => onSelect(pin.id)}
            aria-pressed={selected}
            aria-label={pin.label}
            title={pin.label}
            className="absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-200 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
            style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
          >
            {dot}
          </button>
        );
      })}

      {/* compass + scale, decorative */}
      <div
        aria-hidden="true"
        className="glass-1 absolute top-3 end-3 flex size-8 items-center justify-center rounded-full font-mono text-[10px] font-semibold text-foreground-secondary"
      >
        N
      </div>
      <div aria-hidden="true" className="absolute bottom-3 start-3 flex items-center gap-1.5">
        <span className="h-1 w-10 rounded-full bg-foreground-secondary/50" />
        <span className="font-mono text-[9px] text-foreground-muted">500 m</span>
      </div>
      {attribution ? (
        <p
          className={cn(
            "absolute end-2 max-w-[70%] text-end text-[8px] leading-tight text-foreground-muted/80",
            attributionPosition === "top" ? "top-3 me-10" : "bottom-2",
          )}
        >
          {attribution}
        </p>
      ) : null}
    </div>
  );
}

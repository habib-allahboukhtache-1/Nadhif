"use client";

import { ChevronsLeftRight } from "lucide-react";
import { useLocale } from "next-intl";
import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Accessible before/after comparison. The native range input drives the
 * reveal, so it works with touch, mouse, and arrow keys out of the box.
 */
export function BeforeAfterSlider({
  before,
  after,
  beforeLabel,
  afterLabel,
  hint,
  className,
  ariaLabel,
}: {
  before: React.ReactNode;
  after: React.ReactNode;
  beforeLabel: string;
  afterLabel: string;
  hint?: string;
  className?: string;
  ariaLabel?: string;
}) {
  const [value, setValue] = React.useState(52);
  const isRtl = useLocale() === "ar";

  return (
    <figure className={cn("space-y-2", className)}>
      <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-[var(--border-subtle)] select-none">
        <div className="absolute inset-0">{before}</div>
        <div
          className="absolute inset-0"
          style={{
            clipPath: isRtl ? `inset(0 0 0 ${100 - value}%)` : `inset(0 ${100 - value}% 0 0)`,
          }}
        >
          {after}
        </div>

        <span className="absolute top-3 start-3 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
          {beforeLabel}
        </span>
        <span className="absolute top-3 end-3 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[10px] font-semibold text-[var(--accent-foreground)]">
          {afterLabel}
        </span>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 z-10 w-px bg-white/80 shadow-[0_0_12px_rgba(0,0,0,0.4)]"
          style={{ insetInlineStart: `${value}%` }}
        >
          <span className="absolute top-1/2 left-1/2 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#07100c] shadow-lg">
            <ChevronsLeftRight className="size-4" />
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={value}
          onChange={(event) => setValue(Number(event.target.value))}
          aria-label={ariaLabel ?? `${beforeLabel} / ${afterLabel}`}
          aria-valuetext={`${value}%`}
          className="absolute inset-0 z-20 h-full w-full cursor-ew-resize appearance-none bg-transparent opacity-0"
        />
      </div>
      {hint ? <figcaption className="text-xs text-foreground-muted">{hint}</figcaption> : null}
    </figure>
  );
}

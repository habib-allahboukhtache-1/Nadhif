import { cn } from "@/lib/utils";
import { BRAND_GRADIENT_IDS } from "./brand-defs";

export type LogoTone = "auto" | "dark" | "light" | "mono";
export type LogoVariant = "mark" | "horizontal" | "bilingual" | "stacked";

const markSize = {
  sm: "size-6",
  md: "size-8",
  lg: "size-10",
  xl: "size-14",
} as const;

export type LogoSize = keyof typeof markSize;

/**
 * The Nadhif "Noon Pin" mark: the bowl of the Arabic letter ن becomes a map
 * pin cradle, and the letter's dot floats above it as the pinned beacon.
 */
export function LogoMark({
  size = "md",
  tone = "auto",
  className,
}: {
  size?: LogoSize;
  tone?: LogoTone;
  className?: string;
}) {
  const bowl =
    tone === "light"
      ? `url(#${BRAND_GRADIENT_IDS.bowlLight})`
      : tone === "mono"
        ? "currentColor"
        : `url(#${BRAND_GRADIENT_IDS.bowlDark})`;
  const dot =
    tone === "light"
      ? "#10B981"
      : tone === "mono"
        ? "currentColor"
        : `url(#${BRAND_GRADIENT_IDS.dotDark})`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={cn(markSize[size], "shrink-0", className)}
    >
      <path
        d="M11 22A4 4 0 0 1 19 22A13 13 0 0 0 45 22A4 4 0 0 1 53 22C53 36.8 43.8 45.2 33.8 50.8Q32 51.8 30.2 50.8C20.2 45.2 11 36.8 11 22Z"
        fill={bowl}
      />
      <circle cx="32" cy="18" r="6.5" fill={dot} />
    </svg>
  );
}

export function Logo({
  variant = "horizontal",
  size = "md",
  tone = "auto",
  className,
  arabicName = "نظيف",
  tagline,
}: {
  variant?: LogoVariant;
  size?: LogoSize;
  tone?: LogoTone;
  className?: string;
  arabicName?: string;
  tagline?: string;
}) {
  const wordmarkClass =
    tone === "light" ? "text-[#0B1A14]" : tone === "dark" ? "text-[#EDF5F1]" : "text-foreground";
  const secondaryClass =
    tone === "light"
      ? "text-[#3C5449]"
      : tone === "dark"
        ? "text-[#A6B8AF]"
        : "text-foreground-secondary";

  if (variant === "mark") {
    return <LogoMark size={size} tone={tone} className={className} />;
  }

  if (variant === "stacked") {
    return (
      <span className={cn("inline-flex flex-col items-center gap-2 text-center", className)}>
        <LogoMark size="xl" tone={tone} />
        <span className={cn("font-display text-2xl font-bold tracking-tight", wordmarkClass)}>
          Nadhif
        </span>
        <span lang="ar" dir="rtl" className={cn("font-arabic text-base", secondaryClass)}>
          {arabicName}
        </span>
        {tagline ? <span className={cn("text-xs", secondaryClass)}>{tagline}</span> : null}
      </span>
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} tone={tone} />
      <span className="inline-flex flex-col leading-none">
        <span className={cn("font-display text-lg font-bold tracking-tight", wordmarkClass)}>
          Nadhif
        </span>
        {variant === "bilingual" ? (
          <span lang="ar" dir="rtl" className={cn("mt-0.5 font-arabic text-xs", secondaryClass)}>
            {arabicName}
          </span>
        ) : null}
      </span>
    </span>
  );
}

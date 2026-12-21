import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";
import type { SeverityLevel, SiteStatus } from "@/lib/types";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap [&_svg]:size-3",
  {
    variants: {
      variant: {
        neutral: "border-[var(--border-subtle)] bg-[var(--glass-1-bg)] text-foreground-secondary",
        accent: "border-transparent bg-[var(--accent-soft)] text-accent",
        info: "border-transparent bg-[var(--info-soft)] text-info",
        warning: "border-transparent bg-[var(--warning-soft)] text-warning",
        severe: "border-transparent bg-[var(--severe-soft)] text-severe",
        outline: "border-[var(--border-strong)] bg-transparent text-foreground-secondary",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function SeverityBadge({
  level,
  label,
  className,
}: {
  level: SeverityLevel;
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        className,
      )}
      style={{
        backgroundColor: `color-mix(in oklab, var(--severity-${level}) 16%, transparent)`,
        color: `var(--severity-${level})`,
      }}
    >
      <span
        aria-hidden="true"
        className="size-1.5 rounded-full"
        style={{ backgroundColor: `var(--severity-${level})` }}
      />
      {label}
    </span>
  );
}

const statusStyle: Record<SiteStatus | "rejected", { color: string; className: string }> = {
  reported: { color: "var(--info)", className: "bg-[var(--info-soft)] text-info" },
  verified: { color: "var(--warning)", className: "bg-[var(--warning-soft)] text-warning" },
  claimed: { color: "var(--accent)", className: "bg-[var(--accent-soft)] text-accent" },
  cleaned: { color: "var(--severity-1)", className: "bg-[var(--accent-soft)] text-accent" },
  rejected: { color: "var(--fg-muted)", className: "bg-[var(--glass-1-bg)] text-foreground-muted" },
};

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: SiteStatus | "rejected";
  label: string;
  className?: string;
}) {
  const style = statusStyle[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        style.className,
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="size-1.5 rounded-full"
        style={{ backgroundColor: style.color }}
      />
      {label}
    </span>
  );
}

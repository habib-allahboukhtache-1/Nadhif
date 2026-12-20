import { MapPinOff } from "lucide-react";
import * as React from "react";
import { GlassCard } from "./glass-card";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <GlassCard
      elevation={1}
      className={`flex flex-col items-center justify-center gap-3 px-6 py-12 text-center ${className ?? ""}`}
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-[var(--accent-soft)] text-accent">
        {icon ?? <MapPinOff aria-hidden="true" className="size-5" />}
      </span>
      <p className="font-display text-base font-semibold text-foreground">{title}</p>
      {description ? (
        <p className="max-w-sm text-sm leading-relaxed text-foreground-muted">{description}</p>
      ) : null}
      {action}
    </GlassCard>
  );
}

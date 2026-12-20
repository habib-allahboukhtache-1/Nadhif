"use client";

import { TriangleAlert } from "lucide-react";
import * as React from "react";
import { Button } from "./button";
import { GlassCard } from "./glass-card";

export function ErrorState({
  title,
  description,
  retryLabel,
  onRetry,
}: {
  title: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <GlassCard
      elevation={1}
      role="alert"
      className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center"
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-[var(--severe-soft)] text-severe">
        <TriangleAlert aria-hidden="true" className="size-5" />
      </span>
      <p className="font-display text-base font-semibold text-foreground">{title}</p>
      {description ? (
        <p className="max-w-sm text-sm leading-relaxed text-foreground-muted">{description}</p>
      ) : null}
      {retryLabel && onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </GlassCard>
  );
}

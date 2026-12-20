import * as React from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  subtitle,
  badge,
  className,
}: {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto max-w-2xl space-y-4 text-center", className)}>
      {badge}
      <h1 className="font-display text-3xl font-bold tracking-tight text-balance text-foreground sm:text-4xl md:text-[2.75rem] md:leading-[1.1]">
        {title}
      </h1>
      {subtitle ? (
        <p className="mx-auto max-w-xl text-sm leading-relaxed text-balance text-foreground-muted sm:text-base">
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}

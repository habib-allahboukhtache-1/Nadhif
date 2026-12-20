import { CircleDashed, HeartHandshake, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SiteStatus, TimelineEvent } from "@/lib/types";

const ORDER: SiteStatus[] = ["reported", "verified", "claimed", "cleaned"];

const ICONS = {
  reported: MapPin,
  verified: ShieldCheck,
  claimed: HeartHandshake,
  cleaned: Sparkles,
} as const;

export function StepTimeline({
  timeline,
  statusLabels,
  pendingLabel,
  locale,
  className,
}: {
  timeline: TimelineEvent[];
  statusLabels: Record<SiteStatus, string>;
  pendingLabel: string;
  locale: string;
  className?: string;
}) {
  const formatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });

  return (
    <ol className={cn("space-y-1", className)}>
      {ORDER.map((status, index) => {
        const event = timeline.find((item) => item.status === status);
        const Icon = ICONS[status];
        const isLast = index === ORDER.length - 1;

        return (
          <li key={status} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full border",
                  event
                    ? "border-transparent bg-[var(--accent-soft)] text-accent"
                    : "border-[var(--border-subtle)] bg-[var(--glass-1-bg)] text-foreground-muted",
                )}
              >
                {event ? (
                  <Icon aria-hidden="true" className="size-4" />
                ) : (
                  <CircleDashed aria-hidden="true" className="size-4" />
                )}
              </span>
              {!isLast ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    "w-px flex-1",
                    event ? "bg-[var(--accent)]/35" : "bg-[var(--border-subtle)]",
                  )}
                />
              ) : null}
            </div>
            <div className={cn("min-w-0", isLast ? "pb-0" : "pb-6")}>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <p
                  className={cn(
                    "text-sm font-semibold",
                    event ? "text-foreground" : "text-foreground-muted",
                  )}
                >
                  {statusLabels[status]}
                </p>
                {event ? (
                  <time
                    dateTime={event.dateIso}
                    className="font-mono text-[10px] text-foreground-muted"
                  >
                    {formatter.format(new Date(event.dateIso))}
                  </time>
                ) : (
                  <span className="text-[10px] text-foreground-muted">{pendingLabel}</span>
                )}
              </div>
              {event ? (
                <>
                  <p className="mt-0.5 text-xs text-foreground-secondary">{event.actor}</p>
                  <p className="mt-1 text-xs leading-relaxed text-foreground-muted">{event.note}</p>
                </>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

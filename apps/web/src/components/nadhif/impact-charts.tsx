import type { ImpactMetricPoint } from "@/lib/types";

/** Lightweight, theme-aware SVG column chart. No charting library needed. */
export function WeeklyActivityChart({
  points,
  title,
  reportedLabel,
  clearedLabel,
  reportedLegend,
  clearedLegend,
}: {
  points: ImpactMetricPoint[];
  title: string;
  reportedLabel: string;
  clearedLabel: string;
  reportedLegend: string;
  clearedLegend: string;
}) {
  const width = 640;
  const height = 260;
  const padding = { top: 20, end: 12, bottom: 32, start: 34 };
  const plotW = width - padding.start - padding.end;
  const plotH = height - padding.top - padding.bottom;
  const maxValue = Math.max(1, ...points.flatMap((p) => [p.reported, p.cleaned]));
  const niceMax = Math.max(4, Math.ceil(maxValue / 4) * 4);
  const groupW = plotW / points.length;
  const barW = Math.min(22, groupW * 0.28);
  const gap = 6;

  const summary = points
    .map((p) => `${p.label}: ${reportedLabel} ${p.reported}, ${clearedLabel} ${p.cleaned}`)
    .join("; ");

  return (
    <figure className="space-y-3">
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-foreground">{title}</span>
        <span className="flex items-center gap-4 text-[11px] text-foreground-muted">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2 rounded-full bg-info" />
            {reportedLegend}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
            {clearedLegend}
          </span>
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${title}. ${summary}`}
        className="h-auto w-full"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
          const y = padding.top + plotH * (1 - fraction);
          return (
            <g key={fraction}>
              <line
                x1={padding.start}
                x2={width - padding.end}
                y1={y}
                y2={y}
                stroke="var(--border-subtle)"
                strokeDasharray={fraction === 0 ? undefined : "3 5"}
              />
              <text
                x={padding.start - 8}
                y={y + 3}
                textAnchor="end"
                fontSize="9"
                fill="var(--fg-muted)"
                fontFamily="var(--font-mono-loaded), monospace"
              >
                {Math.round(niceMax * fraction)}
              </text>
            </g>
          );
        })}
        {points.map((point, index) => {
          const groupX = padding.start + index * groupW;
          const center = groupX + groupW / 2;
          const reportedH = (point.reported / niceMax) * plotH;
          const clearedH = (point.cleaned / niceMax) * plotH;
          return (
            <g key={point.label}>
              <rect
                x={center - barW - gap / 2}
                y={padding.top + plotH - reportedH}
                width={barW}
                height={reportedH}
                rx="4"
                fill="var(--info)"
                opacity="0.85"
              />
              <rect
                x={center + gap / 2}
                y={padding.top + plotH - clearedH}
                width={barW}
                height={clearedH}
                rx="4"
                fill="var(--accent)"
              />
              <text
                x={center}
                y={height - 10}
                textAnchor="middle"
                fontSize="10"
                fill="var(--fg-muted)"
                fontFamily="var(--font-mono-loaded), monospace"
              >
                {point.label}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/** Horizontal category bars rendered with plain HTML for crisp text scaling. */
export function CategoryBreakdownChart({
  rows,
  title,
  categoryLabels,
}: {
  rows: Array<{ category: string; count: number; severity: 1 | 2 | 3 | 4 | 5 }>;
  title: string;
  categoryLabels: Record<string, string>;
}) {
  const max = Math.max(1, ...rows.map((row) => row.count));

  return (
    <figure className="space-y-4">
      <figcaption className="text-sm font-semibold text-foreground">{title}</figcaption>
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.category} className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-foreground-secondary">
                {categoryLabels[row.category] ?? row.category}
              </span>
              <span className="font-mono tabular-nums text-foreground-muted">{row.count}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[var(--border-subtle)]">
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{
                  width: `${Math.round((row.count / max) * 100)}%`,
                  backgroundColor: `var(--severity-${row.severity})`,
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}

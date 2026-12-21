"use client";

import { Cpu, ScanLine } from "lucide-react";
import { useTranslations } from "next-intl";
import { FauxMap } from "./faux-map";
import { DEMO_SITES } from "@/lib/mock/sites";

function StaticRing({ score, label }: { score: number; label: string }) {
  const size = 64;
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div
      role="img"
      aria-label={`${label}: ${score}/100`}
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--severity-5)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            filter: "drop-shadow(0 0 5px color-mix(in oklab, var(--severity-5) 45%, transparent))",
          }}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
          {score}
        </span>
        <span className="max-w-[80%] text-center text-[8px] leading-tight text-foreground-muted">
          {label}
        </span>
      </span>
    </div>
  );
}

/** Landing hero: a faux live map with floating glass detection panels. */
export function HeroMapPreview() {
  const t = useTranslations();
  const sites = DEMO_SITES.slice(0, 5);

  return (
    <div className="relative mx-auto aspect-[4/3] w-full max-w-xl sm:aspect-[5/4] lg:max-w-none">
      <div className="glass-2 glass-grain absolute inset-0 overflow-hidden rounded-2xl p-2">
        <div className="relative h-full w-full overflow-hidden rounded-xl">
          <FauxMap
            pins={sites.map((site) => ({
              id: site.id,
              x: site.mapX,
              y: site.mapY,
              severity: site.severity,
              label: t(`sites.${site.titleKey}`),
            }))}
            className="h-full"
            attribution={t("map.attribution")}
          />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_60%_40%,transparent_30%,var(--bg-canvas)_115%)] opacity-60" />
        </div>
      </div>

      {/* Floating detection panel */}
      <div
        className="nadhif-rise glass-3 glass-grain absolute -top-4 start-2 max-w-[230px] rounded-xl p-3 sm:-start-5"
        style={{ animationDelay: "120ms" }}
      >
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-full bg-[var(--accent-soft)] text-accent">
            <ScanLine aria-hidden="true" className="size-3.5" />
          </span>
          <p className="text-[11px] font-semibold leading-tight text-foreground">
            {t("landing.floatingDetected")}
          </p>
        </div>
        <ul className="mt-2.5 space-y-1.5">
          {[
            { key: "construction", level: 5, pct: 94 },
            { key: "plastic", level: 4, pct: 88 },
            { key: "metal", level: 3, pct: 79 },
          ].map((item) => (
            <li
              key={item.key}
              className="flex items-center gap-2 text-[10px] text-foreground-secondary"
            >
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full"
                style={{ backgroundColor: `var(--severity-${item.level})` }}
              />
              <span className="truncate">{t(`categories.${item.key}`)}</span>
              <span className="ms-auto font-mono tabular-nums text-foreground-muted">
                {item.pct}%
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Floating severity ring */}
      <div
        className="nadhif-rise glass-3 glass-grain absolute -bottom-5 end-2 flex items-center gap-3 rounded-xl p-3 sm:-end-4"
        style={{ animationDelay: "240ms" }}
      >
        <StaticRing score={92} label={t("detail.priorityScore")} />
        <div className="pe-1">
          <p className="text-[10px] font-semibold text-foreground">NDH-104</p>
          <p className="mt-0.5 max-w-28 text-[9px] leading-tight text-foreground-muted">
            {t("sites.site01")}
          </p>
        </div>
      </div>

      {/* Floating on-device chip */}
      <div
        className="nadhif-rise glass-2 absolute bottom-4 start-3 hidden items-center gap-1.5 rounded-full px-3 py-1.5 sm:flex"
        style={{ animationDelay: "340ms" }}
      >
        <Cpu aria-hidden="true" className="size-3 text-accent" />
        <span className="text-[10px] font-medium text-foreground-secondary">
          {t("landing.floatingOnDevice")}
        </span>
        <span
          aria-hidden="true"
          className="size-1.5 animate-pulse rounded-full bg-accent motion-reduce:animate-none"
        />
      </div>
    </div>
  );
}

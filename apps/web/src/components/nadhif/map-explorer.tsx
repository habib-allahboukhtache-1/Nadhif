"use client";

import { ArrowRight, MapPin, RotateCcw, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import { DEMO_SITES } from "@/lib/mock/sites";
import type { SiteStatus } from "@/lib/types";
import { SeverityBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { GlassCard } from "@/components/ui/glass-card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { FauxMap } from "./faux-map";

const STATUSES: SiteStatus[] = ["reported", "verified", "claimed", "cleaned"];

export function MapExplorer() {
  const t = useTranslations();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | SiteStatus>("all");
  const [minSeverity, setMinSeverity] = useState(1);
  const [selectedId, setSelectedId] = useState<string | undefined>(DEMO_SITES[0]?.id);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return DEMO_SITES.filter((site) => {
      if (status !== "all" && site.status !== status) return false;
      if (site.severity < minSeverity) return false;
      if (!needle) return true;
      return (
        site.area.toLowerCase().includes(needle) ||
        site.code.toLowerCase().includes(needle) ||
        t(`sites.${site.titleKey}`).toLowerCase().includes(needle)
      );
    }).sort((a, b) => b.priorityScore - a.priorityScore);
  }, [query, status, minSeverity, t]);

  const selected = filtered.find((site) => site.id === selectedId) ?? filtered[0];
  const hasFilters = query !== "" || status !== "all" || minSeverity > 1;

  function resetFilters() {
    setQuery("");
    setStatus("all");
    setMinSeverity(1);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      {/* Controls + ranked list */}
      <GlassCard
        elevation={2}
        className="order-2 flex flex-col gap-4 p-4 lg:order-1 lg:max-h-[640px]"
      >
        <div className="space-y-2">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-foreground-muted"
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("map.searchPlaceholder")}
              aria-label={t("map.searchPlaceholder")}
              className="ps-9"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Select
              aria-label={t("map.filterStatus")}
              value={status}
              onChange={(event) => setStatus(event.target.value as "all" | SiteStatus)}
            >
              <option value="all">{t("map.filterAll")}</option>
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {t(`status.${value}`)}
                </option>
              ))}
            </Select>
            <Select
              aria-label={t("map.filterSeverity")}
              value={minSeverity}
              onChange={(event) => setMinSeverity(Number(event.target.value))}
            >
              {[1, 2, 3, 4, 5].map((level) => (
                <option key={level} value={level}>
                  {`${level}+ · ${t(`severity.${level as 1 | 2 | 3 | 4 | 5}`)}`}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wide text-foreground-secondary">
            {t("map.listTitle")}
            <span className="ms-1.5 font-mono text-[10px] font-normal text-foreground-muted">
              ({filtered.length})
            </span>
          </h2>
          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="h-7 px-2 text-[11px]"
            >
              <RotateCcw aria-hidden="true" className="size-3" />
              {t("map.resetFilters")}
            </Button>
          ) : null}
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title={t("map.emptyTitle")}
            description={t("map.emptyBody")}
            action={
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                {t("map.resetFilters")}
              </Button>
            }
          />
        ) : (
          <ul
            className="flex flex-col gap-1.5 overflow-y-auto pe-1 lg:min-h-0 lg:flex-1"
            aria-label={t("map.listTitle")}
          >
            {filtered.map((site) => {
              const active = selected?.id === site.id;
              return (
                <li key={site.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(site.id)}
                    aria-pressed={active}
                    className={`w-full rounded-lg border p-3 text-start transition-colors duration-200 focus-visible:outline-none ${
                      active
                        ? "border-accent/50 bg-[var(--accent-soft)]"
                        : "border-transparent bg-[var(--glass-1-bg)] hover:border-[var(--border-subtle)]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: `var(--severity-${site.severity})` }}
                      />
                      <span className="truncate text-xs font-semibold text-foreground">
                        {t(`sites.${site.titleKey}`)}
                      </span>
                      <span className="ms-auto font-mono text-[10px] text-foreground-muted">
                        {site.code}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <StatusBadge status={site.status} label={t(`status.${site.status}`)} />
                      <SeverityBadge level={site.severity} label={t(`severity.${site.severity}`)} />
                      <span className="ms-auto font-mono text-[10px] tabular-nums text-foreground-muted">
                        #{site.priorityScore}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </GlassCard>

      {/* Map canvas */}
      <div className="order-1 lg:order-2">
        <GlassCard
          elevation={1}
          className="relative h-[380px] overflow-hidden p-1.5 sm:h-[460px] lg:h-[640px]"
        >
          <div className="relative h-full w-full overflow-hidden rounded-lg">
            <FauxMap
              sites={filtered}
              selectedId={selected?.id}
              onSelect={setSelectedId}
              getLabel={(site) => t(`sites.${site.titleKey}`)}
              attribution={t("map.attribution")}
            />
            {selected ? (
              <div className="glass-3 glass-grain absolute inset-x-2 bottom-6 rounded-xl p-3 sm:inset-x-3 sm:bottom-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-full bg-[var(--accent-soft)] text-accent">
                    <MapPin aria-hidden="true" className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-foreground">
                      {t(`sites.${selected.titleKey}`)}
                    </p>
                    <p className="truncate text-[10px] text-foreground-muted">{selected.area}</p>
                  </div>
                  <Button asChild size="sm">
                    <Link prefetch={false} href={`/sites/${selected.id}`}>
                      {t("map.openDetail")}
                      <ArrowRight aria-hidden="true" className="rtl:rotate-180" />
                    </Link>
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}

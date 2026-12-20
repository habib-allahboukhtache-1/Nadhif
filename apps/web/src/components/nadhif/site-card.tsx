import { ArrowUpRight, MapPin } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { WasteSite } from "@/lib/types";
import { SeverityBadge, StatusBadge } from "@/components/ui/badge";
import { GlassCard } from "@/components/ui/glass-card";
import { SiteScene } from "./site-scene";

export function SiteCard({ site }: { site: WasteSite }) {
  return <SiteCardContent site={site} />;
}

async function SiteCardContent({ site }: { site: WasteSite }) {
  const t = await getTranslations();

  return (
    <Link
      prefetch={false}
      href={`/sites/${site.id}`}
      className="group block rounded-xl focus-visible:outline-none"
      aria-label={`${t(`sites.${site.titleKey}`)} — ${t("landing.openSite")}`}
    >
      <GlassCard
        elevation={1}
        className="flex h-full flex-col overflow-hidden transition-[transform,border-color,box-shadow] duration-300 group-hover:-translate-y-1 group-hover:border-[var(--glass-border-strong)] group-focus-visible:ring-2 group-focus-visible:ring-accent"
      >
        <div className="relative aspect-[16/9] overflow-hidden border-b border-[var(--border-subtle)]">
          <SiteScene
            variant={site.sceneVariant}
            cleaned={site.status === "cleaned"}
            label={`${t(`sites.${site.titleKey}`)} (demo illustration)`}
          />
          <div className="absolute top-2.5 start-2.5 flex flex-wrap gap-1.5">
            <StatusBadge status={site.status} label={t(`status.${site.status}`)} />
          </div>
          <span className="absolute top-2.5 end-2.5 rounded-full bg-black/40 px-2 py-0.5 font-mono text-[10px] text-white backdrop-blur-sm">
            {site.code}
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-3 p-4">
          <div className="space-y-1">
            <h3 className="font-display text-[15px] font-semibold leading-snug text-foreground">
              {t(`sites.${site.titleKey}`)}
            </h3>
            <p className="flex items-center gap-1 text-xs text-foreground-muted">
              <MapPin aria-hidden="true" className="size-3 shrink-0" />
              <span className="truncate">{site.area}</span>
            </p>
          </div>
          <div className="mt-auto flex items-center justify-between gap-2">
            <SeverityBadge level={site.severity} label={t(`severity.${site.severity}`)} />
            <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-foreground-muted">
              {site.priorityScore}
              <ArrowUpRight
                aria-hidden="true"
                className="size-3 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            </span>
          </div>
        </div>
      </GlassCard>
    </Link>
  );
}

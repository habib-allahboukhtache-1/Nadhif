import { Cpu, Database, Globe2, Map as MapIcon, ShieldCheck, Smartphone } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { GlassCard } from "@/components/ui/glass-card";
import { LogoMark } from "@/components/brand/logo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "about" });
  return { title: t("title") };
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  const ta = await getTranslations("about");

  const problemPoints = [
    { icon: Globe2, key: "itemFrontend" },
    { icon: MapIcon, key: "itemMap" },
    { icon: Database, key: "itemData" },
    { icon: Cpu, key: "itemCv" },
  ] as const;

  const roadmap = ["phase1", "phase2", "phase3", "phase4", "phase5", "phase6", "phase7"] as const;

  return (
    <div className="space-y-10">
      <PageHeader title={ta("title")} subtitle={ta("subtitle")} badge={<LogoMark size="lg" />} />

      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard elevation={1} className="space-y-3 p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">
            {ta("problemTitle")}
          </h2>
          <p className="text-sm leading-relaxed text-foreground-muted">{ta("problemBody")}</p>
        </GlassCard>
        <GlassCard elevation={1} className="space-y-3 p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">{ta("howTitle")}</h2>
          <p className="text-sm leading-relaxed text-foreground-muted">{ta("howBody")}</p>
        </GlassCard>
        <GlassCard elevation={1} className="space-y-3 p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">
            {ta("successTitle")}
          </h2>
          <p className="text-sm leading-relaxed text-foreground-muted">{ta("successBody")}</p>
        </GlassCard>
        <GlassCard elevation={2} className="space-y-4 p-6">
          <h2 className="font-display text-lg font-semibold text-foreground">
            {ta("constraintsTitle")}
          </h2>
          <ul className="space-y-3">
            {problemPoints.map((point) => {
              const Icon = point.icon;
              return (
                <li
                  key={point.key}
                  className="flex items-start gap-3 text-sm text-foreground-secondary"
                >
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-accent">
                    <Icon aria-hidden="true" className="size-3.5" />
                  </span>
                  {ta(point.key)}
                </li>
              );
            })}
          </ul>
        </GlassCard>
      </div>

      <GlassCard elevation={1} className="space-y-4 p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
          <Smartphone aria-hidden="true" className="size-4 text-accent" />
          {ta("roadmapTitle")}
        </h2>
        <ol className="grid gap-2 sm:grid-cols-2">
          {roadmap.map((key, index) => (
            <li
              key={key}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs ${
                index === 0
                  ? "bg-[var(--accent-soft)] font-semibold text-accent"
                  : "bg-[var(--glass-1-bg)] text-foreground-muted"
              }`}
            >
              <ShieldCheck aria-hidden="true" className="size-3.5 shrink-0" />
              {ta(key)}
            </li>
          ))}
        </ol>
      </GlassCard>

      <p className="text-center text-[11px] text-foreground-muted">{t("demo.banner")}</p>
    </div>
  );
}

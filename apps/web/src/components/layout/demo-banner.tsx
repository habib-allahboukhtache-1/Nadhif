import { FlaskConical } from "lucide-react";
import { getTranslations } from "next-intl/server";

/** Honest demo-data label. Every screen backed by mock data renders this. */
export async function DemoBanner({ long = false }: { long?: boolean }) {
  const t = await getTranslations("demo");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--warning)]/30 bg-[var(--warning-soft)] px-3 py-1 text-[11px] font-semibold text-warning">
        <FlaskConical aria-hidden="true" className="size-3" />
        {t("badge")}
      </span>
      {long ? <p className="text-xs text-foreground-muted">{t("banner")}</p> : null}
    </div>
  );
}

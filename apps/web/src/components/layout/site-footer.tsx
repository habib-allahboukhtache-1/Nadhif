import { getTranslations } from "next-intl/server";
import { Globe, Heart } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Link } from "@/i18n/navigation";

export async function SiteFooter() {
  const t = await getTranslations();

  return (
    <footer className="mx-auto mt-20 w-full max-w-6xl px-4 pb-28 lg:pb-12">
      <div className="glass-1 glass-grain rounded-2xl px-6 py-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <Logo variant="bilingual" size="md" arabicName={t("brand.arabicName")} />
            <p className="max-w-xs text-sm text-foreground-muted">{t("footer.tagline")}</p>
          </div>
          <nav aria-label={t("footer.links")} className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Link
              prefetch={false}
              href="/map"
              className="text-foreground-secondary transition-colors hover:text-accent"
            >
              {t("nav.map")}
            </Link>
            <Link
              prefetch={false}
              href="/about"
              className="text-foreground-secondary transition-colors hover:text-accent"
            >
              {t("nav.about")}
            </Link>
            <Link
              prefetch={false}
              href="/brand"
              className="text-foreground-secondary transition-colors hover:text-accent"
            >
              {t("nav.brand")}
            </Link>
            <Link
              prefetch={false}
              href="/design"
              className="text-foreground-secondary transition-colors hover:text-accent"
            >
              {t("nav.design")}
            </Link>
            <a
              href="https://github.com/habib-allahboukhtache-1/Nadhif"
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1.5 text-foreground-secondary transition-colors hover:text-accent"
            >
              <Globe aria-hidden="true" className="size-4" />
              GitHub
            </a>
          </nav>
        </div>
        <div className="mt-8 flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-5 text-xs text-foreground-muted sm:flex-row sm:items-center sm:justify-between">
          <p>{t("footer.note")}</p>
          <p className="inline-flex items-center gap-1.5">
            <Heart aria-hidden="true" className="size-3 text-severe" />
            Nadhif · نظيف
          </p>
        </div>
      </div>
    </footer>
  );
}

"use client";

import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";

/**
 * Native select keeps the language switcher tiny (no popover library) while
 * remaining fully keyboard and screen-reader accessible.
 */
export function LanguageSwitcher() {
  const t = useTranslations("locale");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  function onLocaleChange(nextLocale: string) {
    router.replace(pathname, { locale: nextLocale as AppLocale });
  }

  return (
    <label className="inline-flex h-8 items-center gap-1 rounded-full px-1.5 text-xs font-semibold text-foreground-secondary transition-colors hover:bg-[var(--accent-soft)] hover:text-foreground focus-within:ring-2 focus-within:ring-accent">
      <Languages aria-hidden="true" className="size-4" />
      <span className="sr-only">{t("label")}</span>
      <select
        value={locale}
        onChange={(event) => onLocaleChange(event.target.value)}
        aria-label={t("label")}
        className="cursor-pointer appearance-none bg-transparent py-1 uppercase text-inherit focus:outline-none"
      >
        {routing.locales.map((code) => (
          <option key={code} value={code} className="bg-[var(--glass-3-solid)] text-foreground">
            {code}
          </option>
        ))}
      </select>
    </label>
  );
}

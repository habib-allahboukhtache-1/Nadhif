"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./command-palette";
import { AuthMenu } from "./auth-menu";
import { LanguageSwitcher } from "./language-switcher";
import { ALL_NAV } from "./nav-items";
import { ThemeSwitcher } from "./theme-switcher";

export function SiteHeader() {
  const t = useTranslations();
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 w-full pt-3">
      <div className="mx-auto w-full max-w-6xl px-4">
        <div className="glass-2 glass-grain flex h-14 items-center gap-2 rounded-full px-3 sm:px-4">
          <Link
            prefetch={false}
            href="/"
            aria-label={t("brand.name")}
            className="rounded-full focus-visible:outline-none"
          >
            <Logo variant="horizontal" size="md" arabicName={t("brand.arabicName")} />
          </Link>

          <nav aria-label="Primary" className="mx-auto hidden items-center gap-0.5 lg:flex">
            {ALL_NAV.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href.split("/").slice(0, 2).join("/"));
              return (
                <Link
                  key={item.href}
                  prefetch={false}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors duration-200",
                    active
                      ? "bg-[var(--accent-soft)] text-accent"
                      : "text-foreground-secondary hover:bg-[var(--glass-1-bg)] hover:text-foreground",
                  )}
                >
                  {t(`nav.${item.key}`)}
                </Link>
              );
            })}
          </nav>

          <div className="ms-auto flex items-center gap-1 lg:ms-0">
            <CommandPalette />
            <AuthMenu />
            <LanguageSwitcher />
            <ThemeSwitcher />
          </div>
        </div>
      </div>
    </header>
  );
}

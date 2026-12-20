"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { PRIMARY_NAV } from "./nav-items";

export function MobileTabBar() {
  const t = useTranslations();
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary mobile"
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <div className="glass-2 glass-grain mx-auto flex max-w-md items-end justify-between rounded-2xl px-2 pb-1.5 pt-2">
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const isReport = item.key === "report";
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href.split("/").slice(0, 2).join("/"));

          if (isReport) {
            return (
              <Link
                key={item.href}
                prefetch={false}
                href={item.href}
                aria-label={t("nav.report")}
                className="-mt-6 flex flex-col items-center gap-1 rounded-full focus-visible:outline-none"
              >
                <span className="flex size-13 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-[0_10px_28px_-6px_var(--accent-glow)] ring-4 ring-[var(--bg-canvas)] transition-transform duration-200 active:scale-95">
                  <Icon aria-hidden="true" className="size-6" />
                </span>
                <span className="text-[10px] font-medium text-foreground-secondary">
                  {t("nav.report")}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={item.href}
              prefetch={false}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1 text-[10px] font-medium transition-colors",
                active ? "text-accent" : "text-foreground-muted hover:text-foreground",
              )}
            >
              <Icon aria-hidden="true" className="size-5" />
              {t(`nav.${item.key}`)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

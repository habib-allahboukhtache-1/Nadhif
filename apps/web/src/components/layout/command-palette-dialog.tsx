"use client";

import { Command } from "cmdk";
import { ArrowUpRight, Search } from "lucide-react";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import * as React from "react";
import { LogoMark } from "@/components/brand/logo";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useRouter } from "@/i18n/navigation";
import { DEMO_SITES } from "@/lib/mock/sites";
import { ALL_NAV } from "./nav-items";

export function CommandPaletteDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();

  function go(href: string) {
    onOpenChange(false);
    router.push(href);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[18%] max-w-xl translate-y-0 p-0">
        <DialogTitle className="sr-only">{t("nav.openPalette")}</DialogTitle>
        <Command
          loop
          className="flex flex-col overflow-hidden rounded-2xl"
          label={t("nav.openPalette")}
        >
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4">
            <Search aria-hidden="true" className="size-4 shrink-0 text-foreground-muted" />
            <Command.Input
              autoFocus
              placeholder={t("palette.placeholder")}
              className="h-12 w-full bg-transparent text-sm text-foreground placeholder:text-foreground-muted focus:outline-none"
            />
          </div>
          <Command.List className="max-h-80 overflow-y-auto p-2">
            <Command.Empty className="px-3 py-6 text-center text-sm text-foreground-muted">
              {t("palette.empty")}
            </Command.Empty>

            <Command.Group
              heading={t("palette.pagesGroup")}
              className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-foreground-muted"
            >
              {ALL_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <Command.Item
                    key={item.href}
                    value={t(`nav.${item.key}`)}
                    onSelect={() => go(item.href)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-foreground-secondary data-[selected=true]:bg-[var(--accent-soft)] data-[selected=true]:text-foreground"
                  >
                    <Icon aria-hidden="true" className="size-4" />
                    {t(`nav.${item.key}`)}
                    <ArrowUpRight aria-hidden="true" className="ms-auto size-3.5 opacity-40" />
                  </Command.Item>
                );
              })}
            </Command.Group>

            <Command.Group
              heading={t("palette.sitesGroup")}
              className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-foreground-muted"
            >
              {DEMO_SITES.slice(0, 4).map((site) => (
                <Command.Item
                  key={site.id}
                  value={`${site.code} ${site.area}`}
                  onSelect={() => go(`/sites/${site.id}`)}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-foreground-secondary data-[selected=true]:bg-[var(--accent-soft)] data-[selected=true]:text-foreground"
                >
                  <LogoMark size="sm" className="size-4" />
                  <span className="truncate">{t(`sites.${site.titleKey}`)}</span>
                  <span className="ms-auto font-mono text-[10px] text-foreground-muted">
                    {site.code}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group
              heading={t("palette.actionsGroup")}
              className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-foreground-muted"
            >
              <Command.Item
                value={t("palette.toggleTheme")}
                onSelect={() => {
                  setTheme(resolvedTheme === "dark" ? "light" : "dark");
                  onOpenChange(false);
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-foreground-secondary data-[selected=true]:bg-[var(--accent-soft)] data-[selected=true]:text-foreground"
              >
                <span className="size-4 rounded-full border border-[var(--border-strong)] bg-[linear-gradient(135deg,var(--fg-primary)_50%,transparent_50%)]" />
                {t("palette.toggleTheme")}
              </Command.Item>
            </Command.Group>
          </Command.List>
          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-4 py-2 text-[10px] text-foreground-muted">
            <span>{t("palette.shortcutHint")}</span>
            <span className="font-mono">Nadhif</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

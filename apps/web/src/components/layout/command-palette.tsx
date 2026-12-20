"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import * as React from "react";

// cmdk + Radix Dialog are only fetched the first time the palette opens,
// keeping them out of the initial landing-page bundle.
const CommandPaletteDialog = dynamic(
  () => import("./command-palette-dialog").then((mod) => mod.CommandPaletteDialog),
  { ssr: false },
);

export function CommandPalette() {
  const t = useTranslations();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("nav.openPalette")}
        className="glass-1 inline-flex h-8 items-center gap-2 rounded-full px-3 text-xs text-foreground-muted transition-colors hover:text-foreground"
      >
        <Search aria-hidden="true" className="size-3.5" />
        <span className="hidden xl:inline">{t("palette.placeholder")}</span>
        <kbd className="hidden rounded border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-[10px] xl:inline">
          ⌘K
        </kbd>
      </button>
      {open ? <CommandPaletteDialog open={open} onOpenChange={setOpen} /> : null}
    </>
  );
}

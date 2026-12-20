"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/**
 * Renders both icons and lets the `dark` class decide which is visible, so
 * there is no hydration mismatch and no mounted-state effect.
 */
export function ThemeSwitcher() {
  const t = useTranslations("theme");
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={t("toggle")}
      title={t("toggle")}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Moon aria-hidden="true" className="hidden dark:block" />
      <Sun aria-hidden="true" className="dark:hidden" />
    </Button>
  );
}

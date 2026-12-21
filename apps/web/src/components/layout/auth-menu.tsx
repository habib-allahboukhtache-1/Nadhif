"use client";

import { UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";
import { SignInSheet } from "./sign-in-sheet";

export function AuthMenu() {
  const t = useTranslations("auth");
  const { status, user, isAnonymous } = useAuth();
  const [open, setOpen] = React.useState(false);

  const label = !user ? t("signIn") : isAnonymous ? t("guest") : (user.email ?? t("account"));

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label}
        title={label}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-xs font-medium text-foreground-secondary transition-colors hover:bg-[var(--accent-soft)] hover:text-foreground focus-visible:outline-none",
          status === "loading" && "opacity-60",
        )}
      >
        <span className="relative flex items-center justify-center">
          <UserRound aria-hidden="true" className="size-4" />
          {isAnonymous ? (
            <span
              aria-hidden="true"
              className="absolute -end-1 -top-0.5 size-1.5 rounded-full bg-warning"
            />
          ) : null}
        </span>
        <span className="hidden max-w-24 truncate md:inline">
          {isAnonymous ? t("guest") : user?.email ? user.email.split("@")[0] : t("signIn")}
        </span>
      </button>
      <SignInSheet open={open} onOpenChange={setOpen} />
    </>
  );
}

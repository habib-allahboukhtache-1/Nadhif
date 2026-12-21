"use client";

import { MailCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";

export function SignInSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("auth");
  const { user, isAnonymous, requestEmailCode, verifyEmailCode, signOut } = useAuth();
  const [email, setEmail] = React.useState("");
  const [code, setCode] = React.useState("");
  const [phase, setPhase] = React.useState<"email" | "code">("email");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const emailId = React.useId();
  const codeId = React.useId();

  async function sendCode(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await requestEmailCode(email);
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setPhase("code");
    toast.success(t("codeSentTitle"), { description: t("codeSentBody") });
  }

  async function verifyCode(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await verifyEmailCode(email, code);
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    toast.success(t("upgradedTitle"), { description: t("upgradedBody") });
    onOpenChange(false);
    setPhase("email");
    setCode("");
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="end" className="gap-5">
        <div className="space-y-1.5 pe-8">
          <SheetTitle>{t("title")}</SheetTitle>
          <SheetDescription>{t("subtitle")}</SheetDescription>
        </div>

        <div className="rounded-lg bg-[var(--glass-1-bg)] px-4 py-3 text-xs text-foreground-secondary">
          {user ? (
            <p>{isAnonymous ? t("guest") : `${t("signedInAs")} ${user.email ?? t("account")}`}</p>
          ) : (
            <p>{t("notSignedIn")}</p>
          )}
        </div>

        {phase === "email" ? (
          <form onSubmit={sendCode} className="space-y-3">
            <div>
              <Label htmlFor={emailId}>{t("emailLabel")}</Label>
              <Input
                id={emailId}
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t("emailPlaceholder")}
              />
            </div>
            <Button type="submit" disabled={pending} className="w-full">
              <MailCheck aria-hidden="true" />
              {pending ? t("sending") : t("sendCode")}
            </Button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="space-y-3">
            <div>
              <Label htmlFor={codeId}>{t("codeLabel")}</Label>
              <Input
                id={codeId}
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder={t("codePlaceholder")}
                className="font-mono tracking-[0.3em]"
              />
              <p className="mt-1.5 text-[11px] text-foreground-muted">{t("codeHint")}</p>
            </div>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? t("verifying") : t("verify")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                setPhase("email");
                setError(null);
              }}
            >
              {t("changeEmail")}
            </Button>
          </form>
        )}

        {error ? (
          <p role="alert" className="text-xs leading-relaxed text-severe">
            {error}
          </p>
        ) : null}

        <p className="text-[11px] leading-relaxed text-foreground-muted">{t("rateLimitNote")}</p>

        {user ? (
          <Button
            variant="ghost"
            size="sm"
            className="mt-auto"
            onClick={async () => {
              await signOut();
              onOpenChange(false);
            }}
          >
            {t("signOut")}
          </Button>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

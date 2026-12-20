import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/brand/logo";

export default async function NotFound() {
  const t = await getTranslations();
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
      <LogoMark size="xl" />
      <p className="font-mono text-xs text-foreground-muted">404</p>
      <h1 className="font-display text-2xl font-bold text-foreground">
        {t("detail.notFoundTitle")}
      </h1>
      <p className="max-w-sm text-sm text-foreground-muted">{t("detail.notFoundBody")}</p>
      <Button asChild variant="secondary">
        <Link href="/">{t("nav.home")}</Link>
      </Button>
    </div>
  );
}

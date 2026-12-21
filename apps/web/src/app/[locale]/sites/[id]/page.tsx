import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MotionProvider } from "@/components/providers/motion-provider";
import { SiteDetailView } from "@/components/nadhif/site-detail-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale });
  return { title: t("detail.metaTitle") };
}

export default async function SiteDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  return (
    <MotionProvider>
      <SiteDetailView siteId={id} />
    </MotionProvider>
  );
}

import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DemoBanner } from "@/components/layout/demo-banner";
import { PageHeader } from "@/components/layout/page-header";
import { MotionProvider } from "@/components/providers/motion-provider";
import { ReportWizard } from "@/components/nadhif/report-wizard";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "report" });
  return { title: t("title") };
}

export default async function NewReportPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("report");

  return (
    <div className="space-y-8">
      <PageHeader title={t("title")} subtitle={t("subtitle")} badge={<DemoBanner />} />
      <MotionProvider>
        <Suspense fallback={null}>
          <ReportWizard />
        </Suspense>
      </MotionProvider>
    </div>
  );
}

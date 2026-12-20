"use client";

import { Bell, Info, Layers, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Badge, SeverityBadge, StatusBadge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { Tooltip } from "@/components/ui/tooltip";
import { BeforeAfterSlider } from "@/components/nadhif/before-after-slider";
import { DetectionOverlay } from "@/components/nadhif/detection-overlay";
import { SeverityRing } from "@/components/nadhif/severity-ring";
import { SiteScene } from "@/components/nadhif/site-scene";
import { StatTile } from "@/components/nadhif/stat-tile";
import { StepTimeline } from "@/components/nadhif/step-timeline";
import { DEMO_SITES } from "@/lib/mock/sites";

const site = DEMO_SITES[0];

export function DesignShowcase() {
  const t = useTranslations();
  const tp = useTranslations("designPage");
  const [category, setCategory] = React.useState("plastic");

  const categoryLabels = Object.fromEntries(
    ["plastic", "construction", "household", "metal", "organic", "mixed"].map((key) => [
      key,
      t(`categories.${key}`),
    ]),
  );

  return (
    <div className="space-y-8">
      {/* Controls */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="glass-1 glass-grain space-y-4 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-foreground">{tp("controlsTitle")}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="demo-input">{t("report.areaLabel")}</Label>
              <Input id="demo-input" placeholder={t("report.areaPlaceholder")} />
            </div>
            <div>
              <Label htmlFor="demo-select">{t("report.categoryLabel")}</Label>
              <Select
                id="demo-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {Object.entries(categoryLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <Tabs defaultValue="severity">
            <TabsList aria-label={tp("controlsTitle")}>
              <TabsTrigger value="severity">{t("severity.label")}</TabsTrigger>
              <TabsTrigger value="status">{t("map.filterStatus")}</TabsTrigger>
              <TabsTrigger value="category">{t("detail.category")}</TabsTrigger>
            </TabsList>
            <TabsContent value="severity" className="flex flex-wrap gap-1.5">
              {[1, 2, 3, 4, 5].map((level) => (
                <SeverityBadge
                  key={level}
                  level={level as 1 | 2 | 3 | 4 | 5}
                  label={t(`severity.${level as 1 | 2 | 3 | 4 | 5}`)}
                />
              ))}
            </TabsContent>
            <TabsContent value="status" className="flex flex-wrap gap-1.5">
              {(["reported", "verified", "claimed", "cleaned"] as const).map((status) => (
                <StatusBadge key={status} status={status} label={t(`status.${status}`)} />
              ))}
            </TabsContent>
            <TabsContent value="category" className="flex flex-wrap gap-1.5">
              {Object.entries(categoryLabels).map(([key, label]) => (
                <Badge key={key} variant="neutral">
                  {label}
                </Badge>
              ))}
            </TabsContent>
          </Tabs>
        </div>

        <div className="glass-1 glass-grain space-y-4 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-foreground">{tp("buttonsTitle")}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <Button>{t("landing.ctaReport")}</Button>
            <Button variant="secondary">{t("report.choosePhoto")}</Button>
            <Button variant="outline">{t("map.resetFilters")}</Button>
            <Button variant="soft">{t("detail.claimCta")}</Button>
            <Button variant="ghost">{t("report.back")}</Button>
            <Button size="icon" aria-label={t("nav.report")}>
              <Sparkles aria-hidden="true" />
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Tooltip content={tp("tooltipBody")}>
              <Button variant="outline" size="sm">
                {tp("tooltipLabel")}
              </Button>
            </Tooltip>

            <Dialog>
              <DialogTrigger asChild>
                <Button variant="secondary" size="sm">
                  {tp("dialogTrigger")}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogTitle>{tp("dialogTrigger")}</DialogTitle>
                <DialogDescription>{t("demo.banner")}</DialogDescription>
              </DialogContent>
            </Dialog>

            <Sheet>
              <SheetTrigger asChild>
                <Button variant="secondary" size="sm">
                  {tp("sheetTrigger")}
                </Button>
              </SheetTrigger>
              <SheetContent side="end">
                <SheetTitle>{tp("sheetTrigger")}</SheetTitle>
                <SheetDescription>{t("demo.banner")}</SheetDescription>
              </SheetContent>
            </Sheet>

            <Button variant="secondary" size="sm" onClick={() => toast(tp("toastSample"))}>
              <Bell aria-hidden="true" />
              {tp("toastTrigger")}
            </Button>
          </div>
        </div>
      </div>

      {/* Severity rings */}
      <div className="glass-1 glass-grain rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground">{t("severity.label")}</h3>
        <div className="mt-4 flex flex-wrap items-center justify-around gap-4">
          {[1, 2, 3, 4, 5].map((level) => (
            <div key={level} className="flex flex-col items-center gap-2">
              <SeverityRing
                level={level as 1 | 2 | 3 | 4 | 5}
                score={level * 18}
                size={82}
                strokeWidth={7}
              />
              <span className="text-[10px] text-foreground-muted">
                {t(`severity.${level as 1 | 2 | 3 | 4 | 5}`)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Stat tiles */}
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label={t("impact.reports")} value={48} icon={<Layers className="size-4" />} />
        <StatTile label={t("impact.volume")} value={142} suffix="m³" decimals={0} />
        <StatTile
          label={t("impact.medianClear")}
          value={29}
          suffix={t("impact.hours")}
          accent="var(--warning)"
        />
      </div>

      {/* Before/after + detection */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="glass-1 glass-grain space-y-3 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-foreground">{t("detail.compareTitle")}</h3>
          {site ? (
            <BeforeAfterSlider
              beforeLabel={t("detail.beforeLabel")}
              afterLabel={t("detail.afterLabel")}
              before={<SiteScene variant={site.sceneVariant} label="before demo" />}
              after={<SiteScene variant={site.sceneVariant} cleaned label="after demo" />}
            />
          ) : null}
        </div>
        <div className="glass-1 glass-grain space-y-3 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-foreground">{t("detail.detectionsTitle")}</h3>
          {site ? (
            <DetectionOverlay
              detections={site.detections}
              categoryLabels={categoryLabels}
              className="aspect-[16/10]"
            >
              <SiteScene variant={site.sceneVariant} label="detection demo" />
            </DetectionOverlay>
          ) : null}
        </div>
      </div>

      {/* Timeline + error state */}
      <div className="grid gap-4 md:grid-cols-2">
        {site ? (
          <div className="glass-1 glass-grain rounded-xl p-5">
            <h3 className="text-sm font-semibold text-foreground">{t("detail.timelineTitle")}</h3>
            <div className="mt-4">
              <StepTimeline
                timeline={site.timeline}
                locale="en"
                statusLabels={{
                  reported: t("status.reported"),
                  verified: t("status.verified"),
                  claimed: t("status.claimed"),
                  cleaned: t("status.cleaned"),
                }}
                pendingLabel={t("detail.pending")}
              />
            </div>
          </div>
        ) : null}
        <div className="space-y-3">
          <ErrorState
            title={t("errors.genericTitle")}
            description={t("errors.genericBody")}
            retryLabel={t("errors.retry")}
            onRetry={() => toast.info(t("errors.retry"))}
          />
          <p className="flex items-center gap-1.5 px-1 text-[11px] text-foreground-muted">
            <Info aria-hidden="true" className="size-3" />
            {tp("statesTitle")}
          </p>
        </div>
      </div>
    </div>
  );
}

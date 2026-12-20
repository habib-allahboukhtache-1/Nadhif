export type SeverityLevel = 1 | 2 | 3 | 4 | 5;

export type SiteStatus = "reported" | "verified" | "claimed" | "cleaned";

export type WasteCategory =
  | "plastic"
  | "construction"
  | "household"
  | "metal"
  | "organic"
  | "mixed";

export interface DetectionBox {
  id: string;
  labelKey: WasteCategory;
  confidence: number;
  /** Normalized coordinates [0..100] as percentages inside the image container */
  x: number;
  y: number;
  width: number;
  height: number;
  severity: SeverityLevel;
}

export interface TimelineEvent {
  status: SiteStatus;
  dateIso: string;
  actor: string;
  note: string;
}

export interface WasteSite {
  id: string;
  code: string;
  titleKey: string;
  area: string;
  lat: number;
  lng: number;
  /** Faux map normalized position [0..100] for Phase 1 canvas */
  mapX: number;
  mapY: number;
  status: SiteStatus;
  severity: SeverityLevel;
  priorityScore: number;
  estimatedVolumeM3: number;
  primaryCategory: WasteCategory;
  reportedAt: string;
  reporterHandle: string;
  claimedBy?: string;
  detections: DetectionBox[];
  sceneVariant: "lot" | "wadi" | "roadside" | "park" | "market" | "coast";
  timeline: TimelineEvent[];
}

export interface ImpactMetricPoint {
  label: string;
  reported: number;
  cleaned: number;
}

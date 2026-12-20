import type { ImpactMetricPoint, WasteCategory } from "../types";

/**
 * DEMO DATA ONLY — Illustrative series for the Phase 1 Impact dashboard UI.
 * Real counts will be queried from verified Supabase records in Phase 5.
 */
export const DEMO_IMPACT_SUMMARY = {
  demoReports: 48,
  demoCleared: 31,
  demoVolumeM3: 142,
  demoVolunteers: 19,
  medianClearHours: 29,
};

export const DEMO_WEEKLY_ACTIVITY: ImpactMetricPoint[] = [
  { label: "W1", reported: 6, cleaned: 3 },
  { label: "W2", reported: 8, cleaned: 5 },
  { label: "W3", reported: 7, cleaned: 6 },
  { label: "W4", reported: 10, cleaned: 6 },
  { label: "W5", reported: 9, cleaned: 7 },
  { label: "W6", reported: 8, cleaned: 4 },
];

export const DEMO_CATEGORY_BREAKDOWN: Array<{
  category: WasteCategory;
  count: number;
  severity: 1 | 2 | 3 | 4 | 5;
}> = [
  { category: "plastic", count: 16, severity: 4 },
  { category: "construction", count: 11, severity: 5 },
  { category: "household", count: 9, severity: 3 },
  { category: "mixed", count: 6, severity: 4 },
  { category: "organic", count: 4, severity: 2 },
  { category: "metal", count: 2, severity: 3 },
];

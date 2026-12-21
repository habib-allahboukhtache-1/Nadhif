import { z } from "zod";

/** Shared zod schemas for RPC inputs and outputs. */

export const detectionSchema = z.object({
  class: z.string().min(2).max(40),
  confidence: z.number().min(0).max(1),
  bbox: z.tuple([
    z.number().min(0).max(1),
    z.number().min(0).max(1),
    z.number().min(0).max(1),
    z.number().min(0).max(1),
  ]),
});

export const detectionsSchema = z.array(detectionSchema).max(100);

export const submitReportInputSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyM: z.number().min(0).max(500),
  photoPath: z.string().min(10).max(200),
  photoWidth: z.number().int().positive().max(4096),
  photoHeight: z.number().int().positive().max(4096),
  detections: detectionsSchema,
  note: z.string().max(500).optional(),
  capturedAt: z.string().datetime().optional(),
  modelVersion: z
    .string()
    .regex(/^[A-Za-z0-9._-]{1,40}$/)
    .optional(),
  userEdited: z.boolean().optional(),
});

export const submitReportResultSchema = z.object({
  site_id: z.string().uuid(),
  report_id: z.string().uuid(),
  severity: z.object({
    score: z.number(),
    level: z.number().int().min(1).max(5),
    formula_version: z.string(),
    hazardous_present: z.boolean().nullish(),
  }),
  priority: z.object({ score: z.number() }).passthrough(),
});

const siteStatusSchema = z.enum(["reported", "verified", "claimed", "cleaned", "rejected"]);

export const siteDetailSchema = z.object({
  id: z.string().uuid(),
  lat: z.number(),
  lng: z.number(),
  geojson: z.unknown(),
  status: siteStatusSchema,
  severity_score: z.number(),
  severity_level: z.number().int().min(1).max(5),
  priority_score: z.number(),
  priority_breakdown: z.record(z.string(), z.unknown()),
  confirmation_count: z.number().int(),
  report_count: z.number().int(),
  recurrence_count: z.number().int(),
  first_reported_at: z.string(),
  last_reported_at: z.string(),
  cleaned_at: z.string().nullable(),
  is_demo: z.boolean(),
  reports: z.array(
    z.object({
      id: z.string().uuid(),
      photo_path: z.string(),
      photo_width: z.number().nullable(),
      photo_height: z.number().nullable(),
      detections: detectionsSchema,
      detection_summary: z.record(z.string(), z.unknown()),
      severity_score: z.number().nullable(),
      model_version: z.string(),
      note: z.string().nullable(),
      created_at: z.string(),
      is_demo: z.boolean(),
      reporter: z.string().nullable(),
    }),
  ),
  cleanups: z.array(
    z.object({
      id: z.string().uuid(),
      status: z.enum(["claimed", "submitted", "verified", "rejected", "expired"]),
      volunteer: z.string().nullable(),
      after_photo_path: z.string().nullable(),
      after_severity: z.number().nullable(),
      claimed_at: z.string(),
      verified_at: z.string().nullable(),
      is_demo: z.boolean(),
    }),
  ),
  events: z.array(
    z.object({
      id: z.number(),
      type: z.string(),
      actor: z.string().nullable(),
      payload: z.record(z.string(), z.unknown()),
      created_at: z.string(),
    }),
  ),
});

export type SiteDetail = z.infer<typeof siteDetailSchema>;

export const impactStatsSchema = z.object({
  include_demo: z.boolean(),
  total_reports: z.number(),
  sites_total: z.number(),
  sites_by_status: z.record(z.string(), z.number()),
  cleaned_count: z.number(),
  median_hours_to_clean: z.number().nullable(),
  estimated_kg: z.number().nullable(),
  estimated_kg_is_placeholder: z.boolean(),
  weekly: z.array(z.object({ label: z.string(), reported: z.number(), cleaned: z.number() })),
  by_class: z.record(z.string(), z.number()),
  computed_at: z.string(),
});

export type ImpactStats = z.infer<typeof impactStatsSchema>;

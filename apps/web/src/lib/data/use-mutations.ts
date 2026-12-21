"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { submitReportInputSchema, submitReportResultSchema } from "./schemas";
import { invalidateSiteQueries } from "./query-keys";

function useSupabase() {
  return React.useMemo(() => getSupabaseBrowserClient(), []);
}

export function useSubmitReport() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: unknown) => {
      const parsed = submitReportInputSchema.parse(input);
      const { data, error } = await supabase!.rpc("submit_report", {
        p_lat: parsed.lat,
        p_lng: parsed.lng,
        p_accuracy_m: parsed.accuracyM,
        p_photo_path: parsed.photoPath,
        p_photo_width: parsed.photoWidth,
        p_photo_height: parsed.photoHeight,
        p_detections: parsed.detections as never,
        p_note: parsed.note,
        p_captured_at: parsed.capturedAt,
        p_model_version: parsed.modelVersion,
        p_user_edited: parsed.userEdited,
      });
      if (error) throw new Error(error.message);
      const result = submitReportResultSchema.parse(data);
      invalidateSiteQueries(queryClient, result.site_id);
      return result;
    },
  });
}

export function useConfirmSite(siteId: string) {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase!.rpc("confirm_site", { p_site_id: siteId });
      if (error) throw new Error(error.message);
      return data as { confirmed: boolean; confirmation_count: number };
    },
    onSuccess: () => invalidateSiteQueries(queryClient, siteId),
  });
}

export function useClaimSite(siteId: string) {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase!.rpc("claim_site", { p_site_id: siteId });
      if (error) throw new Error(error.message);
      return data as { cleanup_id: string; status: string };
    },
    onSuccess: () => invalidateSiteQueries(queryClient, siteId),
  });
}

export function useFlagReport(siteId: string) {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (reportId: string) => {
      const { data, error } = await supabase!.rpc("flag_report", {
        p_report_id: reportId,
        p_reason: "inappropriate",
      });
      if (error) throw new Error(error.message);
      return data as { flagged: boolean; flag_count: number; hidden: boolean };
    },
    onSuccess: () => invalidateSiteQueries(queryClient, siteId),
  });
}

export function useSubmitCleanup(siteId: string) {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      cleanupId: string;
      afterPhotoPath: string;
      afterDetections: unknown[];
    }) => {
      const { data, error } = await supabase!.rpc("submit_cleanup", {
        p_cleanup_id: input.cleanupId,
        p_after_photo_path: input.afterPhotoPath,
        p_after_detections: input.afterDetections as never,
      });
      if (error) throw new Error(error.message);
      return data as { cleanup_id: string; status: string; after_severity: number };
    },
    onSuccess: () => invalidateSiteQueries(queryClient, siteId),
  });
}

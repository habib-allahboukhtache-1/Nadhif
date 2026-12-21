"use client";

import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { siteDetailSchema, type SiteDetail } from "./schemas";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { queryKeys } from "./query-keys";

export function useSiteDetail(siteId: string) {
  const supabase = React.useMemo(() => getSupabaseBrowserClient(), []);

  return useQuery({
    queryKey: queryKeys.site(siteId),
    enabled: Boolean(supabase) && Boolean(siteId),
    queryFn: async (): Promise<SiteDetail | null> => {
      const { data, error } = await supabase!.rpc("site_detail", { p_site_id: siteId });
      if (error) throw new Error(error.message);
      if (!data) return null;
      return siteDetailSchema.parse(data);
    },
  });
}

export function useSeverityPreview(detections: unknown[]) {
  const supabase = React.useMemo(() => getSupabaseBrowserClient(), []);
  const enabled = Boolean(supabase) && detections.length > 0;

  return useQuery({
    queryKey: ["nadhif", "severity-preview", detections],
    enabled,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase!.rpc("compute_severity", {
        p_detections: detections as never,
      });
      if (error) throw new Error(error.message);
      return data as { score: number; level: 1 | 2 | 3 | 4 | 5; formula_version: string };
    },
  });
}

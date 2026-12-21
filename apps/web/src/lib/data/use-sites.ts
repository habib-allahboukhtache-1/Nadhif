"use client";

import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import type { Database } from "@/lib/supabase/database.types";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { queryKeys } from "./query-keys";

export type SiteStatus = Database["public"]["Enums"]["site_status"];
export type SiteListRow = Database["public"]["Functions"]["sites_in_bbox"]["Returns"][number];

// Default demo bbox around Algiers. Phase 4 replaces this with the map viewport.
export const DEMO_BBOX = { minLng: 2.7, minLat: 36.55, maxLng: 3.45, maxLat: 36.95 };
export const DEMO_CENTER = { lat: 36.7538, lng: 3.0588 };

export interface SiteFilters {
  status: SiteStatus | null;
  severityMin: number;
}

export function useSitesInBbox(filters: SiteFilters) {
  const supabase = React.useMemo(() => getSupabaseBrowserClient(), []);

  return useQuery({
    queryKey: queryKeys.sites(filters),
    enabled: Boolean(supabase),
    queryFn: async (): Promise<SiteListRow[]> => {
      const { data, error } = await supabase!.rpc("sites_in_bbox", {
        p_min_lng: DEMO_BBOX.minLng,
        p_min_lat: DEMO_BBOX.minLat,
        p_max_lng: DEMO_BBOX.maxLng,
        p_max_lat: DEMO_BBOX.maxLat,
        p_status: filters.status ?? undefined,
        p_severity_min: filters.severityMin,
        p_limit: 200,
      });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

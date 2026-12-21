"use client";

import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { impactStatsSchema, type ImpactStats } from "./schemas";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { queryKeys } from "./query-keys";

export function useImpactStats(includeDemo = false) {
  const supabase = React.useMemo(() => getSupabaseBrowserClient(), []);

  return useQuery({
    queryKey: queryKeys.impact(includeDemo),
    enabled: Boolean(supabase),
    queryFn: async (): Promise<ImpactStats> => {
      const { data, error } = await supabase!.rpc("impact_stats", { p_include_demo: includeDemo });
      if (error) throw new Error(error.message);
      return impactStatsSchema.parse(data);
    },
  });
}

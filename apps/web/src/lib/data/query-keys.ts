"use client";

import type { QueryClient } from "@tanstack/react-query";

export const queryKeys = {
  all: ["nadhif"] as const,
  sites: (filters: unknown) => ["nadhif", "sites", filters] as const,
  site: (id: string) => ["nadhif", "site", id] as const,
  impact: (includeDemo: boolean) => ["nadhif", "impact", includeDemo] as const,
  profile: (id: string | undefined) => ["nadhif", "profile", id] as const,
};

/** Invalidate every query that depends on site rows (used after mutations & realtime). */
export function invalidateSiteQueries(queryClient: QueryClient, siteId?: string) {
  void queryClient.invalidateQueries({ queryKey: ["nadhif", "sites"] });
  void queryClient.invalidateQueries({ queryKey: ["nadhif", "impact"] });
  if (siteId) void queryClient.invalidateQueries({ queryKey: queryKeys.site(siteId) });
}

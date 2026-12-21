"use client";

import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { invalidateSiteQueries } from "./query-keys";

/**
 * Bridges Supabase Realtime into the TanStack Query cache.
 * Updates are throttled (trailing window) so a burst of reports does not
 * flood the client with refetches.
 */
export function RealtimeBridge() {
  const queryClient = useQueryClient();
  const supabase = React.useMemo(() => getSupabaseBrowserClient(), []);

  React.useEffect(() => {
    if (!supabase) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let pendingSiteId: string | undefined;

    const flush = () => {
      timer = null;
      invalidateSiteQueries(queryClient, pendingSiteId);
      pendingSiteId = undefined;
    };

    const schedule = (siteId?: string) => {
      pendingSiteId = siteId ?? pendingSiteId;
      if (!timer) timer = setTimeout(flush, 1500);
    };

    const channel = supabase
      .channel("nadhif:site-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "sites" }, (payload) => {
        const row = (payload.new ?? payload.old) as { id?: string } | null;
        schedule(row?.id);
      })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "site_events" },
        (payload) => {
          const row = payload.new as { site_id?: string } | null;
          schedule(row?.site_id);
        },
      )
      .subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [supabase, queryClient]);

  return null;
}

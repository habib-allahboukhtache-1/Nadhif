"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

let browserClient: SupabaseClient<Database> | null = null;

/**
 * Returns a singleton browser client, or null when the project has not been
 * configured yet (so pages can render a helpful empty state instead of crashing).
 */
export function getSupabaseBrowserClient(): SupabaseClient<Database> | null {
  if (!supabaseEnv.configured) return null;
  browserClient ??= createBrowserClient<Database>(supabaseEnv.url, supabaseEnv.publishableKey);
  return browserClient;
}

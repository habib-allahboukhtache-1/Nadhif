import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/**
 * SSR-safe server client (Server Components, Server Actions, Route Handlers).
 * Returns null when Supabase is not configured.
 *
 * Note: Nadhif's public pages are statically rendered and authenticate in the
 * browser, so user metadata is never baked into shared HTML (a documented
 * pitfall of anonymous auth with static rendering).
 */
export async function getSupabaseServerClient(): Promise<SupabaseClient<Database> | null> {
  if (!supabaseEnv.configured) return null;
  const cookieStore = await cookies();

  return createServerClient<Database>(supabaseEnv.url, supabaseEnv.publishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component: cookies are read-only there.
          // Route handlers and server actions can still refresh the session.
        }
      },
    },
  });
}

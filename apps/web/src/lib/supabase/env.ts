import { z } from "zod";

/**
 * Public Supabase configuration. Only the publishable key is ever read here;
 * the secret key must never be referenced by client or server components.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
});

const parsed = publicEnvSchema.safeParse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});

export type SupabasePublicEnv =
  { configured: true; url: string; publishableKey: string } | { configured: false };

export const supabaseEnv: SupabasePublicEnv = parsed.success
  ? {
      configured: true,
      url: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
      publishableKey: parsed.data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    }
  : { configured: false };

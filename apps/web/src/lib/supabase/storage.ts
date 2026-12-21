import { supabaseEnv } from "./env";

/** Public URL for an object in one of the public photo buckets. */
export function publicPhotoUrl(
  bucket: "report-photos" | "cleanup-photos",
  path: string,
): string | null {
  if (!supabaseEnv.configured) return null;
  return `${supabaseEnv.url}/storage/v1/object/public/${bucket}/${path}`;
}

"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

export interface UploadResult {
  path: string;
  error: string | null;
}

/**
 * Uploads a photo to a public bucket with real progress events.
 * Uses the Storage REST endpoint via XHR (supabase-js does not expose upload
 * progress), with the user's access token. Falls back to supabase-js if the
 * XHR request is rejected.
 */
export async function uploadPhoto(
  client: SupabaseClient,
  bucket: "report-photos" | "cleanup-photos",
  path: string,
  file: Blob,
  onProgress?: (percent: number) => void,
): Promise<UploadResult> {
  if (!supabaseEnv.configured) return { path, error: "Supabase is not configured" };
  const { url: supabaseUrl, publishableKey } = supabaseEnv;

  const {
    data: { session },
  } = await client.auth.getSession();
  if (!session) return { path, error: "Not signed in" };

  const mime = file.type || "image/webp";
  const url = `${supabaseUrl}/storage/v1/object/${bucket}/${path}`;

  try {
    await new Promise<void>((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open("POST", url);
      request.setRequestHeader("Authorization", `Bearer ${session.access_token}`);
      request.setRequestHeader("apikey", publishableKey);
      request.setRequestHeader("elevation", "public");
      request.setRequestHeader("Content-Type", mime);
      request.setRequestHeader("x-upsert", "false");

      request.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
      request.onload = () => {
        if (request.status >= 200 && request.status < 300) resolve();
        else
          reject(
            new Error(`Upload failed (${request.status}): ${request.responseText.slice(0, 200)}`),
          );
      };
      request.onerror = () => reject(new Error("Network error during upload"));
      request.send(file);
    });
    return { path, error: null };
  } catch (xhrError) {
    // Deterministic fallback: the battle-tested supabase-js uploader.
    const { error } = await client.storage.from(bucket).upload(path, file, {
      contentType: mime,
      upsert: false,
    });
    if (!error) return { path, error: null };
    return {
      path,
      error:
        xhrError instanceof Error
          ? `${xhrError.message} · fallback: ${error.message}`
          : error.message,
    };
  }
}

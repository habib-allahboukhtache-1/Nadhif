/**
 * Client-side image pipeline: downscale to ≤1280px, re-encode to WebP (JPEG
 * fallback). Re-encoding through a canvas also strips EXIF metadata (including
 * GPS and camera data), which is our main privacy control for photos.
 */
export interface CompressedImage {
  blob: Blob;
  width: number;
  height: number;
  mimeType: "image/webp" | "image/jpeg";
  originalBytes: number;
}

const MAX_EDGE = 1280;
const TARGET_BYTES = 1_200_000; // comfortably below the 1.5 MB bucket limit
const QUALITIES = [0.82, 0.7, 0.6, 0.5];

export function supportsWebpEncoding(canvas: HTMLCanvasElement): boolean {
  return canvas.toDataURL("image/webp").startsWith("data:image/webp");
}

export async function compressImage(file: File): Promise<CompressedImage> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    let width = Math.max(1, Math.round(bitmap.width * scale));
    let height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D is not available in this browser");

    const webp = supportsWebpEncoding(canvas);
    const mimeType: CompressedImage["mimeType"] = webp ? "image/webp" : "image/jpeg";

    let blob: Blob | null = null;
    for (let pass = 0; pass < 3; pass += 1) {
      canvas.width = width;
      canvas.height = height;
      context.clearRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);

      for (const quality of QUALITIES) {
        blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, mimeType, quality),
        );
        if (blob && blob.size <= TARGET_BYTES) break;
      }
      if (blob && blob.size <= TARGET_BYTES) break;

      // Still too large: shrink dimensions and try again.
      width = Math.max(1, Math.round(width * 0.8));
      height = Math.max(1, Math.round(height * 0.8));
    }

    if (!blob) throw new Error("Could not encode the image");

    return {
      blob,
      width,
      height,
      mimeType,
      originalBytes: file.size,
    };
  } finally {
    bitmap.close();
  }
}

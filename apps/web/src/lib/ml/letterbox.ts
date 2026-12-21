/**
 * Letterbox preprocessing math: preserve the aspect ratio, pad to a square,
 * then map boxes back to the original image. Pure functions, unit tested.
 */

export interface LetterboxTransform {
  inputSize: number;
  sourceWidth: number;
  sourceHeight: number;
  /** source pixels -> model pixels */
  scale: number;
  /** padding in model pixels */
  padX: number;
  padY: number;
  /** drawn (scaled) image size in model pixels */
  drawnWidth: number;
  drawnHeight: number;
}

export function computeLetterbox(
  sourceWidth: number,
  sourceHeight: number,
  inputSize: number,
): LetterboxTransform {
  if (sourceWidth <= 0 || sourceHeight <= 0 || inputSize <= 0) {
    throw new Error("computeLetterbox: dimensions must be positive");
  }
  const scale = Math.min(inputSize / sourceWidth, inputSize / sourceHeight);
  const drawnWidth = Math.round(sourceWidth * scale);
  const drawnHeight = Math.round(sourceHeight * scale);
  const padX = Math.floor((inputSize - drawnWidth) / 2);
  const padY = Math.floor((inputSize - drawnHeight) / 2);
  return { inputSize, sourceWidth, sourceHeight, scale, padX, padY, drawnWidth, drawnHeight };
}

/** Converts an [x, y, w, h] box from model pixels to normalized source coords. */
export function unletterboxBox(
  box: [number, number, number, number],
  transform: LetterboxTransform,
): [number, number, number, number] {
  const [x, y, w, h] = box;
  const left = Math.min(transform.sourceWidth, Math.max(0, (x - transform.padX) / transform.scale));
  const top = Math.min(transform.sourceHeight, Math.max(0, (y - transform.padY) / transform.scale));
  const right = Math.min(
    transform.sourceWidth,
    Math.max(0, (x + w - transform.padX) / transform.scale),
  );
  const bottom = Math.min(
    transform.sourceHeight,
    Math.max(0, (y + h - transform.padY) / transform.scale),
  );

  return [
    left / transform.sourceWidth,
    top / transform.sourceHeight,
    Math.max(0, right - left) / transform.sourceWidth,
    Math.max(0, bottom - top) / transform.sourceHeight,
  ];
}

/** Fills an RGBA canvas with the YOLOX padding color (114,114,114,255). */
export const LETTERBOX_FILL = 114;

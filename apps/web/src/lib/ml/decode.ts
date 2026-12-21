/**
 * YOLOX output decoding + class-aware NMS. Pure functions on typed arrays so
 * they run identically in the Web Worker and in unit tests.
 *
 * Assumed output: [1, numAnchors, 5 + numClasses] (decode_in_inference=false)
 * with rows (tx, ty, tw, th, objectness, class scores...). Anchors are ordered
 * by stride, then row-major grid (YOLOX's export order).
 */

export interface DecodedBox {
  classIndex: number;
  score: number;
  /** [x, y, w, h] in model input pixels. */
  box: [number, number, number, number];
}

export const YOLOX_STRIDES = [8, 16, 32] as const;

export function anchorCount(inputSize: number, strides: readonly number[] = YOLOX_STRIDES): number {
  return strides.reduce((total, stride) => {
    const grid = Math.ceil(inputSize / stride);
    return total + grid * grid;
  }, 0);
}

export function decodeYoloxOutput(
  data: Float32Array,
  numAnchors: number,
  numClasses: number,
  inputSize: number,
  confThreshold: number,
  strides: readonly number[] = YOLOX_STRIDES,
): DecodedBox[] {
  const valuesPerAnchor = 5 + numClasses;
  if (data.length < numAnchors * valuesPerAnchor) {
    throw new Error(
      `decodeYoloxOutput: expected ${numAnchors * valuesPerAnchor} values, got ${data.length}`,
    );
  }

  const boxes: DecodedBox[] = [];
  let anchorIndex = 0;

  for (const stride of strides) {
    const grid = Math.ceil(inputSize / stride);
    for (let gy = 0; gy < grid; gy += 1) {
      for (let gx = 0; gx < grid; gx += 1) {
        const offset = anchorIndex * valuesPerAnchor;
        const objectness = data[offset + 4] ?? 0;
        if (objectness <= 0) {
          anchorIndex += 1;
          continue;
        }

        let bestClass = -1;
        let bestScore = 0;
        for (let c = 0; c < numClasses; c += 1) {
          const score = objectness * (data[offset + 5 + c] ?? 0);
          if (score > bestScore) {
            bestScore = score;
            bestClass = c;
          }
        }

        if (bestClass >= 0 && bestScore >= confThreshold) {
          const tx = data[offset] ?? 0;
          const ty = data[offset + 1] ?? 0;
          const tw = data[offset + 2] ?? 0;
          const th = data[offset + 3] ?? 0;
          const cx = (tx + gx) * stride;
          const cy = (ty + gy) * stride;
          const width = Math.exp(tw) * stride;
          const height = Math.exp(th) * stride;
          boxes.push({
            classIndex: bestClass,
            score: bestScore,
            box: [cx - width / 2, cy - height / 2, width, height],
          });
        }
        anchorIndex += 1;
      }
    }
  }

  return boxes;
}

export function intersectionOverUnion(
  a: [number, number, number, number],
  b: [number, number, number, number],
): number {
  const [ax, ay, aw, ah] = a;
  const [bx, by, bw, bh] = b;
  const x1 = Math.max(ax, bx);
  const y1 = Math.max(ay, by);
  const x2 = Math.min(ax + aw, bx + bw);
  const y2 = Math.min(ay + ah, by + bh);
  const intersection = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  if (intersection <= 0) return 0;
  const union = aw * ah + bw * bh - intersection;
  return union <= 0 ? 0 : intersection / union;
}

/** Class-aware NMS: boxes of different classes never suppress each other. */
export function nonMaxSuppression(boxes: DecodedBox[], iouThreshold: number): DecodedBox[] {
  const kept: DecodedBox[] = [];
  const byClass = new Map<number, DecodedBox[]>();

  for (const box of boxes) {
    const group = byClass.get(box.classIndex) ?? [];
    group.push(box);
    byClass.set(box.classIndex, group);
  }

  for (const group of byClass.values()) {
    group.sort((a, b) => b.score - a.score);
    const remaining = [...group];
    while (remaining.length > 0) {
      const best = remaining.shift();
      if (!best) break;
      kept.push(best);
      for (let index = remaining.length - 1; index >= 0; index -= 1) {
        const candidate = remaining[index];
        if (candidate && intersectionOverUnion(best.box, candidate.box) >= iouThreshold) {
          remaining.splice(index, 1);
        }
      }
    }
  }

  return kept.sort((a, b) => b.score - a.score);
}

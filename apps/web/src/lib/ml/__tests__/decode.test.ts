import { describe, expect, it } from "vitest";
import {
  anchorCount,
  decodeYoloxOutput,
  intersectionOverUnion,
  nonMaxSuppression,
  type DecodedBox,
} from "@/lib/ml/decode";

describe("anchorCount", () => {
  it("matches the YOLOX anchor count for 640", () => {
    expect(anchorCount(640)).toBe(80 * 80 + 40 * 40 + 20 * 20);
  });
});

describe("decodeYoloxOutput", () => {
  // inputSize 64, one stride of 32 => 2x2 grid, 2 classes.
  const numAnchors = 4;
  const numClasses = 2;
  const values = 5 + numClasses;
  const data = new Float32Array(numAnchors * values);
  // Anchor index 1 = gy 0, gx 1.
  const offset = 1 * values;
  data[offset] = 0.5; // tx
  data[offset + 1] = 0.25; // ty
  data[offset + 2] = Math.log(2); // tw
  data[offset + 3] = Math.log(3); // th
  data[offset + 4] = 0.9; // objectness
  data[offset + 5] = 0.5; // class 0
  data[offset + 6] = 0.8; // class 1

  it("decodes center, size and class into input pixels", () => {
    const boxes = decodeYoloxOutput(data, numAnchors, numClasses, 64, 0.3, [32]);
    expect(boxes).toHaveLength(1);
    const [box] = boxes;
    expect(box?.classIndex).toBe(1);
    expect(box?.score).toBeCloseTo(0.72);
    expect(box?.box[0]).toBeCloseTo(48 - 32); // cx 48, w 64
    expect(box?.box[1]).toBeCloseTo(8 - 48); // cy 8, h 96
    expect(box?.box[2]).toBeCloseTo(64);
    expect(box?.box[3]).toBeCloseTo(96);
  });

  it("filters by confidence threshold", () => {
    expect(decodeYoloxOutput(data, numAnchors, numClasses, 64, 0.8, [32])).toHaveLength(0);
  });

  it("rejects a tensor that is too small", () => {
    expect(() =>
      decodeYoloxOutput(new Float32Array(3), numAnchors, numClasses, 64, 0.3, [32]),
    ).toThrow();
  });
});

describe("intersectionOverUnion", () => {
  it("returns 1 for identical boxes", () => {
    expect(intersectionOverUnion([0, 0, 10, 10], [0, 0, 10, 10])).toBeCloseTo(1);
  });

  it("computes a known partial overlap", () => {
    // intersection 5x5 = 25, union 100 + 100 - 25 = 175
    expect(intersectionOverUnion([0, 0, 10, 10], [5, 5, 10, 10])).toBeCloseTo(25 / 175);
  });

  it("returns 0 for disjoint boxes", () => {
    expect(intersectionOverUnion([0, 0, 5, 5], [10, 10, 5, 5])).toBe(0);
  });
});

describe("nonMaxSuppression", () => {
  const box = (
    classIndex: number,
    score: number,
    xywh: [number, number, number, number],
  ): DecodedBox => ({
    classIndex,
    score,
    box: xywh,
  });

  it("suppresses overlapping boxes of the same class", () => {
    const kept = nonMaxSuppression(
      [box(0, 0.9, [0, 0, 10, 10]), box(0, 0.8, [1, 1, 10, 10]), box(0, 0.7, [50, 50, 10, 10])],
      0.5,
    );
    expect(kept).toHaveLength(2);
    expect(kept[0]?.score).toBe(0.9);
  });

  it("keeps overlapping boxes of different classes", () => {
    const kept = nonMaxSuppression([box(0, 0.9, [0, 0, 10, 10]), box(1, 0.8, [0, 0, 10, 10])], 0.5);
    expect(kept).toHaveLength(2);
  });

  it("returns boxes sorted by score", () => {
    const kept = nonMaxSuppression([box(0, 0.2, [0, 0, 5, 5]), box(1, 0.9, [10, 10, 5, 5])], 0.5);
    expect(kept.map((entry) => entry.score)).toEqual([0.9, 0.2]);
  });
});

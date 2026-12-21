import { describe, expect, it } from "vitest";
import { computeLetterbox, unletterboxBox } from "@/lib/ml/letterbox";

describe("computeLetterbox", () => {
  it("pads a landscape image vertically", () => {
    const transform = computeLetterbox(1280, 720, 640);
    expect(transform.scale).toBe(0.5);
    expect(transform.drawnWidth).toBe(640);
    expect(transform.drawnHeight).toBe(360);
    expect(transform.padX).toBe(0);
    expect(transform.padY).toBe(140);
  });

  it("pads a portrait image horizontally", () => {
    const transform = computeLetterbox(720, 1280, 640);
    expect(transform.drawnWidth).toBe(360);
    expect(transform.drawnHeight).toBe(640);
    expect(transform.padX).toBe(140);
    expect(transform.padY).toBe(0);
  });

  it("does not pad a square image", () => {
    const transform = computeLetterbox(500, 500, 320);
    expect(transform.scale).toBeCloseTo(0.64);
    expect(transform.padX).toBe(0);
    expect(transform.padY).toBe(0);
  });

  it("rejects invalid dimensions", () => {
    expect(() => computeLetterbox(0, 100, 640)).toThrow();
  });
});

describe("unletterboxBox", () => {
  it("maps a model-space box back to normalized source coordinates", () => {
    const transform = computeLetterbox(1280, 720, 640); // scale .5, padY 140
    // Model box covering the full drawn image.
    const [x, y, w, h] = unletterboxBox([0, 140, 640, 360], transform);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(0);
    expect(w).toBeCloseTo(1);
    expect(h).toBeCloseTo(1);
  });

  it("clamps boxes that spill into the padding", () => {
    const transform = computeLetterbox(1280, 720, 640);
    const [x, y, w, h] = unletterboxBox([-50, 0, 800, 900], transform);
    expect(x).toBe(0);
    expect(y).toBe(0);
    expect(w).toBe(1);
    expect(h).toBe(1);
  });
});

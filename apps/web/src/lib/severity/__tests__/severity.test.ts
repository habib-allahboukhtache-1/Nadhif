import { describe, expect, it } from "vitest";
import vectors from "../vectors.json";
import { computeSeverity, type SeverityConfig, type SeverityDetection } from "../severity";

const config = vectors.config as SeverityConfig;
const hazardous = vectors.classes as Record<string, boolean>;

describe("computeSeverity (severity-v1.1)", () => {
  it("uses the same config as the database defaults", () => {
    expect(config.grid).toBe(64);
    expect(config.coverageTarget).toBe(0.35);
    expect(config.thresholds).toEqual([20, 40, 60, 80]);
  });

  for (const vector of vectors.vectors) {
    it(`matches the shared fixture: ${vector.name}`, () => {
      const result = computeSeverity(vector.detections as SeverityDetection[], hazardous, config);
      expect(result.score).toBe(vector.expected.score);
      expect(result.level).toBe(vector.expected.level);
      expect(result.formulaVersion).toBe("severity-v1.1");
    });
  }

  it("never double counts overlapping boxes (union of areas)", () => {
    const overlapping = computeSeverity(
      [
        { class: "plastic", confidence: 1, bbox: [0.1, 0.1, 0.3, 0.3] },
        { class: "plastic", confidence: 1, bbox: [0.2, 0.2, 0.3, 0.3] },
      ],
      hazardous,
      config,
    );
    const single = computeSeverity(
      [{ class: "plastic", confidence: 1, bbox: [0.1, 0.1, 0.3, 0.3] }],
      hazardous,
      config,
    );
    const summedArea = 2 * 0.09;
    expect(overlapping.coverage).toBeLessThan(summedArea);
    expect(overlapping.coverage).toBeGreaterThan(single.coverage);
  });

  it("clamps the score into 0..100", () => {
    const result = computeSeverity(
      Array.from({ length: 20 }, () => ({
        class: "tires" as const,
        confidence: 1,
        bbox: [0, 0, 1, 1] as [number, number, number, number],
      })),
      hazardous,
      config,
    );
    expect(result.score).toBe(100);
    expect(result.level).toBe(5);
  });

  it("returns level 1 for no detections", () => {
    const result = computeSeverity([], hazardous, config);
    expect(result).toMatchObject({
      score: 0,
      level: 1,
      coverage: 0,
      maxConfidence: 0,
      hazardousPresent: false,
    });
  });
});

/**
 * Severity v1.1 preview, mirroring public.compute_severity in SQL.
 *
 * The two implementations are kept in sync by shared fixtures
 * (vectors.json) that both the Vitest and pgTAP suites run.
 *
 * This is a heuristic for ranking cleanup priority, not a validated
 * measurement of waste quantity. See docs/SEVERITY.md.
 */

export interface SeverityDetection {
  class: string;
  confidence: number;
  /** Normalized [x, y, w, h] in 0..1. */
  bbox: [number, number, number, number];
}

export interface SeverityConfig {
  grid: number;
  coverageTarget: number;
  weights: { coverage: number; confidence: number };
  hazardMultiplier: number;
  thresholds: number[];
}

/** Defaults must match the app_config rows seeded by migration 018. */
export const SEVERITY_CONFIG: SeverityConfig = {
  grid: 64,
  coverageTarget: 0.35,
  weights: { coverage: 0.7, confidence: 0.3 },
  hazardMultiplier: 1.25,
  thresholds: [20, 40, 60, 80],
};

export interface SeverityResult {
  score: number;
  level: 1 | 2 | 3 | 4 | 5;
  formulaVersion: "severity-v1.1";
  coverage: number;
  coverageTerm: number;
  maxConfidence: number;
  hazardousPresent: boolean;
  grid: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;
const round6 = (value: number) => Math.round(value * 1e6) / 1e6;

/**
 * @param detections validated detections (see the Phase 2 JSON schema)
 * @param hazardousByClass slug -> hazardous flag (from waste_classes)
 */
export function computeSeverity(
  detections: SeverityDetection[],
  hazardousByClass: Record<string, boolean>,
  config: SeverityConfig = SEVERITY_CONFIG,
): SeverityResult {
  const grid = Math.min(256, Math.max(8, Math.round(config.grid)));
  const target = Math.max(0.0001, config.coverageTarget);

  const boxes = detections.map((detection) => {
    const [x, y, w, h] = detection.bbox;
    return {
      x1: x,
      x2: x + w,
      y1: y,
      y2: y + h,
      weight:
        detection.confidence * (hazardousByClass[detection.class] ? config.hazardMultiplier : 1),
      confidence: detection.confidence,
      hazardous: Boolean(hazardousByClass[detection.class]),
    };
  });

  let sum = 0;
  for (let gy = 0; gy < grid; gy += 1) {
    const cy = (gy + 0.5) / grid;
    for (let gx = 0; gx < grid; gx += 1) {
      const cx = (gx + 0.5) / grid;
      let best = 0;
      for (const box of boxes) {
        // Half-open boxes [x, x+w) to match the SQL implementation exactly.
        if (cx >= box.x1 && cx < box.x2 && cy >= box.y1 && cy < box.y2) {
          if (box.weight > best) best = box.weight;
        }
      }
      sum += best;
    }
  }

  // Precision policy: 6 decimals for intermediates, 2 for the final score
  // (mirrors the SQL function and the Python reference exactly).
  const coverage = round6(sum / (grid * grid));
  const coverageTerm = round6(Math.min(1, coverage / target));
  const maxConfidence = round6(boxes.reduce((max, box) => Math.max(max, box.confidence), 0));
  const score = Math.min(
    100,
    Math.max(
      0,
      round2(
        100 * (config.weights.coverage * coverageTerm + config.weights.confidence * maxConfidence),
      ),
    ),
  );

  let level = 1;
  for (const threshold of config.thresholds) {
    if (score >= threshold) level += 1;
  }

  return {
    score,
    level: level as 1 | 2 | 3 | 4 | 5,
    formulaVersion: "severity-v1.1",
    coverage,
    coverageTerm,
    maxConfidence,
    hazardousPresent: boxes.some((box) => box.hazardous),
    grid,
  };
}

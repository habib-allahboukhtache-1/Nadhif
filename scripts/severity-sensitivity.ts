/**
 * Sensitivity analysis for severity-v1.1.
 * Shows how the score moves when detections are missed or added.
 * Run: node scripts/severity-sensitivity.ts
 */
import {
  computeSeverity,
  SEVERITY_CONFIG,
  type SeverityDetection,
} from "../apps/web/src/lib/severity/severity.ts";

const hazardous: Record<string, boolean> = {
  plastic: false,
  metal: false,
  cardboard: false,
  glass: false,
  cigarette: false,
  mixed: false,
  tires: true,
  e_waste: true,
};

const base: SeverityDetection[] = [
  { class: "plastic", confidence: 0.9, bbox: [0.1, 0.1, 0.35, 0.3] },
  { class: "metal", confidence: 0.7, bbox: [0.55, 0.2, 0.15, 0.12] },
  { class: "cigarette", confidence: 0.8, bbox: [0.3, 0.6, 0.02, 0.02] },
  { class: "glass", confidence: 0.6, bbox: [0.6, 0.55, 0.2, 0.2] },
];

const score = (detections: SeverityDetection[]) =>
  computeSeverity(detections, hazardous, SEVERITY_CONFIG).score;

const scenarios: Array<{ name: string; detections: SeverityDetection[] }> = [
  { name: "base (4 boxes)", detections: base },
  { name: "largest box missed", detections: base.filter((_d, i) => i !== 0) },
  { name: "smallest box (cigarette) missed", detections: base.filter((_d, i) => i !== 2) },
  { name: "25% of boxes missed (second largest)", detections: base.filter((_d, i) => i !== 1) },
  {
    name: "one false positive added (10% box, conf 0.5)",
    detections: [...base, { class: "plastic", confidence: 0.5, bbox: [0.45, 0.45, 0.1, 0.1] }],
  },
  {
    name: "one hazardous false positive added",
    detections: [...base, { class: "tires", confidence: 0.9, bbox: [0.45, 0.45, 0.2, 0.2] }],
  },
  {
    name: "all confidences halved",
    detections: base.map((d) => ({ ...d, confidence: d.confidence / 2 })),
  },
  {
    name: "all confidences at max",
    detections: base.map((d) => ({ ...d, confidence: 1 })),
  },
  {
    name: "glass box relabeled hazardous tires",
    detections: base.map((d, i) => (i === 3 ? { ...d, class: "tires" } : d)),
  },
];

const baseScore = score(base);
const rows = scenarios.map(({ name, detections }) => {
  const value = score(detections);
  const delta = Math.round((value - baseScore) * 100) / 100;
  return `| ${name} | ${value.toFixed(2)} | ${delta >= 0 ? "+" : ""}${delta.toFixed(2)} |`;
});

console.log(`Base score: ${baseScore}`);
console.log("| Scenario | Score | Delta |");
console.log("| --- | ---: | ---: |");
for (const row of rows) console.log(row);

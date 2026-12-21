/**
 * Generates supabase/tests/004_severity_parity.sql from the shared severity
 * fixtures (apps/web/src/lib/severity/vectors.json).
 *
 * Usage:
 *   node scripts/gen-severity-sql.mjs          # write
 *   node scripts/gen-severity-sql.mjs --check  # fail if the file is out of date (CI)
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const VECTORS = "apps/web/src/lib/severity/vectors.json";
const OUTPUT = "supabase/tests/004_severity_parity.sql";

const data = JSON.parse(readFileSync(VECTORS, "utf8"));
const quote = (value) => String(value).replaceAll("'", "''");

const configRows = [
  ["severity_grid", data.config.grid],
  ["severity_coverage_target", data.config.coverageTarget],
  ["severity_weights", data.config.weights],
  ["hazard_multiplier", data.config.hazardMultiplier],
  ["severity_thresholds", data.config.thresholds],
];

const lines = [
  "-- =============================================================================",
  "-- GENERATED FILE - do not edit by hand.",
  "-- Source: apps/web/src/lib/severity/vectors.json",
  "-- Generator: node scripts/gen-severity-sql.mjs",
  "-- Proves that public.compute_severity (SQL) matches the shared fixtures that",
  "-- the TypeScript preview is also tested against.",
  "-- =============================================================================",
  "begin;",
  "create extension if not exists pgtap with schema extensions;",
  "set search_path = public, extensions;",
  "",
  `select plan(${data.vectors.length * 2});`,
  "",
  "-- Pin the configuration used by the fixtures.",
  "insert into public.app_config (key, value) values",
  configRows
    .map(([key, value]) => `  ('${key}', '${quote(JSON.stringify(value))}'::jsonb)`)
    .join(",\n"),
  "on conflict (key) do update set value = excluded.value;",
  "",
  "-- Pin the hazard flags of the classes used by the fixtures.",
  "insert into public.waste_classes (slug, label_en, label_fr, label_ar, hazardous, estimated_weight_kg, is_placeholder) values",
  Object.entries(data.classes)
    .map(
      ([slug, hazardous]) =>
        `  ('${slug}', '${slug}', '${slug}', '${slug}', ${hazardous ? "true" : "false"}, 100, true)`,
    )
    .join(",\n"),
  "on conflict (slug) do update set hazardous = excluded.hazardous;",
  "",
  "create temp table severity_vectors (",
  "  name text primary key,",
  "  detections jsonb not null,",
  "  expected_score numeric not null,",
  "  expected_level smallint not null",
  ");",
  "",
  "insert into severity_vectors (name, detections, expected_score, expected_level) values",
  data.vectors
    .map(
      (vector) =>
        `  ('${quote(vector.name)}', $json$${JSON.stringify(vector.detections)}$json$::jsonb, ${vector.expected.score}, ${vector.expected.level})`,
    )
    .join(",\n"),
  ";",
  "",
  "select is(",
  "  (public.compute_severity(detections) ->> 'score')::numeric,",
  "  expected_score,",
  "  name || ' - score'",
  ") from severity_vectors;",
  "",
  "select is(",
  "  (public.compute_severity(detections) ->> 'level')::smallint,",
  "  expected_level,",
  "  name || ' - level'",
  ") from severity_vectors;",
  "",
  "select * from finish();",
  "rollback;",
  "",
];

const content = lines.join("\n");

if (process.argv.includes("--check")) {
  const current = existsSync(OUTPUT) ? readFileSync(OUTPUT, "utf8") : "";
  if (current !== content) {
    console.error(`${OUTPUT} is out of date. Run: node scripts/gen-severity-sql.mjs`);
    process.exit(1);
  }
  console.log(`${OUTPUT} is up to date.`);
} else {
  writeFileSync(OUTPUT, content, "utf8");
  console.log(
    `Wrote ${OUTPUT} (${data.vectors.length} vectors, ${data.vectors.length * 2} pgTAP assertions).`,
  );
}

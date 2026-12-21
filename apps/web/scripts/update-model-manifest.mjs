/**
 * Registers a trained ONNX file in apps/web/public/models/manifest.json with
 * its real size and sha256. Run it AFTER the Phase 3 notebook produced a model.
 *
 * Usage:
 *   pnpm --filter @nadhif/web model:manifest -- \
 *     --file nadhif-detector-v0.1.0.onnx --version 0.1.0 --input-size 640 \
 *     --classes plastic,metal,cardboard,glass,cigarette,mixed
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};

const file = getArg("file");
const version = getArg("version", "0.1.0");
const inputSize = Number(getArg("input-size", "640"));
const classes = getArg("classes", "plastic,metal,cardboard,glass,cigarette,mixed").split(",");

if (!file) {
  console.error("Missing --file <model.onnx>. See the header of this script.");
  process.exit(1);
}

const modelPath = resolve(process.cwd(), "public/models", basename(file));
if (!existsSync(modelPath)) {
  console.error(`Model not found: ${modelPath}`);
  process.exit(1);
}

const buffer = readFileSync(modelPath);
const sha256 = createHash("sha256").update(buffer).digest("hex");
const manifestPath = resolve(process.cwd(), "public/models/manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));

const entry = {
  name: "nadhif-detector",
  version,
  file: basename(file),
  sha256,
  sizeBytes: buffer.length,
  inputSize,
  classes,
  status: "ready",
  createdAt: new Date().toISOString(),
};

manifest.models = [...manifest.models.filter((model) => model.file !== entry.file), entry];
delete manifest.note;
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

console.log(`Registered ${entry.file}`);
console.log(`  version:  ${entry.version}`);
console.log(`  size:     ${entry.sizeBytes} bytes`);
console.log(`  sha256:   ${entry.sha256}`);
console.log(`  classes:  ${entry.classes.join(", ")}`);

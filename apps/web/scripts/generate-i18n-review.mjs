/**
 * Generates docs/I18N_REVIEW.md from the en/fr/ar message catalogs so Habib can
 * proofread every translated string in one place.
 *
 * Usage: node scripts/generate-i18n-review.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const messagesDir = path.resolve(process.cwd(), "messages");
const docsDir = path.resolve(process.cwd(), "../../docs");

const [en, fr, ar] = await Promise.all(
  ["en", "fr", "ar"].map(async (locale) =>
    JSON.parse(await readFile(path.join(messagesDir, `${locale}.json`), "utf8")),
  ),
);

const rows = [];
function walk(node, prefix, enNode, frNode, arNode) {
  for (const key of Object.keys(node)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    const value = node[key];
    if (value && typeof value === "object" && !Array.isArray(value)) {
      walk(value, fullKey, enNode?.[key] ?? {}, frNode?.[key] ?? {}, arNode?.[key] ?? {});
    } else {
      rows.push({
        key: fullKey,
        section: fullKey.split(".")[0],
        en: String(enNode?.[key] ?? ""),
        fr: String(frNode?.[key] ?? ""),
        ar: String(arNode?.[key] ?? ""),
      });
    }
  }
}
walk(en, "", en, fr, ar);

const sections = [...new Set(rows.map((row) => row.section))];
const cell = (value) => value.replaceAll("|", "\\|").replaceAll("\n", " ");

const lines = [
  "# i18n Review — French & Arabic Strings",
  "",
  "> Generated from `apps/web/messages/{en,fr,ar}.json` by `apps/web/scripts/generate-i18n-review.mjs`.",
  "> **Habib:** please proofread the French (B1/B2 expected) and Arabic (native) columns below.",
  "> English is shown as the source string. Mark corrections directly in the JSON catalogs.",
  "",
  `Total strings: **${rows.length}** across **${sections.length}** sections.`,
  "",
];

for (const section of sections) {
  lines.push(`## ${section}`, "");
  lines.push("| Key | English (source) | Français | العربية |");
  lines.push("| --- | --- | --- | --- |");
  for (const row of rows.filter((row) => row.section === section)) {
    lines.push(`| \`${row.key}\` | ${cell(row.en)} | ${cell(row.fr)} | ${cell(row.ar)} |`);
  }
  lines.push("");
}

lines.push(
  "## RTL & typography notes",
  "",
  "- Arabic strings are rendered with `dir=\"rtl\"` at the document level and the IBM Plex Sans Arabic font.",
  "- All layout spacing uses CSS logical properties (`ps-*`, `pe-*`, `ms-*`, `me-*`, `start-*`, `end-*`) so the Arabic UI mirrors automatically.",
  "- Latin brand name **Nadhif** intentionally stays in Latin script inside Arabic copy; the Arabic name **نظيف** is shown alongside it in the brand lockup.",
  "- Numbers and coordinates stay in Western digits with `tabular-nums` for readability; the map remains geographically oriented (never mirrored) in RTL.",
  "",
);

await writeFile(path.join(docsDir, "I18N_REVIEW.md"), lines.join("\n"), "utf8");
console.log(`Wrote docs/I18N_REVIEW.md with ${rows.length} strings.`);

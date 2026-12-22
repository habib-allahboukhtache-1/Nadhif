/**
 * Concatenates supabase/migrations/*.sql (filename order) into one file, so the
 * hosted project can be set up with a single paste in the SQL editor.
 *
 * Usage: pnpm db:combine
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = "supabase/migrations";
const files = readdirSync(dir)
  .filter((file) => file.endsWith(".sql"))
  .sort();

const header = `-- =============================================================================
-- Nadhif - combined migrations (GENERATED - do not edit by hand)
-- Source: supabase/migrations/*.sql in filename order
-- Regenerate with: pnpm db:combine
--
-- How to use on a fresh hosted Supabase project:
--   1. Dashboard -> SQL Editor -> New query
--   2. Paste this whole file and press Run (it is wrapped in one transaction)
--   3. Then enable Anonymous sign-ins in Authentication -> Sign In / Providers
-- =============================================================================

begin;
`;

const parts = files.map(
  (file) =>
    `\n-- ---------------------------------------------------------------------------\n-- ${file}\n-- ---------------------------------------------------------------------------\n` +
    readFileSync(join(dir, file), "utf8").trimEnd() +
    "\n",
);

const footer = "\ncommit;\n";
const output = header + parts.join("") + footer;

writeFileSync("supabase/combined_migrations.sql", output, "utf8");
console.log(
  `Wrote supabase/combined_migrations.sql (${files.length} migrations, ${(output.length / 1024).toFixed(1)} KB)`,
);

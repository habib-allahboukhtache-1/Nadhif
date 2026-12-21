/**
 * Regenerates apps/web/src/lib/supabase/database.types.ts from the local
 * Supabase database (requires `supabase start`).
 *
 * Usage: pnpm db:types
 *        pnpm db:types --linked   (uses the linked hosted project instead)
 */
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const linked = process.argv.includes("--linked");
const command = `pnpm exec supabase gen types typescript ${linked ? "--linked" : "--local"}`;
const output = execSync(command, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });

writeFileSync("apps/web/src/lib/supabase/database.types.ts", output, "utf8");
console.log(
  `Wrote apps/web/src/lib/supabase/database.types.ts (${output.split("\n").length} lines)`,
);

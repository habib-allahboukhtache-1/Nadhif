/**
 * Explicit demo seeder. NEVER runs automatically.
 *
 * Creates ~60 clearly labeled demo sites across Algerian cities, with locally
 * generated placeholder illustrations (no scraped images), reports, events and
 * cleanups, then recomputes server-side severity/priority for each.
 *
 * Usage (from apps/web, with the local or hosted project configured):
 *   $env:SUPABASE_SECRET_KEY = "sb_secret_..."   # PowerShell
 *   pnpm seed:demo
 *
 * Optional:
 *   NEXT_PUBLIC_SUPABASE_URL   defaults to http://127.0.0.1:54321
 *   DEMO_SITE_COUNT           defaults to 60
 */
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const url =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const secretKey = process.env.SUPABASE_SECRET_KEY;
const count = Number(process.env.DEMO_SITE_COUNT ?? 60);

if (!secretKey) {
  console.error(
    "Missing SUPABASE_SECRET_KEY.\n" +
      "Set it in your shell (never commit it), e.g.:\n" +
      '  $env:SUPABASE_SECRET_KEY = "sb_secret_..."\n' +
      "Get the local value from `pnpm exec supabase status`.",
  );
  process.exit(1);
}

const supabase = createClient(url, secretKey, { auth: { persistSession: false } });

const CITIES = [
  { name: "Algiers", lat: 36.7538, lng: 3.0588 },
  { name: "Oran", lat: 35.6992, lng: -0.6337 },
  { name: "Constantine", lat: 36.365, lng: 6.6147 },
  { name: "Annaba", lat: 36.9, lng: 7.7667 },
];

const CLASSES = ["plastic", "construction", "household", "metal", "organic", "mixed", "cardboard"];
const STATUSES = [
  "reported",
  "reported",
  "reported",
  "verified",
  "verified",
  "claimed",
  "cleaned",
  "cleaned",
  "rejected",
];

// Deterministic PRNG so re-running produces the same demo set.
function mulberry32(seed) {
  return function random() {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = mulberry32(20261221);
const pick = (array) => array[Math.floor(random() * array.length)];
const round = (value, digits = 6) => Number(value.toFixed(digits));

function illustration({ cityIndex, index, cleaned }) {
  const hueA = [158, 174, 42, 12][cityIndex % 4];
  const ground = cleaned ? "#1E3A2B" : "#2A2F2A";
  const waste = cleaned
    ? `<g>
         <ellipse cx="480" cy="470" rx="180" ry="16" fill="#34E59D" opacity="0.14"/>
         <path d="M480 470 V410" stroke="#4F7A3A" stroke-width="7" stroke-linecap="round"/>
         <path d="M480 430 Q440 426 432 392 Q472 388 480 420 Z" fill="#34E59D" opacity="0.8"/>
         <path d="M480 420 Q518 412 526 380 Q488 378 480 410 Z" fill="#34E59D" opacity="0.6"/>
       </g>`
    : `<g>
         <ellipse cx="470" cy="480" rx="220" ry="18" fill="#000" opacity="0.25"/>
         <polygon points="330,470 380,370 430,390 448,470" fill="#8C9691"/>
         <polygon points="400,470 445,395 490,415 500,470" fill="#A3ACA6"/>
         <path d="M520 470 Q505 405 560 385 Q605 365 620 415 Q640 450 615 470 Z" fill="#D8E4DE" opacity="0.85"/>
         <g transform="rotate(-8 340 440)">
           <rect x="290" y="410" width="110" height="58" rx="5" fill="#A9743F"/>
           <g stroke="#7C5028" stroke-width="3">
             <path d="M290 426 H400 M290 444 H400 M310 410 V468 M330 410 V468 M350 410 V468 M370 410 V468"/>
           </g>
         </g>
         <circle cx="650" cy="445" r="36" fill="none" stroke="#2E3A35" stroke-width="17"/>
         <circle cx="650" cy="445" r="36" fill="none" stroke="#47544E" stroke-width="6"/>
         <g fill="#5FA8C7" opacity="0.85">
           <rect x="240" y="446" width="13" height="28" rx="6" transform="rotate(-24 246 460)"/>
           <rect x="270" y="454" width="11" height="24" rx="5" transform="rotate(12 275 466)"/>
           <rect x="700" y="462" width="13" height="26" rx="6" transform="rotate(70 706 475)"/>
         </g>
       </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600" width="960" height="600">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="hsl(${hueA} 30% 12%)"/>
        <stop offset="1" stop-color="hsl(${hueA} 26% 20%)"/>
      </linearGradient>
    </defs>
    <rect width="960" height="600" fill="url(#sky)"/>
    <circle cx="780" cy="110" r="52" fill="hsl(${hueA + 20} 70% 60%)" opacity="0.28"/>
    <path d="M0 330 Q180 300 360 330 T720 320 T960 336 V600 H0 Z" fill="${ground}" opacity="0.9"/>
    <g stroke="#EDF5F1" stroke-width="2" opacity="0.1">
      <path d="M0 400 H960 M0 470 H960 M120 330 V600 M360 330 V600 M620 330 V600 M840 330 V600"/>
    </g>
    ${waste}
    <g transform="translate(36 34)">
      <rect width="216" height="34" rx="17" fill="#F5B747" opacity="0.18" stroke="#F5B747" stroke-opacity="0.5"/>
      <text x="108" y="22" text-anchor="middle" fill="#F5B747" font-family="Arial, sans-serif" font-size="13" font-weight="700">DEMO ILLUSTRATION</text>
    </g>
    <text x="36" y="566" fill="#A6B8AF" font-family="Arial, sans-serif" font-size="15">Nadhif · ${CITIES[cityIndex % 4].name} · generated placeholder #${index + 1}</text>
  </svg>`;
}

async function findOrCreateDemoUser() {
  const email = "demo-team@nadhif.local";
  const { data: list, error: listError } = await supabase.auth.admin.listUsers({ perPage: 200 });
  if (listError) throw listError;
  const existing = list.users.find((user) => user.email === email);
  if (existing) return existing;
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: crypto.randomUUID() + crypto.randomUUID(),
    email_confirm: true,
    user_metadata: { display_name: "Nadhif demo team" },
  });
  if (error) throw error;
  return data.user;
}

console.log(`Seeding ${count} demo sites into ${url} …`);
const demoUser = await findOrCreateDemoUser();
console.log(`Demo user: ${demoUser.id}`);

// Clean previous demo content (cascades to reports, cleanups and events).
const { error: cleanupError } = await supabase.from("sites").delete().eq("is_demo", true);
if (cleanupError) throw cleanupError;

let created = 0;
for (let index = 0; index < count; index += 1) {
  const cityIndex = index % CITIES.length;
  const city = CITIES[cityIndex];
  const lat = round(city.lat + (random() - 0.5) * 0.07);
  const lng = round(city.lng + (random() - 0.5) * 0.09);
  const status = pick(STATUSES);
  const daysAgo = Math.floor(random() * 40) + 1;
  const firstReported = new Date(Date.now() - daysAgo * 86400000).toISOString();
  const detectionCount = 1 + Math.floor(random() * 3);

  const detections = Array.from({ length: detectionCount }, () => {
    const w = round(0.12 + random() * 0.34, 4);
    const h = round(0.1 + random() * 0.3, 4);
    return {
      class: pick(CLASSES),
      confidence: round(0.62 + random() * 0.35, 2),
      bbox: [round(random() * (0.9 - w), 4), round(random() * (0.9 - h), 4), w, h],
    };
  });

  const { data: severity, error: severityError } = await supabase.rpc("compute_severity", {
    p_detections: detections,
  });
  if (severityError) throw severityError;

  const beforePath = `${demoUser.id}/demo-${index + 1}-before.webp`;
  const beforeImage = await sharp(Buffer.from(illustration({ cityIndex, index, cleaned: false })))
    .webp({ quality: 78 })
    .toBuffer();
  const { error: uploadError } = await supabase.storage
    .from("report-photos")
    .upload(beforePath, beforeImage, { contentType: "image/webp", upsert: true });
  if (uploadError) throw uploadError;

  const { data: site, error: siteError } = await supabase
    .from("sites")
    .insert({
      location: `SRID=4326;POINT(${lng} ${lat})`,
      status,
      first_reported_at: firstReported,
      last_reported_at: firstReported,
      is_demo: true,
      hidden: status === "rejected",
      cleaned_at:
        status === "cleaned"
          ? new Date(Date.now() - random() * daysAgo * 86400000).toISOString()
          : null,
    })
    .select("id")
    .single();
  if (siteError) throw siteError;

  const reportCount = 1 + Math.floor(random() * 3);
  for (let r = 0; r < reportCount; r += 1) {
    const { error: reportError } = await supabase.from("reports").insert({
      site_id: site.id,
      user_id: demoUser.id,
      photo_path: beforePath,
      photo_width: 960,
      photo_height: 600,
      detections,
      detection_summary: severity,
      severity_score: severity.score,
      severity_formula_version: severity.formula_version,
      location: `SRID=4326;POINT(${lng} ${lat})`,
      accuracy_m: 10 + Math.round(random() * 40),
      model_version: "mock-v0",
      is_demo: true,
      created_at: new Date(Date.now() - (daysAgo - r) * 86400000).toISOString(),
    });
    if (reportError) throw reportError;
  }

  const eventTypes = ["reported"];
  if (["verified", "claimed", "cleaned"].includes(status)) eventTypes.push("verified");
  if (["claimed", "cleaned"].includes(status)) eventTypes.push("claimed");
  if (status === "cleaned") eventTypes.push("cleaned");

  for (const [eventIndex, type] of eventTypes.entries()) {
    await supabase.from("site_events").insert({
      site_id: site.id,
      type,
      actor_id: demoUser.id,
      payload: { demo: true },
      created_at: new Date(Date.now() - (daysAgo - eventIndex) * 86400000).toISOString(),
    });
  }

  if (["claimed", "cleaned"].includes(status)) {
    let afterPath = null;
    if (status === "cleaned") {
      afterPath = `${demoUser.id}/demo-${index + 1}-after.webp`;
      const afterImage = await sharp(Buffer.from(illustration({ cityIndex, index, cleaned: true })))
        .webp({ quality: 78 })
        .toBuffer();
      const { error } = await supabase.storage
        .from("cleanup-photos")
        .upload(afterPath, afterImage, { contentType: "image/webp", upsert: true });
      if (error) throw error;
    }
    await supabase.from("cleanups").insert({
      site_id: site.id,
      volunteer_id: demoUser.id,
      status: status === "cleaned" ? "verified" : "claimed",
      after_photo_path: afterPath,
      after_severity: status === "cleaned" ? 8 : null,
      claimed_at: firstReported,
      verified_at: status === "cleaned" ? new Date().toISOString() : null,
      verification: status === "cleaned" ? { demo: true } : null,
      is_demo: true,
    });
  }

  const { error: recomputeError } = await supabase.rpc("recompute_site", { p_site_id: site.id });
  if (recomputeError) throw recomputeError;

  created += 1;
  if (created % 10 === 0) console.log(`  ${created}/${count} sites`);
}

console.log(`Done: ${created} demo sites seeded. All rows have is_demo = true.`);

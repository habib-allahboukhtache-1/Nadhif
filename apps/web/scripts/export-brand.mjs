import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const brandDir = path.resolve(process.cwd(), "public/brand");
await mkdir(brandDir, { recursive: true });

const faviconSvg = await readFile(path.join(brandDir, "favicon.svg"));
const markSvg = await readFile(path.join(brandDir, "nadhif-mark.svg"));

const iconSizes = [
  { name: "favicon-16.png", size: 16 },
  { name: "favicon-32.png", size: 32 },
  { name: "apple-touch-icon.png", size: 180 },
  { name: "icon-192.png", size: 192 },
  { name: "icon-512.png", size: 512 },
];

for (const { name, size } of iconSizes) {
  await sharp(faviconSvg, { density: 384 })
    .resize(size, size)
    .png()
    .toFile(path.join(brandDir, name));
}

// Maskable icon with safe padding on solid dark forest background
const maskableMark = await sharp(markSvg, { density: 384 }).resize(320, 320).png().toBuffer();
await sharp({
  create: {
    width: 512,
    height: 512,
    channels: 4,
    background: { r: 7, g: 13, b: 11, alpha: 1 },
  },
})
  .composite([{ input: maskableMark, gravity: "center" }])
  .png()
  .toFile(path.join(brandDir, "icon-maskable-512.png"));

// OG image (1200x630) is rendered from HTML with the real brand fonts by
// scripts/export-og.mjs so the exported PNG never falls back to system fonts.

console.log("Exported Nadhif brand PNG assets to public/brand/");

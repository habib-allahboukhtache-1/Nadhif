/**
 * Renders public/brand/og-image.png (1200×630) with the real brand fonts
 * embedded as data URIs, so no network or installed fonts are required.
 *
 * Usage: pnpm --filter @nadhif/web brand:og
 */
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import path from "node:path";

const fontsDir = path.resolve(process.cwd(), "src/fonts");
const font = async (file) =>
  `data:font/woff2;base64,${(await readFile(path.join(fontsDir, file))).toString("base64")}`;

const display = await font("bricolage-grotesque-latin-wght-normal.woff2");
const body = await font("plus-jakarta-sans-latin-wght-normal.woff2");
const mono = await font("jetbrains-mono-latin-wght-normal.woff2");
const arabic = await font("ibm-plex-sans-arabic-arabic-600-normal.woff2");

const html = `<!doctype html>
<html><head><meta charset="utf-8" />
<style>
  @font-face { font-family: "NadhifDisplay"; src: url("${display}") format("woff2"); font-weight: 200 800; }
  @font-face { font-family: "NadhifBody"; src: url("${body}") format("woff2"); font-weight: 200 800; }
  @font-face { font-family: "NadhifMono"; src: url("${mono}") format("woff2"); font-weight: 100 800; }
  @font-face { font-family: "NadhifArabic"; src: url("${arabic}") format("woff2"); font-weight: 600; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1200px; height: 630px; overflow: hidden;
    background: #070d0b; color: #edf5f1;
    font-family: "NadhifBody", system-ui, sans-serif;
    position: relative;
  }
  .glow-a { position: absolute; inset: -20% 45% 20% -25%;
    background: radial-gradient(circle, rgba(52,229,157,0.26) 0%, transparent 62%); }
  .glow-b { position: absolute; inset: 30% -25% -30% 45%;
    background: radial-gradient(circle, rgba(56,189,248,0.16) 0%, transparent 62%); }
  .grid { position: absolute; inset: 0; opacity: 0.5;
    background-image: linear-gradient(to right, rgba(237,245,241,0.055) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(237,245,241,0.055) 1px, transparent 1px);
    background-size: 72px 72px;
    mask-image: radial-gradient(ellipse at center, black 25%, transparent 80%); }
  .frame { position: absolute; inset: 56px; border: 1.5px solid rgba(237,245,241,0.14);
    border-radius: 32px; background: linear-gradient(120deg, rgba(255,255,255,0.055), rgba(52,229,157,0.02));
    display: flex; align-items: center; gap: 24px; padding: 56px; }
  .left { flex: 1; display: flex; flex-direction: column; gap: 0; }
  .brandrow { display: flex; align-items: center; gap: 20px; }
  .wordmark { font-family: "NadhifDisplay"; font-size: 84px; font-weight: 700; letter-spacing: -0.035em; line-height: 1; }
  .arabic { font-family: "NadhifArabic"; font-size: 50px; color: #34e59d; direction: rtl; margin-top: 6px; }
  .tagline { margin-top: 30px; font-size: 34px; font-weight: 500; color: #c8d9d0; letter-spacing: -0.01em; }
  .sub { margin-top: 14px; font-size: 19px; font-weight: 400; color: #8fa69b; max-width: 430px; line-height: 1.45; }
  .pill { margin-top: 30px; align-self: flex-start; display: inline-flex; align-items: center; gap: 8px;
    padding: 9px 18px; border-radius: 999px; border: 1px solid rgba(52,229,157,0.4);
    background: rgba(52,229,157,0.12); color: #6ef0b9; font-size: 14px; font-weight: 600; }
  .dot { width: 7px; height: 7px; border-radius: 999px; background: #34e59d; }
  .card { width: 316px; border-radius: 22px; border: 1.5px solid rgba(52,229,157,0.32);
    background: rgba(13,24,20,0.85); padding: 22px; display: flex; flex-direction: column; gap: 14px; }
  .photo { position: relative; height: 196px; border-radius: 14px; background: #10211b; overflow: hidden; }
  .photo .waste { position: absolute; bottom: 0; left: 0; right: 0; height: 54px;
    background: linear-gradient(to top, #22352c, transparent); }
  .box { position: absolute; border-radius: 6px; border: 2.5px dashed; }
  .box.red { left: 26px; top: 42px; width: 106px; height: 82px; border-color: #f87166; background: rgba(248,113,102,0.12); }
  .box.amber { right: 26px; top: 78px; width: 88px; height: 72px; border-color: #f5b747; background: rgba(245,183,71,0.12); }
  .tag { position: absolute; height: 18px; border-radius: 4px; font-family: "NadhifMono"; font-size: 9px;
    font-weight: 700; color: #06120d; display: flex; align-items: center; padding: 0 6px; }
  .tag.red { left: 26px; top: 24px; background: #f87166; width: 72px; }
  .tag.amber { right: 26px; top: 60px; background: #f5b747; width: 62px; }
  .scan { position: absolute; left: 0; right: 0; top: 130px; height: 2px; background: rgba(52,229,157,0.85);
    box-shadow: 0 0 12px 2px rgba(52,229,157,0.35); }
  .sevbar { display: flex; height: 9px; border-radius: 999px; overflow: hidden; }
  .sevbar span { flex: 1; }
  .cardmeta { display: flex; align-items: center; justify-content: space-between; font-family: "NadhifMono"; font-size: 11px; color: #a6b8af; }
  .cardmeta .k { color: #849d91; }
</style></head>
<body>
  <div class="glow-a"></div><div class="glow-b"></div><div class="grid"></div>
  <div class="frame">
    <div class="left">
      <div class="brandrow">
        <svg width="96" height="96" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="ogbowl" x1="12" y1="18" x2="52" y2="52" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#6EF0B9"/><stop offset="55%" stop-color="#34E59D"/><stop offset="100%" stop-color="#0FA96E"/>
            </linearGradient>
            <radialGradient id="ogdot" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stop-color="#C9FCE6"/><stop offset="100%" stop-color="#22CE8A"/>
            </radialGradient>
          </defs>
          <path d="M11 22A4 4 0 0 1 19 22A13 13 0 0 0 45 22A4 4 0 0 1 53 22C53 36.8 43.8 45.2 33.8 50.8Q32 51.8 30.2 50.8C20.2 45.2 11 36.8 11 22Z" fill="url(#ogbowl)"/>
          <circle cx="32" cy="18" r="6.5" fill="url(#ogdot)"/>
        </svg>
        <div>
          <div class="wordmark">Nadhif</div>
          <div class="arabic">نظيف</div>
        </div>
      </div>
      <div class="tagline">Spot it. Pin it. Clear it.</div>
      <div class="sub">Citizen waste reporting with in-browser computer vision and verified cleanups.</div>
      <div class="pill"><span class="dot"></span>Arbiter Hacks V1 · Rethinking Waste</div>
    </div>
    <div class="card">
      <div class="photo">
        <div class="waste"></div>
        <div class="box red"></div><div class="box amber"></div>
        <div class="tag red">94%</div><div class="tag amber">88%</div>
        <div class="scan"></div>
      </div>
      <div class="sevbar">
        <span style="background:#34e59d"></span><span style="background:#84cc5c"></span>
        <span style="background:#f5b747"></span><span style="background:#f58547"></span>
        <span style="background:#f87166"></span>
      </div>
      <div class="cardmeta"><span>ON-DEVICE CV</span><span class="k">ZERO GPU COST</span></div>
      <div class="cardmeta"><span>OPEN CIVIC MAP</span><span class="k">MIT</span></div>
    </div>
  </div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 1,
});
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.resolve(process.cwd(), "public/brand/og-image.png") });
await browser.close();
console.log("Rendered public/brand/og-image.png (1200×630) with self-hosted fonts.");

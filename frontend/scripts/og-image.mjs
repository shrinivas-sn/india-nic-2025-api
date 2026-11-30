import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const meta = JSON.parse(fs.readFileSync(path.join(frontendDir, '..', 'data', 'nic', 'meta.json'), 'utf8'));
const publicDir = path.join(frontendDir, 'public');
const outPng = path.join(publicDir, 'og-image.png');
const tempHtml = path.join(publicDir, '.og-image-render.html');

const chromeCandidates = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

const browser = chromeCandidates.find((p) => fs.existsSync(p));
if (!browser) {
  throw new Error(`No headless Chrome/Edge binary found in: ${chromeCandidates.join(', ')}`);
}

const n25 = meta.counts.nic2025;
const n08 = meta.counts.nic2008;

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: 1200px;
        height: 630px;
        overflow: hidden;
        background: #F3F5F8;
        color: #0F1B2D;
        font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      }
      .frame {
        width: 1200px;
        height: 630px;
        padding: 50px 60px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        background:
          radial-gradient(circle at 90% 12%, rgba(14, 90, 111, 0.14), transparent 40%),
          linear-gradient(180deg, #F8FAFC 0%, #EDF1F6 100%);
        border: 2px solid #CBD5E1;
      }
      .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 1px solid #CBD5E1;
        padding-bottom: 18px;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 14px;
        font-size: 22px;
        font-weight: 700;
        color: #0F1B2D;
      }
      .seal {
        width: 40px;
        height: 36px;
        border-radius: 6px;
        background: #0F1B2D;
        border: 2px solid #0E5A6F;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: #F3F5F8;
        font-family: Consolas, monospace;
        font-size: 14px;
        font-weight: 700;
      }
      .badge {
        font-family: Consolas, monospace;
        font-size: 15px;
        font-weight: 600;
        color: #0E5A6F;
        border: 1.5px solid #0E5A6F;
        padding: 6px 14px;
        border-radius: 999px;
        background: #FFFFFF;
      }
      .main {
        display: grid;
        grid-template-columns: 1.15fr 0.85fr;
        gap: 40px;
        align-items: center;
      }
      h1 {
        font-size: 50px;
        line-height: 1.08;
        color: #0F1B2D;
        margin-bottom: 16px;
        letter-spacing: -0.02em;
      }
      p {
        font-size: 22px;
        line-height: 1.45;
        color: #334155;
      }
      .ledger-card {
        background: #FFFFFF;
        border: 1.5px solid #CBD5E1;
        border-radius: 10px;
        padding: 24px 26px;
        box-shadow: 0 10px 26px rgba(15, 27, 45, 0.08);
      }
      .ledger-title {
        font-family: Consolas, monospace;
        font-size: 14px;
        color: #0E5A6F;
        margin-bottom: 14px;
        font-weight: 700;
      }
      .ledger-row {
        display: flex;
        justify-content: space-between;
        padding: 9px 0;
        border-top: 1px solid #E2E8F0;
        font-size: 17px;
      }
      .ledger-row strong {
        font-family: Consolas, monospace;
        color: #0F1B2D;
      }
      .footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-top: 1px solid #CBD5E1;
        padding-top: 16px;
        font-size: 16px;
        color: #475569;
      }
      .mono {
        font-family: Consolas, monospace;
        color: #0F1B2D;
        font-weight: 600;
      }
    </style>
  </head>
  <body>
    <div class="frame">
      <div class="top">
        <div class="brand">
          <span class="seal">NIC</span>
          <span>India NIC-2025 &amp; Crosswalk API</span>
        </div>
        <div class="badge">FREE • KEYLESS • REST JSON</div>
      </div>

      <div class="main">
        <div>
          <h1>NIC-2025 6-Digit Codes &amp; NIC-2008 Crosswalk</h1>
          <p>Search ${n25.total_codes.toLocaleString('en-IN')} NIC-2025 codes across ${n25.sections} sections, ${n08.total_codes.toLocaleString('en-IN')} NIC-2008 codes, and MoSPI's 4-digit concordance.</p>
        </div>

        <div class="ledger-card">
          <div class="ledger-title">GET /v1/crosswalk?from=nic2008&amp;code=2610</div>
          <div class="ledger-row"><span>NIC-2025 6-Digit Sub-Classes</span><strong>${n25.subclasses.toLocaleString('en-IN')}</strong></div>
          <div class="ledger-row"><span>NIC-2025 Total Codes</span><strong>${n25.total_codes.toLocaleString('en-IN')}</strong></div>
          <div class="ledger-row"><span>NIC-2008 Total Codes</span><strong>${n08.total_codes.toLocaleString('en-IN')}</strong></div>
          <div class="ledger-row"><span>Concordance Classes</span><strong>${meta.counts.crosswalk.nic2025_classes_mapped} ↔ ${meta.counts.crosswalk.nic2008_classes_mapped}</strong></div>
          <div class="ledger-row"><span>Sections Covered</span><strong>A – V (${n25.sections})</strong></div>
        </div>
      </div>

      <div class="footer">
        <span>Source: NSO / MoSPI (mospi.gov.in) — GSDD 2026 Category A</span>
        <span class="mono">/v1/nic2025 • /v1/nic2008 • /v1/crosswalk • /v1/sections</span>
      </div>
    </div>
  </body>
</html>`;

await fs.promises.mkdir(publicDir, { recursive: true });
await fs.promises.writeFile(tempHtml, html);

try {
  execFileSync(
    browser,
    [
      '--headless',
      '--disable-gpu',
      '--hide-scrollbars',
      '--window-size=1200,630',
      `--screenshot=${outPng}`,
      `file:///${tempHtml.replace(/\\/g, '/')}`,
    ],
    { stdio: 'pipe' },
  );
  const stat = await fs.promises.stat(outPng);
  console.log(`[og-image] Generated ${outPng} (${(stat.size / 1024).toFixed(1)} KB)`);
} finally {
  await fs.promises.rm(tempHtml, { force: true });
}

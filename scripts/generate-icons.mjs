#!/usr/bin/env node
/**
 * Rasterizes apps/extension/icons/logo.svg into crisp 16, 32, 48, 128 px PNG icons
 * using Headless Chrome Canvas (zero native build dependencies).
 */
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFileSync } from 'child_process';
import { pathToFileURL, fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ICONS_DIR = path.join(ROOT, 'apps', 'extension', 'icons');
const SVG_PATH = path.join(ICONS_DIR, 'logo.svg');
const SIZES = [16, 32, 48, 128];

const CHROME_CANDIDATES = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium'
].filter(Boolean);

const chromePath = CHROME_CANDIDATES.find(p => fs.existsSync(p));
if (!chromePath) {
    throw new Error('Chrome executable not found for icon rasterization');
}

const svgText = fs.readFileSync(SVG_PATH, 'utf8');
const svgB64 = Buffer.from(svgText, 'utf8').toString('base64');

const html = `<!DOCTYPE html><html><body><pre id="out">PENDING</pre><script>
(async () => {
  const img = new Image();
  img.src = 'data:image/svg+xml;base64,${svgB64}';
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
  const results = {};
  for (const sz of ${JSON.stringify(SIZES)}) {
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, sz, sz);
    results[sz] = c.toDataURL('image/png').replace(/^data:image\\/png;base64,/, '');
  }
  document.getElementById('out').textContent = JSON.stringify(results);
})();
</script></body></html>`;

const tmpHtml = path.join(os.tmpdir(), `ls-icon-gen-${Date.now()}.html`);
fs.writeFileSync(tmpHtml, html, 'utf8');
try {
    const dom = execFileSync(chromePath, [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--virtual-time-budget=3000',
        '--dump-dom',
        pathToFileURL(tmpHtml).href
    ], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });

    const m = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/);
    if (!m) throw new Error('Failed to extract rasterized icon JSON');
    const json = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
    for (const sz of SIZES) {
        const buf = Buffer.from(json[sz], 'base64');
        const outPath = path.join(ICONS_DIR, `icon-${sz}.png`);
        fs.writeFileSync(outPath, buf);
        console.log(`✅ Generated ${outPath} (${buf.length} bytes)`);
    }
} finally {
    try { fs.unlinkSync(tmpHtml); } catch (e) {}
}

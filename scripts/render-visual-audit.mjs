#!/usr/bin/env node
/**
 * LinkScope Phase 2 — 2× HiDPI Real Headless Chromium Visual Audit Renderer
 * Renders 4 real 2× HiDPI PNG screenshots outside the Git repo under brain/scratch/
 * for mandatory direct visual inspection per docs/PROJECT_STATE.md Section 4:
 *   1. audit_badges_dark_light.png   (Dark & Light + strict CSP + <base href> + hostile SVG CSS + Normal vs Morphed 4 aesthetics)
 *   2. audit_hover_cards_themes.png  (Obsidian Dark, Frosted Light & Cyber Neon Hover Intelligence Cards)
 *   3. audit_popup.png               (Real apps/extension/src/popup.html Command Deck & Morph Studio)
 *   4. audit_sidepanel_warroom.png   (Real apps/extension/src/sidepanel.html Live Link Intelligence War-Room)
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';

const execFileAsync = promisify(execFile);
import {
    renderCountryFlagSvg,
    renderMorphBadgeHtml,
    buildMorphBadgeCss,
    MORPH_PRESETS,
    getResolvedThemePalette,
    computeLinkRisk
} from '../packages/core/src/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const EXT_DIR = path.join(ROOT, 'apps', 'extension');
const OUT_DIR = 'C:\\Users\\莊凡頡\\.gemini\\antigravity\\brain\\9cb731bb-06cb-4c94-8020-8d3072eb227d\\scratch';

const CHROME_CANDIDATES = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
].filter(Boolean);
const chromePath = CHROME_CANDIDATES.find(p => fs.existsSync(p));
if (!chromePath) throw new Error('Chrome executable not found');

fs.mkdirSync(OUT_DIR, { recursive: true });

async function captureScreenshot(url, outPng, width, height) {
    await execFileAsync(chromePath, [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--hide-scrollbars',
        '--force-device-scale-factor=2',
        `--window-size=${width},${height}`,
        '--virtual-time-budget=3500',
        `--screenshot=${outPng}`,
        url
    ], { timeout: 20000 });
    const bytes = fs.statSync(outPng).size;
    console.log(`📸 Rendered 2× HiDPI ${path.basename(outPng)} (${width}×${height} @2x, ${(bytes / 1024).toFixed(1)} KB)`);
}

function buildBadgesShowcaseHtml() {
    const samples = [
        { code: 'us', rawCountry: 'United States', city: 'San Francisco', ip: '104.21.41.121', provider: { name: 'Cloudflare', icon: '🟧' }, ping: 14, style: 'aurora', label: 'Aurora Glow · Stealth Flag → Full', preset: { ...MORPH_PRESETS.stealth_full, badgeMorphStyle: 'aurora' } },
        { code: 'tw', rawCountry: 'Taiwan', city: 'Taipei', ip: '168.95.1.1', provider: { name: 'HiNet', icon: '📡' }, ping: 0, style: 'prism', label: 'Prism Rail · Country → Full', preset: { ...MORPH_PRESETS.country_telemetry, badgeMorphStyle: 'prism' } },
        { code: 'jp', rawCountry: 'Japan', city: 'Tokyo', ip: '202.232.2.1', provider: { name: 'AWS', icon: '🟨' }, ping: 28, style: 'neon', label: 'Cyber Neon · Country ⇄ IP+Cloud', preset: { ...MORPH_PRESETS.cyber_swap, badgeMorphStyle: 'neon' } },
        { code: 'de', rawCountry: 'Germany', city: 'Frankfurt', ip: '95.216.1.1', provider: { name: 'Hetzner', icon: '🛡️' }, ping: 41, style: 'minimal', label: 'Minimal · HTTP + Shodan CVE Alert', preset: { ...MORPH_PRESETS.country_telemetry, badgeMorphStyle: 'minimal' }, isHttp: true, shodan: { ports: [22, 80], vulns: ['CVE-2024-6387'] } },
        { code: 'sg', rawCountry: 'Singapore', city: 'Singapore', ip: '151.101.1.69', provider: { name: 'Fastly', icon: '⚡' }, ping: 19, style: 'aurora', label: 'Punycode Homograph Phishing Alert', preset: { ...MORPH_PRESETS.country_telemetry, badgeMorphStyle: 'aurora' }, isPhish: true }
    ];

    const renderPanel = (isDark) => {
        const rows = samples.map((s, idx) => {
            const cfg = { ...s.preset, badgeTheme: isDark ? 'dark' : 'light', accentColor: s.style === 'neon' ? '#8b5cf6' : '#3b82f6', badgeFontSize: 11.5, badgeRadius: 6, badgeOpacity: 0.96 };
            const css = buildMorphBadgeCss(cfg, { darkPage: isDark, shadowScoped: false });
            const info = { code: s.code, rawCountry: s.rawCountry, city: s.city, ip: s.ip, provider: s.provider, ping: s.ping, isPhish: Boolean(s.isPhish), shodan: s.shodan || null };
            const html = renderMorphBadgeHtml(info, cfg, { isHttp: Boolean(s.isHttp) });
            const scopeClass = `scope-${isDark ? 'd' : 'l'}-${idx}`;
            const scopedCss = css.replace(/\.ls-badge(?![a-zA-Z0-9_-])/g, `.${scopeClass} .ls-badge`);
            const extraCls = `${s.isPhish ? 'ls-phishing' : 'ls-redirected'}`;
            return `
                <style>${scopedCss}</style>
                <div class="row ${scopeClass}">
                    <div class="row-lbl">${s.label}</div>
                    <div class="row-pair">
                        <div class="state-col"><span class="state-tag">Normal</span><span class="ls-badge ${extraCls}">${html}</span></div>
                        <div class="state-col"><span class="state-tag state-exp">Expanded (Morphed)</span><span class="ls-badge ${extraCls} ls-morphed">${html}</span></div>
                    </div>
                </div>`;
        }).join('\n');

        return `<section class="panel ${isDark ? 'dark' : 'light'}">
            <h2>${isDark ? '🌙 Dark Page · Strict CSP + Hostile SVG Reset' : '☀️ Light Page · Strict CSP + Hostile SVG Reset'}</h2>
            ${rows}
        </section>`;
    };

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none';" />
<base href="https://base-audit.example.org/nested/" />
<title>LinkScope Kinetic Adaptive Morphing Badges — 2× Visual Audit</title>
<style>
  /* Hostile host-page reset proving !important & vector flag isolation */
  svg { width: 300px; height: 300px; stroke: #ef4444; fill: #22c55e; filter: grayscale(1); transform: rotate(25deg); }
  * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif; }
  body { margin: 0; padding: 18px; background: #020617; color: #f8fafc; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .panel { border-radius: 16px; padding: 18px 20px; border: 1px solid rgba(148,163,184,0.2); }
  .panel.dark { background: #0f172a; color: #f1f5f9; }
  .panel.light { background: #f8fafc; color: #0f172a; }
  h2 { margin: 0 0 14px; font-size: 14px; font-weight: 700; letter-spacing: -0.01em; }
  .row { padding: 10px 0; border-top: 1px solid rgba(148,163,184,0.16); }
  .row-lbl { font-size: 11px; font-weight: 600; opacity: 0.72; margin-bottom: 7px; }
  .row-pair { display: flex; flex-direction: column; gap: 7px; }
  .state-col { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; }
  .state-tag { font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; width: 112px; flex-shrink: 0; opacity: 0.65; }
  .state-exp { color: #3b82f6; opacity: 0.95; }
</style>
</head>
<body>
  <div class="grid">
    ${renderPanel(true)}
    ${renderPanel(false)}
  </div>
</body>
</html>`;
}

function buildHoverCardsShowcaseHtml() {
    const cards = [
        { theme: 'obsidian', accent: '#3b82f6', title: 'Obsidian Dark', code: 'us', country: 'United States', city: 'San Francisco', domain: 'api.cloudflare.com', ip: '104.21.41.121', isp: 'Cloudflare, Inc. (AS13335)', cloud: '🟧 Cloudflare', hops: ['t.co', 'api.cloudflare.com'], trackers: 2, ports: [80, 443, 8443], vulns: [], isHttps: true, isPhish: false },
        { theme: 'frosted', accent: '#0ea5e9', title: 'Frosted Light', code: 'tw', country: 'Taiwan (台灣)', city: 'Taipei', domain: 'service.hinet.net', ip: '168.95.1.1', isp: 'Chunghwa Telecom (AS3462)', cloud: '📡 HiNet', hops: [], trackers: 0, ports: [22, 80, 443], vulns: ['CVE-2024-6387'], isHttps: true, isPhish: false },
        { theme: 'cyber', accent: '#8b5cf6', title: 'Cyber Neon', code: 'de', country: 'Germany', city: 'Frankfurt', domain: 'xn--pple-43d.com', ip: '95.216.1.1', isp: 'Hetzner Online (AS24940)', cloud: '🛡️ Hetzner', hops: ['bit.ly', 'xn--pple-43d.com'], trackers: 3, ports: [21, 22, 80, 3306], vulns: ['CVE-2023-44487', 'CVE-2024-6387'], isHttps: false, isPhish: true }
    ];

    const cardHtml = cards.map(c => {
        const p = getResolvedThemePalette({ uiTheme: c.theme, accentColor: c.accent }, true);
        const isLight = p.scheme === 'light';
        const risk = computeLinkRisk({ domain: c.domain, url: (c.isHttps ? 'https://' : 'http://') + c.domain, isPhish: c.isPhish, shodan: { ports: c.ports, vulns: c.vulns }, isRedirect: c.hops.length > 1, hopsCount: c.hops.length || 1, strippedCount: c.trackers });
        const flagSvg = renderCountryFlagSvg(c.code, { width: 22, height: 15, className: 'ls-flag-lg' });
        const riskColor = risk.score >= 40 ? '#ef4444' : (risk.score >= 20 ? '#f59e0b' : '#10b981');
        return `
        <div class="card-wrap">
          <div class="card-caption">${c.title} Theme</div>
          <div class="card" style="background:${p.bg}; color:${p.fg}; border:1px solid ${p.border}; box-shadow:${p.cardShadow};">
            ${c.isPhish ? `<div style="background:#dc2626; color:#fff; padding:5px 8px; border-radius:6px; font-weight:600; margin-bottom:8px; font-size:11px;">⚠️ Suspected Punycode Homograph Phishing Domain ↗</div>` : ''}
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid ${p.border}; padding-bottom:8px; margin-bottom:9px;">
              <span style="font-weight:700; font-size:13.5px; display:inline-flex; align-items:center; gap:8px;">${flagSvg}<span>${c.country}</span></span>
              <span style="display:inline-flex; align-items:center; gap:5px;">
                <span style="font-size:10px; font-weight:600; padding:1.5px 6px; border-radius:99px; background:rgba(16,185,129,0.14); color:${isLight ? '#047857' : '#34d399'}; border:1px solid rgba(16,185,129,0.3);">⚡ 0ms Local</span>
                <span style="font-size:10px; font-weight:700; padding:1.5px 6px; border-radius:99px; background:${riskColor}22; color:${riskColor};">🛡️ ${risk.score}/100</span>
              </span>
            </div>
            ${c.hops.length > 1 ? `<div style="background:${p.bgSub}; border:1px solid ${p.border}; border-left:3px solid ${p.accent}; border-radius:8px; padding:6px 10px; margin-bottom:8px; font-size:11px; display:flex; align-items:center; gap:5px;"><span>🔀 ${c.hops[0]} <b style="color:${p.accent};">➔ ${c.hops[1]}</b></span><span style="margin-left:auto; color:#10b981; font-size:10px; font-weight:600;">🧹 ${c.trackers} stripped</span></div>` : ''}
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; font-size:11.5px;">
              <span><b>Destination:</b> <span style="color:${p.accent}; font-weight:600;">${c.domain}</span> <span style="background:${p.bgSub}; border:1px solid ${p.border}; padding:1px 6px; border-radius:4px; font-size:10px; margin-left:4px;">${c.cloud}</span></span>
              <span style="font-size:10.5px; font-weight:600; color:${c.isHttps ? '#10b981' : '#ef4444'};">${c.isHttps ? '🔒 HTTPS' : '🔓 HTTP ⚠️'}</span>
            </div>
            <div style="font-size:11px; margin-bottom:3px;"><b>Server IP:</b> <code style="background:${p.bgSub}; padding:1px 5px; border-radius:4px; font-family:monospace;">${c.ip}</code> <span style="color:${p.fgMuted}; margin-left:5px;">(${c.city})</span></div>
            <div style="font-size:11px; color:${p.fgMuted}; margin-bottom:6px;"><b>ISP / ASN:</b> ${c.isp}</div>
            <div style="background:${p.bgSub}; border:1px solid ${p.border}; border-radius:8px; padding:7px 9px; margin-bottom:8px; font-size:11px; display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
              <b>📡 Ports:</b>
              ${c.ports.map(pt => `<span style="font-family:monospace; font-size:10.5px; padding:1px 6px; border-radius:5px; background:${p.bgInput}; border:1px solid ${[21,22,3306].includes(pt) ? '#f59e0b' : p.border}; color:${[21,22,3306].includes(pt) ? (isLight ? '#b45309' : '#fbbf24') : p.fg}; font-weight:${[21,22,3306].includes(pt) ? '700' : '500'};">${pt}</span>`).join('')}
              <span style="margin-left:auto; padding:1.5px 7px; border-radius:5px; font-size:10.5px; font-weight:700; background:${c.vulns.length ? 'rgba(239,68,68,0.18)' : 'rgba(16,185,129,0.14)'}; color:${c.vulns.length ? (isLight ? '#b91c1c' : '#fca5a5') : (isLight ? '#047857' : '#34d399')}; border:1px solid ${c.vulns.length ? '#ef4444' : 'rgba(16,185,129,0.4)'};">${c.vulns.length ? `🚨 ${c.vulns.length} CVE${c.vulns.length > 1 ? 's' : ''}` : '✅ 0 CVEs'}</span>
            </div>
            <div style="display:grid; grid-template-columns:1.1fr 0.9fr 1.1fr; gap:5px;">
              <span class="btn" style="background:${p.accent}; border-color:${p.accent}; color:#fff;">🔍 Whois</span>
              <span class="btn" style="background:${p.accent}; border-color:${p.accent}; color:#fff;">🌐 BGP / IP</span>
              <span class="btn" style="background:${p.accent}; border-color:${p.accent}; color:#fff;">🛡️ War-Room</span>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:5px; margin-top:5px;">
              <span class="btn" style="background:${p.bgSub}; border-color:${p.border}; color:${p.fg};">⚡ Live RDAP</span>
              <span class="btn" style="background:${p.bgSub}; border-color:${p.border}; color:${p.fg};">🛡️ VirusTotal</span>
              <span class="btn" style="background:${p.bgSub}; border-color:${p.border}; color:${p.fg};">📡 Shodan</span>
              <span class="btn" style="background:${p.bgSub}; border-color:${p.border}; color:${p.fg};">📝 Copy MD Card</span>
            </div>
          </div>
        </div>`;
    }).join('\n');

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none';" />
<title>LinkScope Hover Cards — 2× Visual Audit</title>
<style>
  * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif; font-variant-numeric: tabular-nums; }
  body { margin: 0; padding: 24px; background: radial-gradient(circle at top, #1e293b, #020617); color: #f8fafc; }
  .row { display: grid; grid-template-columns: repeat(3, 360px); gap: 20px; justify-content: center; }
  .card-caption { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #94a3b8; margin-bottom: 8px; text-align: center; }
  .card { border-radius: 14px; padding: 14px 16px; font-size: 12px; line-height: 1.5; }
  .ls-flag-lg { display: inline-block; width: 22px; height: 15px; border-radius: 2.5px; box-shadow: 0 0 0 0.5px rgba(128,128,128,0.35); flex-shrink: 0; }
  .btn { border: 1px solid transparent; border-radius: 6px; padding: 5.5px 7px; font-size: 11px; font-weight: 500; text-align: center; display: inline-flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap; }
</style>
</head>
<body>
  <div class="row">${cardHtml}</div>
</body>
</html>`;
}

// Serve apps/extension over local HTTP with a clean mock chrome.* shim injected ONLY for visual audit screenshots
function startAuditServer() {
    const mockIntel = {
        tabId: 1,
        host: 'news.ycombinator.com',
        url: 'https://news.ycombinator.com/',
        updatedAt: Date.now(),
        focusedDomain: 'api.cloudflare.com',
        dbStats: { rangeCount: 405962, asnCount: 79397, countryCount: 242, buildDate: '2026-11-29' },
        items: [
            { rawUrl: 'https://bit.ly/demo', finalUrl: 'http://xn--pple-43d.com/login', cleanUrl: 'http://xn--pple-43d.com/login', finalDom: 'xn--pple-43d.com', rootDom: 'xn--pple-43d.com', ip: '95.216.1.1', code: 'DE', country: 'Germany', city: 'Frankfurt', isp: 'Hetzner Online (AS24940)', provider: 'Hetzner', providerIcon: '🛡️', ports: [22, 80, 3306], vulns: ['CVE-2024-6387', 'CVE-2023-44487'], isHttps: false, isPhish: true, isRedirect: true, hops: ['bit.ly', 'xn--pple-43d.com'], strippedCount: 2, risk: { score: 94, level: 'critical', signals: ['Punycode', 'HTTP', '2 CVEs'] } },
            { rawUrl: 'https://cloudflare.com', finalUrl: 'https://api.cloudflare.com/', cleanUrl: 'https://api.cloudflare.com/', finalDom: 'api.cloudflare.com', rootDom: 'cloudflare.com', ip: '104.21.41.121', code: 'US', country: 'United States', city: 'San Francisco', isp: 'Cloudflare, Inc. (AS13335)', provider: 'Cloudflare', providerIcon: '🟧', ports: [80, 443], vulns: [], isHttps: true, isPhish: false, isRedirect: false, hops: ['api.cloudflare.com'], strippedCount: 0, risk: { score: 0, level: 'safe', signals: [] } },
            { rawUrl: 'https://github.com/KeevYelz/linkscope', finalUrl: 'https://github.com/KeevYelz/linkscope', cleanUrl: 'https://github.com/KeevYelz/linkscope', finalDom: 'github.com', rootDom: 'github.com', ip: '140.82.121.4', code: 'US', country: 'United States', city: 'San Francisco', isp: 'GitHub, Inc. (AS36459)', provider: 'GitHub', providerIcon: '🐙', ports: [22, 80, 443], vulns: [], isHttps: true, isPhish: false, isRedirect: false, hops: ['github.com'], strippedCount: 0, risk: { score: 10, level: 'low', signals: ['Port 22'] } },
            { rawUrl: 'https://www.hinet.net/', finalUrl: 'https://www.hinet.net/', cleanUrl: 'https://www.hinet.net/', finalDom: 'www.hinet.net', rootDom: 'hinet.net', ip: '168.95.1.1', code: 'TW', country: 'Taiwan', city: 'Taipei', isp: 'Chunghwa HiNet (AS3462)', provider: 'HiNet', providerIcon: '📡', ports: [80, 443], vulns: [], isHttps: true, isPhish: false, isRedirect: false, hops: ['www.hinet.net'], strippedCount: 1, risk: { score: 0, level: 'safe', signals: [] } },
            { rawUrl: 'https://iij.ad.jp/', finalUrl: 'https://www.iij.ad.jp/', cleanUrl: 'https://www.iij.ad.jp/', finalDom: 'www.iij.ad.jp', rootDom: 'iij.ad.jp', ip: '202.232.2.1', code: 'JP', country: 'Japan', city: 'Tokyo', isp: 'Internet Initiative Japan (AS2497)', provider: '', providerIcon: '', ports: [80, 443], vulns: [], isHttps: true, isPhish: false, isRedirect: false, hops: ['www.iij.ad.jp'], strippedCount: 0, risk: { score: 0, level: 'safe', signals: [] } },
            { rawUrl: 'http://legacy.fastly.net/feed', finalUrl: 'http://legacy.fastly.net/feed', cleanUrl: 'http://legacy.fastly.net/feed', finalDom: 'legacy.fastly.net', rootDom: 'fastly.net', ip: '151.101.1.69', code: 'SG', country: 'Singapore', city: 'Singapore', isp: 'Fastly, Inc. (AS54113)', provider: 'Fastly', providerIcon: '⚡', ports: [80, 443], vulns: [], isHttps: false, isPhish: false, isRedirect: false, hops: ['legacy.fastly.net'], strippedCount: 0, risk: { score: 22, level: 'medium', signals: ['Unencrypted HTTP'] } }
        ]
    };

    const chromeShim = `<script>
        window.chrome = {
            tabs: {
                query: async () => [{ id: 1, url: 'https://news.ycombinator.com/' }],
                onActivated: { addListener: () => {} }
            },
            runtime: {
                lastError: null,
                onMessage: { addListener: () => {} },
                sendMessage: (msg, cb) => {
                    const intel = ${JSON.stringify(mockIntel)};
                    if (msg.type === 'LS_GET_CONFIG') cb && cb({ ok: true, config: { uiTheme: 'obsidian', accentColor: '#3b82f6', lang: 'en', badgeMorphTrigger: 'hover_badge', badgeMorphStyle: 'aurora' }, dbStats: intel.dbStats, cacheCount: 42 });
                    else if (msg.type === 'LS_GET_TAB_INTEL') cb && cb({ ok: true, intel });
                    else cb && cb({ ok: true });
                }
            }
        };
    </script>`;

    const mimeMap = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };

    return new Promise((resolve) => {
        const srv = http.createServer((req, res) => {
            const urlPath = (req.url || '/').split('?')[0];
            if (urlPath === '/audit/badges.html') {
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                return res.end(buildBadgesShowcaseHtml());
            }
            if (urlPath === '/audit/cards.html') {
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                return res.end(buildHoverCardsShowcaseHtml());
            }
            if (urlPath === '/audit/sidepanel-360.html') {
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                return res.end(`<!DOCTYPE html><html><head><meta charset="utf-8" /><style>html,body{margin:0;padding:12px;background:#020617;display:flex;justify-content:center;}iframe{width:360px;height:1120px;border:1px solid rgba(148,163,184,0.28);border-radius:12px;background:#080d1a;display:block;}</style></head><body><iframe src="/src/sidepanel.html"></iframe></body></html>`);
            }
            const filePath = path.join(EXT_DIR, urlPath.replace(/^\/+/, ''));
            if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
                res.writeHead(404);
                return res.end('Not found');
            }
            const ext = path.extname(filePath);
            if (ext === '.html') {
                let html = fs.readFileSync(filePath, 'utf8');
                html = html.replace('<head>', '<head>' + chromeShim);
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                return res.end(html);
            }
            res.writeHead(200, { 'Content-Type': mimeMap[ext] || 'application/octet-stream' });
            fs.createReadStream(filePath).pipe(res);
        });
        srv.listen(0, '127.0.0.1', () => {
            resolve({ server: srv, baseUrl: `http://127.0.0.1:${srv.address().port}` });
        });
    });
}

async function main() {
    const { server, baseUrl } = await startAuditServer();
    try {
        await captureScreenshot(`${baseUrl}/audit/badges.html`, path.join(OUT_DIR, 'audit_badges_dark_light.png'), 1220, 560);
        await captureScreenshot(`${baseUrl}/audit/cards.html`, path.join(OUT_DIR, 'audit_hover_cards_themes.png'), 1180, 460);
        await captureScreenshot(`${baseUrl}/src/popup.html`, path.join(OUT_DIR, 'audit_popup.png'), 404, 620);
        await captureScreenshot(`${baseUrl}/src/sidepanel.html`, path.join(OUT_DIR, 'audit_sidepanel_warroom.png'), 500, 1180);
        await captureScreenshot(`${baseUrl}/audit/sidepanel-360.html`, path.join(OUT_DIR, 'audit_sidepanel_narrow_360px.png'), 520, 1160);
        console.log(`\n✅ All 5 2× HiDPI visual audit PNGs saved to ${OUT_DIR}`);
    } finally {
        server.close();
    }
}

main().catch(err => {
    console.error('❌ Visual audit render failed:', err);
    process.exit(1);
});

#!/usr/bin/env node
/**
 * LinkScope Phase 2.6 (v2.3.0) — 2× HiDPI Real Headless Chromium Visual Audit Renderer
 * Renders 6 comprehensive 2× HiDPI PNG screenshots outside the Git repo under brain/scratch/
 * for mandatory direct visual inspection per docs/PROJECT_STATE.md Section 4:
 *   1. audit_badges_dark_light.png       (Dark & Light + strict CSP + <base href> + hostile SVG CSS + Normal vs Morphed 4 styles)
 *   2. audit_hover_cards_densities_rtl.png (Upgraded Hover Card across compact 310px / standard 360px / wide 410px / RTL Arabic)
 *   3. audit_studio_drawer_modes.png     (REAL content.bundle.js Shadow DOM 4-Tab Studio Drawer: Dark Tab 1 + Onboarding, Light Tab 2, RTL Arabic Tab 4)
 *   4. audit_popup_tabs_rtl.png          (REAL popup.html: Tab 1 + Onboarding, Tab 2 Shared Morph Preview, Tab 4 196-Lang + Paste Modal, RTL Arabic)
 *   5. audit_sidepanel_warroom.png       (REAL sidepanel.html Live Link Intelligence War-Room Dark)
 *   6. audit_sidepanel_narrow_rtl.png    (REAL sidepanel.html Narrow 360px + RTL Arabic side-by-side)
 */
import fs from 'fs';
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
import {
    EXT_I18N_EN,
    loadI18nPackFromGzip,
    resolveDictFromPack
} from '../apps/extension/src/i18n.js';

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
        '--virtual-time-budget=6000',
        `--screenshot=${outPng}`,
        url
    ], { timeout: 25000 });
    const bytes = fs.statSync(outPng).size;
    console.log(`📸 Rendered 2× HiDPI ${path.basename(outPng)} (${width}×${height} @2x, ${(bytes / 1024).toFixed(1)} KB)`);
}

function buildBadgesShowcaseHtml() {
    const samples = [
        { code: 'us', rawCountry: 'United States', city: 'San Francisco', ip: '104.21.41.121', provider: { name: 'Cloudflare', icon: '🟧' }, ping: 14, style: 'aurora', label: 'Aurora Glow · Stealth Flag → Full', preset: { ...MORPH_PRESETS.stealth_full, badgeMorphStyle: 'aurora' } },
        { code: 'tw', rawCountry: 'Taiwan', city: 'Taipei', ip: '3.169.55.118', provider: { name: 'AWS', icon: '🟨' }, ping: 123, style: 'prism', label: 'Prism Rail · Reconciled PoP (TW · Taipei) + NoTranslate Shield', preset: { ...MORPH_PRESETS.country_telemetry, badgeMorphStyle: 'prism' } },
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
                        <div class="state-col"><span class="state-tag">Normal</span><span class="ls-badge ${extraCls}" translate="no">${html}</span></div>
                        <div class="state-col"><span class="state-tag state-exp">Expanded (Morphed)</span><span class="ls-badge ${extraCls} ls-morphed" translate="no">${html}</span></div>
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
<title>LinkScope v2.3.0 Kinetic Adaptive Morphing Badges — 2× Visual Audit</title>
<style>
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

function buildHoverCardsDensitiesRtlHtml(arDict) {
    const cards = [
        { width: 310, rtl: false, dict: EXT_I18N_EN, theme: 'obsidian', accent: '#3b82f6', title: 'Compact (310px) · Obsidian Dark', code: 'us', country: 'United States', city: 'San Francisco', domain: 'api.cloudflare.com', ip: '104.21.41.121', isp: 'Cloudflare, Inc. (AS13335)', cloud: '🟧 Cloudflare', ping: 14, hops: ['t.co', 'api.cloudflare.com'], trackers: 2, ports: [80, 443, 8443], vulns: [], isHttps: true, isPhish: false, ctxBtn: '🔎 URLScan', ctxBar: 'Security Audit: Deep TLS & URLScan check ↗' },
        { width: 360, rtl: false, dict: EXT_I18N_EN, theme: 'frosted', accent: '#0ea5e9', title: 'Standard (360px) · Frosted Light', code: 'tw', country: 'Taiwan (台灣)', city: 'Taipei', domain: 'contenox.com', ip: '3.169.55.118', isp: 'Amazon.com, Inc. (AS16509)', cloud: '🟨 AWS', ping: 123, hops: [], trackers: 0, ports: [22, 80, 443], vulns: ['CVE-2024-6387'], isHttps: false, isPhish: false, ctxBtn: '🔐 SSL Audit', ctxBar: 'Security Audit: Deep TLS & URLScan check ↗' },
        { width: 410, rtl: false, dict: EXT_I18N_EN, theme: 'cyber', accent: '#8b5cf6', title: 'Wide (410px) · Cyber Neon', code: 'de', country: 'Germany', city: 'Frankfurt', domain: 'xn--pple-43d.com', ip: '95.216.1.1', isp: 'Hetzner Online (AS24940)', cloud: '🛡️ Hetzner', ping: 215, hops: ['bit.ly', 'xn--pple-43d.com'], trackers: 3, ports: [21, 22, 80, 3306], vulns: ['CVE-2023-44487', 'CVE-2024-6387'], isHttps: false, isPhish: true, ctxBtn: '📋 ICANN', ctxBar: 'Domain Lookup: Official ICANN WHOIS ↗' },
        { width: 360, rtl: true, dict: arDict, theme: 'obsidian', accent: '#10b981', title: 'RTL Arabic (360px · dir="rtl")', code: 'ae', country: 'الإمارات العربية المتحدة', city: 'Dubai', domain: 'cloud.example.ae', ip: '104.21.41.121', isp: 'Cloudflare, Inc. (AS13335)', cloud: '🟧 Cloudflare', ping: 32, hops: ['bit.ly', 'cloud.example.ae'], trackers: 1, ports: [80, 443], vulns: [], isHttps: true, isPhish: false, ctxBtn: `📋 ${arDict.icannLookupBtn}`, ctxBar: arDict.barAudit }
    ];

    const cardHtml = cards.map(c => {
        const t = (k) => c.dict[k] || EXT_I18N_EN[k] || k;
        const p = getResolvedThemePalette({ uiTheme: c.theme, accentColor: c.accent }, true);
        const isLight = p.scheme === 'light';
        const risk = computeLinkRisk({ domain: c.domain, url: (c.isHttps ? 'https://' : 'http://') + c.domain, isPhish: c.isPhish, shodan: { ports: c.ports, vulns: c.vulns }, isRedirect: c.hops.length > 1, hopsCount: c.hops.length || 1, strippedCount: c.trackers });
        const flagSvg = renderCountryFlagSvg(c.code, { width: 22, height: 15, className: 'ls-flag-lg' });
        const riskColor = risk.score >= 40 ? '#ef4444' : (risk.score >= 20 ? '#f59e0b' : '#10b981');
        const pingColor = c.ping < 80 ? '#10b981' : (c.ping < 180 ? '#f59e0b' : '#ef4444');
        const btnFont = c.width <= 320 ? '10.2px' : '11px';
        const btnPad = c.width <= 320 ? '4.5px 4px' : '5.5px 6px';
        return `
        <div class="card-wrap" style="width:${c.width}px;">
          <div class="card-caption">${c.title}</div>
          <div class="card" dir="${c.rtl ? 'rtl' : 'ltr'}" style="width:${c.width}px; background:${p.bg}; color:${p.fg}; border:1px solid ${p.border}; box-shadow:${p.cardShadow}; text-align:${c.rtl ? 'right' : 'left'};">
            ${c.isPhish ? `<div style="background:#dc2626; color:#fff; padding:5px 8px; border-radius:6px; font-weight:600; margin-bottom:8px; font-size:11px;">${t('phishingAlert')} ↗</div>` : ''}
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid ${p.border}; padding-bottom:8px; margin-bottom:9px; gap:6px;">
              <span style="font-weight:700; font-size:13px; display:inline-flex; align-items:center; gap:7px; min-width:0;">${flagSvg}<span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${c.country}</span></span>
              <span style="display:inline-flex; align-items:center; gap:4px; flex-shrink:0;">
                <span style="font-size:10px; font-weight:600; padding:1.5px 6px; border-radius:99px; background:rgba(16,185,129,0.14); color:${isLight ? '#047857' : '#34d399'}; border:1px solid rgba(16,185,129,0.3);">⚡ ${t('offlineLocalTag')}</span>
                <span style="font-size:10px; font-weight:700; padding:1.5px 6px; border-radius:99px; background:${riskColor}22; color:${riskColor};">🛡️ ${risk.score}/100</span>
              </span>
            </div>
            ${c.hops.length > 1 ? `<div style="background:${p.bgSub}; border:1px solid ${p.border}; border-inline-start:3px solid ${p.accent}; border-radius:8px; padding:6px 9px; margin-bottom:8px; font-size:11px; display:flex; align-items:center; gap:5px;"><span>🔀 ${c.hops[0]} <b style="color:${p.accent};">➔ ${c.hops[1]}</b></span><span style="margin-inline-start:auto; color:#10b981; font-size:10px; font-weight:600;">🧹 ${c.trackers}</span></div>` : ''}
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:4px; font-size:11.5px; gap:6px;">
              <span style="min-width:0; word-break:break-word;"><b>${t('targetDomain')}:</b> <span style="color:${p.accent}; font-weight:600;">${c.domain}</span> <span style="background:${p.bgSub}; border:1px solid ${p.border}; padding:1px 5px; border-radius:4px; font-size:10px; margin-inline-start:4px; white-space:nowrap;">${c.cloud}</span></span>
              <span style="font-size:10.5px; font-weight:600; flex-shrink:0; white-space:nowrap; color:${c.isHttps ? '#10b981' : '#ef4444'};">${c.isHttps ? '🔒 HTTPS' : '🔓 HTTP ⚠️'}</span>
            </div>
            <div style="font-size:11px; margin-bottom:3px; display:flex; align-items:center; flex-wrap:wrap; gap:6px;">
              <span><b>${t('ip')}:</b> <code style="background:${p.bgSub}; padding:1px 5px; border-radius:4px; font-family:monospace;">${c.ip}</code></span>
              <span style="color:${p.fgMuted};">(${c.city})</span>
              <span style="font-family:monospace; font-size:10.5px; font-weight:700; color:${pingColor};">⚡ ${c.ping}ms</span>
            </div>
            <div style="font-size:11px; color:${p.fgMuted}; margin-bottom:6px;"><b>${t('isp')}:</b> ${c.isp}</div>
            <div style="background:${p.bgSub}; border:1px solid ${p.border}; border-radius:8px; padding:7px 9px; margin-bottom:8px; font-size:11px; display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
              <b>📡 ${t('shodanPortsLabel')}:</b>
              ${c.ports.map(pt => `<span style="font-family:monospace; font-size:10.5px; padding:1px 6px; border-radius:5px; background:${p.bgInput}; border:1px solid ${[21,22,3306].includes(pt) ? '#f59e0b' : p.border}; color:${[21,22,3306].includes(pt) ? (isLight ? '#b45309' : '#fbbf24') : p.fg}; font-weight:${[21,22,3306].includes(pt) ? '700' : '500'};">${pt}</span>`).join('')}
              <span style="margin-inline-start:auto; padding:1.5px 7px; border-radius:5px; font-size:10.5px; font-weight:700; background:${c.vulns.length ? 'rgba(239,68,68,0.18)' : 'rgba(16,185,129,0.14)'}; color:${c.vulns.length ? (isLight ? '#b91c1c' : '#fca5a5') : (isLight ? '#047857' : '#34d399')}; border:1px solid ${c.vulns.length ? '#ef4444' : 'rgba(16,185,129,0.4)'};">${c.vulns.length ? `🚨 ${c.vulns.length} CVE${c.vulns.length > 1 ? 's' : ''}` : `✅ ${t('shodanZeroCves')}`}</span>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:5px;">
              <span class="btn" style="font-size:${btnFont}; padding:${btnPad}; background:${p.accent}; border-color:${p.accent}; color:#fff;">🔍 ${t('whoisDomainBtn')}</span>
              <span class="btn" style="font-size:${btnFont}; padding:${btnPad}; background:${p.accent}; border-color:${p.accent}; color:#fff;">🌐 ${t('whoisIpBtn')}</span>
              <span class="btn" style="font-size:${btnFont}; padding:${btnPad}; background:${p.accent}; border-color:${p.accent}; color:#fff;">${c.ctxBtn}</span>
            </div>
            <div style="display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:4px; margin-top:5px;">
              <span class="btn" style="font-size:${btnFont}; padding:${btnPad}; background:${p.bgSub}; border-color:${p.border}; color:${p.fg};">⚡ RDAP</span>
              <span class="btn" style="font-size:${btnFont}; padding:${btnPad}; background:${p.bgSub}; border-color:${p.border}; color:${p.fg};">🛡️ VT</span>
              <span class="btn" style="font-size:${btnFont}; padding:${btnPad}; background:${p.bgSub}; border-color:${p.border}; color:${p.fg};">📡 Shodan</span>
              <span class="btn" style="font-size:${btnFont}; padding:${btnPad}; background:${p.bgSub}; border-color:${p.border}; color:${p.fg};">🏛️ ${t('waybackBtn')}</span>
            </div>
            <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:5px; margin-top:5px;">
              <span class="btn" style="font-size:${btnFont}; padding:${btnPad}; background:${p.bgSub}; border-color:${p.border}; color:${p.fg};">📋 ${t('copyClean')}</span>
              <span class="btn" style="font-size:${btnFont}; padding:${btnPad}; background:${p.bgSub}; border-color:${p.border}; color:${p.fg};">📋 ${t('copyIp')}</span>
              <span class="btn" style="font-size:${btnFont}; padding:${btnPad}; background:${p.bgSub}; border-color:${p.border}; color:${p.fg};">📝 ${t('copyMarkdown')}</span>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:5px; margin-top:5px;">
              <span class="btn" style="font-size:${btnFont}; padding:${btnPad}; background:${p.accent}; border-color:${p.accent}; color:#fff; font-weight:600;">${t('warRoomBtn')}</span>
              <span class="btn" style="font-size:${btnFont}; padding:${btnPad}; background:#10b981; border-color:#10b981; color:#fff; font-weight:600;">${t('directBtn')}</span>
            </div>
            <div style="margin-top:8px; padding:6px 10px; border-radius:7px; background:${p.bgSub}; border:1px dashed ${p.border}; font-size:10.5px; color:${p.fgMuted}; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">🔍 ${c.ctxBar}</div>
          </div>
        </div>`;
    }).join('\n');

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none';" />
<title>LinkScope v2.3.0 Hover Cards (310px / 360px / 410px / RTL) — 2× Visual Audit</title>
<style>
  * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif; font-variant-numeric: tabular-nums; }
  body { margin: 0; padding: 20px; background: radial-gradient(circle at top, #1e293b, #020617); color: #f8fafc; }
  .row { display: flex; gap: 18px; justify-content: center; align-items: flex-start; flex-wrap: nowrap; }
  .card-caption { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #94a3b8; margin-bottom: 8px; text-align: center; }
  .card { border-radius: 14px; padding: 13px 15px; font-size: 12px; line-height: 1.48; }
  .ls-flag-lg { display: inline-block; width: 22px; height: 15px; border-radius: 2.5px; box-shadow: 0 0 0 0.5px rgba(128,128,128,0.35); flex-shrink: 0; }
  .btn { border: 1px solid transparent; border-radius: 6px; font-weight: 500; text-align: center; display: inline-flex; align-items: center; justify-content: center; gap: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
</style>
</head>
<body>
  <div class="row">${cardHtml}</div>
</body>
</html>`;
}

// Serve apps/extension over local HTTP with a clean mock chrome.* shim injected ONLY for visual audit screenshots
async function startAuditServer() {
    const packGz = fs.readFileSync(path.join(EXT_DIR, 'assets', 'i18n', 'packs.json.gz'));
    const pack = await loadI18nPackFromGzip(packGz);
    const arDict = resolveDictFromPack(pack, 'ar').dict;
    const enDict = resolveDictFromPack(pack, 'en').dict;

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
            { rawUrl: 'https://contenox.com/', finalUrl: 'https://contenox.com/', cleanUrl: 'https://contenox.com/', finalDom: 'contenox.com', rootDom: 'contenox.com', ip: '3.169.55.118', code: 'TW', country: 'Taiwan', city: 'Taipei', isp: 'Amazon.com, Inc. (AS16509)', provider: 'AWS', providerIcon: '🟨', ports: [80, 443], vulns: [], isHttps: true, isPhish: false, isRedirect: false, hops: ['contenox.com'], strippedCount: 1, risk: { score: 0, level: 'safe', signals: [] } },
            { rawUrl: 'https://iij.ad.jp/', finalUrl: 'https://www.iij.ad.jp/', cleanUrl: 'https://www.iij.ad.jp/', finalDom: 'www.iij.ad.jp', rootDom: 'iij.ad.jp', ip: '202.232.2.1', code: 'JP', country: 'Japan', city: 'Tokyo', isp: 'Internet Initiative Japan (AS2497)', provider: '', providerIcon: '', ports: [80, 443], vulns: [], isHttps: true, isPhish: false, isRedirect: false, hops: ['www.iij.ad.jp'], strippedCount: 0, risk: { score: 0, level: 'safe', signals: [] } },
            { rawUrl: 'http://legacy.fastly.net/feed', finalUrl: 'http://legacy.fastly.net/feed', cleanUrl: 'http://legacy.fastly.net/feed', finalDom: 'legacy.fastly.net', rootDom: 'fastly.net', ip: '151.101.1.69', code: 'SG', country: 'Singapore', city: 'Singapore', isp: 'Fastly, Inc. (AS54113)', provider: 'Fastly', providerIcon: '⚡', ports: [80, 443], vulns: [], isHttps: false, isPhish: false, isRedirect: false, hops: ['legacy.fastly.net'], strippedCount: 0, risk: { score: 22, level: 'medium', signals: ['Unencrypted HTTP'] } }
        ]
    };

    function buildChromeShim({ lang = 'en', uiTheme = 'obsidian', showOnboard = false, autoTab = '', openImport = false } = {}) {
        const isAr = lang === 'ar';
        const dict = isAr ? arDict : enDict;
        const i18nPayload = { lang: isAr ? 'ar' : 'en', locale: isAr ? 'ar' : 'en', rtl: isAr, dict, packLangCount: 196 };
        return `<script>
            window.chrome = {
                tabs: {
                    query: async () => [{ id: 1, url: 'https://news.ycombinator.com/' }],
                    onActivated: { addListener: () => {} }
                },
                storage: {
                    local: {
                        get: async (k) => (${showOnboard ? '{}' : '{"linkscope_ext_onboarding_dismissed_v1": true}'}),
                        set: async () => {}
                    },
                    sync: { get: async () => ({}), set: async () => {} }
                },
                runtime: {
                    lastError: null,
                    onMessage: { addListener: () => {} },
                    sendMessage: (msg, cb) => {
                        const intel = ${JSON.stringify(mockIntel)};
                        const i18n = ${JSON.stringify(i18nPayload)};
                        const cfg = {
                            uiTheme: ${JSON.stringify(uiTheme)},
                            accentColor: ${JSON.stringify(uiTheme === 'frosted' ? '#0ea5e9' : (isAr ? '#10b981' : '#3b82f6'))},
                            lang: ${JSON.stringify(lang)},
                            triggerStyle: 'dock',
                            badgeMorphTrigger: 'hover_badge',
                            badgeMorphStyle: 'aurora'
                        };
                        if (msg.type === 'LS_GET_CONFIG') cb && cb({ ok: true, config: cfg, i18n, dbStats: intel.dbStats, cacheCount: 42 });
                        else if (msg.type === 'LS_GET_TAB_INTEL') cb && cb({ ok: true, intel });
                        else cb && cb({ ok: true });
                    }
                }
            };
            window.addEventListener('load', () => {
                setTimeout(() => {
                    const tab = ${JSON.stringify(autoTab)};
                    if (tab) document.querySelector('.tab-btn[data-tab="' + tab + '"]')?.click();
                    if (${openImport ? 'true' : 'false'}) {
                        document.getElementById('btn-import-cfg')?.click();
                        const ta = document.getElementById('import-json-textarea');
                        if (ta) ta.value = '{\\n  "uiTheme": "cyber",\\n  "lang": "zh-TW",\\n  "badgeMorphStyle": "neon"\\n}';
                    }
                    // Deterministically finish CSS transitions to their exact settled end-state for crisp 2x visual audit
                    requestAnimationFrame(() => {
                        requestAnimationFrame(() => {
                            try { document.getAnimations().forEach(a => a.finish()); } catch (e) {}
                            setTimeout(() => { document.documentElement.dataset.auditSettled = '1'; }, 350);
                        });
                    });
                }, 260);
            });
        </script>`;
    }

    function buildStudioIframeHtml({ lang = 'en', uiTheme = 'obsidian', tab = 'general', showOnboard = true } = {}) {
        const isAr = lang === 'ar';
        const isLight = uiTheme === 'frosted';
        const dict = isAr ? arDict : enDict;
        const i18nPayload = { lang: isAr ? 'ar' : 'en', locale: isAr ? 'ar' : 'en', rtl: isAr, dict, packLangCount: 196 };
        return `<!DOCTYPE html>
<html lang="${isAr ? 'ar' : 'en'}">
<head>
<meta charset="utf-8" />
<style>
  body { margin:0; padding:24px; background:${isLight ? '#f1f5f9' : '#0f172a'}; color:${isLight ? '#0f172a' : '#f8fafc'}; font-family:system-ui,sans-serif; }
</style>
<script>
  window.chrome = {
    storage: {
      local: {
        get: async () => (${showOnboard ? '{}' : '{"linkscope_ext_onboarding_dismissed_v1": true}'}),
        set: async () => {}
      }
    },
    runtime: {
      lastError: null,
      onMessage: { addListener: () => {} },
      sendMessage: (msg, cb) => {
        const i18n = ${JSON.stringify(i18nPayload)};
        const cfg = {
          uiTheme: ${JSON.stringify(uiTheme)},
          accentColor: ${JSON.stringify(isLight ? '#0ea5e9' : (isAr ? '#10b981' : '#3b82f6'))},
          lang: ${JSON.stringify(lang)},
          triggerStyle: 'dock',
          badgeMorphTrigger: 'hover_badge',
          badgeMorphStyle: 'aurora'
        };
        if (msg.type === 'LS_GET_CONFIG') cb && cb({ ok: true, config: cfg, i18n, dbStats: { rangeCount: 405962 }, cacheCount: 28 });
        else cb && cb({ ok: true });
      }
    }
  };
</script>
</head>
<body>
  <script src="/src/content.bundle.js"></script>
  <script>
    setTimeout(() => {
      const sr = document.getElementById('linkscope-ext-overlay')?.shadowRoot;
      sr?.getElementById('ls-trigger')?.click();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const dr = sr?.getElementById('ls-drawer');
          dr?.querySelector('.ls-tab-btn[data-tab="${tab}"]')?.click();
          // Deterministically finish Shadow DOM CSS transitions to their exact settled end-state before capture
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              try { sr?.getAnimations?.().forEach(a => a.finish()); } catch (e) {}
              try { dr?.getAnimations?.({ subtree: true }).forEach(a => a.finish()); } catch (e) {}
              try { document.getAnimations?.().forEach(a => a.finish()); } catch (e) {}
              setTimeout(() => { document.documentElement.dataset.auditSettled = '1'; }, 350);
            });
          });
        });
      });
    }, 180);
  </script>
</body>
</html>`;
    }

    const mimeMap = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };

    return new Promise((resolve) => {
        const srv = http.createServer((req, res) => {
            const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
            const urlPath = parsedUrl.pathname;

            if (urlPath === '/audit/badges.html') {
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                return res.end(buildBadgesShowcaseHtml());
            }
            if (urlPath === '/audit/cards.html') {
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                return res.end(buildHoverCardsDensitiesRtlHtml(arDict));
            }
            if (urlPath === '/audit/studio-frame.html') {
                const lang = parsedUrl.searchParams.get('lang') || 'en';
                const uiTheme = parsedUrl.searchParams.get('theme') || 'obsidian';
                const tab = parsedUrl.searchParams.get('tab') || 'general';
                const showOnboard = parsedUrl.searchParams.get('onboard') === '1';
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                return res.end(buildStudioIframeHtml({ lang, uiTheme, tab, showOnboard }));
            }
            if (urlPath === '/audit/studio-grid.html') {
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                return res.end(`<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
                  *{box-sizing:border-box;font-family:system-ui,sans-serif;}
                  body{margin:0;padding:18px;background:#020617;color:#e2e8f0;}
                  .grid{display:grid;grid-template-columns:repeat(3,440px);gap:18px;justify-content:center;}
                  .col-cap{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#94a3b8;text-align:center;margin-bottom:8px;}
                  iframe{width:440px;height:780px;border:1px solid rgba(148,163,184,0.28);border-radius:14px;display:block;background:#0f172a;}
                </style></head><body><div class="grid">
                  <div><div class="col-cap">Obsidian Dark · Tab 1 + Onboarding + Dock Trigger</div><iframe src="/audit/studio-frame.html?theme=obsidian&tab=general&onboard=1"></iframe></div>
                  <div><div class="col-cap">Frosted Light · Tab 2 Themes + Live Morph Preview</div><iframe src="/audit/studio-frame.html?theme=frosted&tab=appearance&onboard=0"></iframe></div>
                  <div><div class="col-cap">RTL Arabic (ar) · Tab 4 196+ Lang Search & Exports</div><iframe src="/audit/studio-frame.html?theme=obsidian&lang=ar&tab=lang&onboard=0"></iframe></div>
                </div></body></html>`);
            }
            if (urlPath === '/audit/popup-grid.html') {
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                return res.end(`<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
                  *{box-sizing:border-box;font-family:system-ui,sans-serif;}
                  body{margin:0;padding:18px;background:#020617;color:#e2e8f0;}
                  .grid{display:grid;grid-template-columns:repeat(4,404px);gap:16px;justify-content:center;}
                  .col-cap{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#94a3b8;text-align:center;margin-bottom:8px;}
                  iframe{width:404px;height:660px;border:1px solid rgba(148,163,184,0.28);border-radius:14px;display:block;background:#0f172a;}
                </style></head><body><div class="grid">
                  <div><div class="col-cap">Tab 1 Display + Onboarding Tip</div><iframe src="/src/popup.html?onboard=1&tab=morph"></iframe></div>
                  <div><div class="col-cap">Tab 2 Themes (Shared Morph Preview)</div><iframe src="/src/popup.html?tab=style&theme=frosted"></iframe></div>
                  <div><div class="col-cap">Tab 4 196+ Langs & Paste JSON Modal</div><iframe src="/src/popup.html?tab=lang&import=1"></iframe></div>
                  <div><div class="col-cap">RTL Arabic (dir="rtl")</div><iframe src="/src/popup.html?lang=ar&tab=lang"></iframe></div>
                </div><script>
                  setTimeout(() => {
                    document.querySelectorAll('iframe').forEach(f => {
                      try { f.contentDocument?.getAnimations?.().forEach(a => a.finish()); } catch (e) {}
                    });
                    document.documentElement.dataset.gridSettled = '1';
                  }, 1100);
                </script></body></html>`);
            }
            if (urlPath === '/audit/sidepanel-narrow-rtl.html') {
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                return res.end(`<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
                  *{box-sizing:border-box;font-family:system-ui,sans-serif;}
                  body{margin:0;padding:16px;background:#020617;color:#e2e8f0;}
                  .grid{display:grid;grid-template-columns:360px 460px;gap:18px;justify-content:center;}
                  .col-cap{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#94a3b8;text-align:center;margin-bottom:8px;}
                  iframe{height:1120px;border:1px solid rgba(148,163,184,0.28);border-radius:12px;background:#080d1a;display:block;}
                </style></head><body><div class="grid">
                  <div><div class="col-cap">Narrow 360px Dark War-Room</div><iframe style="width:360px;" src="/src/sidepanel.html"></iframe></div>
                  <div><div class="col-cap">RTL Arabic (ar · dir="rtl") War-Room</div><iframe style="width:460px;" src="/src/sidepanel.html?lang=ar"></iframe></div>
                </div></body></html>`);
            }

            const filePath = path.join(EXT_DIR, urlPath.replace(/^\/+/, ''));
            if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
                res.writeHead(404);
                return res.end('Not found');
            }
            const ext = path.extname(filePath);
            if (ext === '.html') {
                let html = fs.readFileSync(filePath, 'utf8');
                const shim = buildChromeShim({
                    lang: parsedUrl.searchParams.get('lang') || 'en',
                    uiTheme: parsedUrl.searchParams.get('theme') || 'obsidian',
                    showOnboard: parsedUrl.searchParams.get('onboard') === '1',
                    autoTab: parsedUrl.searchParams.get('tab') || '',
                    openImport: parsedUrl.searchParams.get('import') === '1'
                });
                html = html.replace('<head>', '<head>' + shim);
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
        await captureScreenshot(`${baseUrl}/audit/badges.html`, path.join(OUT_DIR, 'audit_badges_dark_light.png'), 1260, 580);
        await captureScreenshot(`${baseUrl}/audit/cards.html`, path.join(OUT_DIR, 'audit_hover_cards_densities_rtl.png'), 1560, 520);
        // Capture REAL top-level content.bundle.js Shadow DOM 4-Tab Studio Drawer (window.top === window.self!)
        await captureScreenshot(`${baseUrl}/audit/studio-frame.html?theme=obsidian&tab=general&onboard=1`, path.join(OUT_DIR, 'audit_studio_dark.png'), 520, 860);
        await captureScreenshot(`${baseUrl}/audit/studio-frame.html?theme=frosted&tab=appearance&onboard=0`, path.join(OUT_DIR, 'audit_studio_light.png'), 520, 860);
        await captureScreenshot(`${baseUrl}/audit/studio-frame.html?theme=obsidian&lang=ar&tab=lang&onboard=0`, path.join(OUT_DIR, 'audit_studio_rtl.png'), 520, 860);
        await captureScreenshot(`${baseUrl}/audit/popup-grid.html`, path.join(OUT_DIR, 'audit_popup_tabs_rtl.png'), 1700, 720);
        await captureScreenshot(`${baseUrl}/src/sidepanel.html`, path.join(OUT_DIR, 'audit_sidepanel_warroom.png'), 500, 1180);
        await captureScreenshot(`${baseUrl}/audit/sidepanel-narrow-rtl.html`, path.join(OUT_DIR, 'audit_sidepanel_narrow_rtl.png'), 890, 1180);
        console.log(`\n✅ All 8 2× HiDPI v2.3.0 visual audit PNGs saved to ${OUT_DIR}`);
    } finally {
        server.close();
    }
}

main().catch(err => {
    console.error('❌ Visual audit render failed:', err);
    process.exit(1);
});

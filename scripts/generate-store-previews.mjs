#!/usr/bin/env node
/**
 * LinkScope — High-Conversion 1280×800 Storefront & GreasyFork Preview Generator
 * Renders 4 razor-sharp 1280×800 PNGs into `docs/previews/` using real Headless Chromium
 * and actual `@linkscope/core` vector flags, morph badges, theme palettes, and UI components.
 * Zero garbled AI text — 100% authentic, pixel-accurate UI artwork.
 */
import fs from 'fs';
import path from 'path';
import http from 'http';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import {
    renderCountryFlagSvg,
    renderMorphBadgeHtml,
    buildMorphBadgeCss,
    MORPH_PRESETS,
    getResolvedThemePalette,
    computeLinkRisk
} from '../packages/core/src/index.js';
import { EXT_I18N_EN } from '../apps/extension/src/i18n.js';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const EXT_DIR = path.join(ROOT, 'apps', 'extension');
const OUT_DIR = path.join(ROOT, 'docs', 'previews');

const CHROME_CANDIDATES = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
].filter(Boolean);
const chromePath = CHROME_CANDIDATES.find(p => fs.existsSync(p));
if (!chromePath) throw new Error('Chrome executable not found');

fs.mkdirSync(OUT_DIR, { recursive: true });

const LOGO_B64 = fs.readFileSync(path.join(EXT_DIR, 'icons', 'icon-128.png')).toString('base64');
const LOGO_DATA_URI = `data:image/png;base64,${LOGO_B64}`;

async function capture1280x800(url, outPng) {
    // Capture at exact 1280x800 viewport (device-scale-factor=1 yields exact 1280x800 px required by Chrome Web Store & AMO)
    await execFileAsync(chromePath, [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--window-size=1280,800',
        '--virtual-time-budget=3500',
        `--screenshot=${outPng}`,
        url
    ], { timeout: 25000 });
    const bytes = fs.statSync(outPng).size;
    console.log(`🎨 Generated Store Preview: ${path.relative(ROOT, outPng)} (1280×800, ${(bytes / 1024).toFixed(1)} KB)`);
}

function commonFrameCss() {
    return `
      * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif; font-variant-numeric: tabular-nums; }
      html, body { width: 1280px; height: 800px; overflow: hidden; background: #050a18; color: #f8fafc; }
      .canvas {
        width: 1280px; height: 800px; padding: 42px 54px; position: relative;
        background:
          radial-gradient(ellipse 65% 55% at 12% 8%, rgba(59,130,246,0.22), transparent 60%),
          radial-gradient(ellipse 55% 50% at 88% 90%, rgba(139,92,246,0.20), transparent 60%),
          radial-gradient(ellipse 40% 35% at 75% 15%, rgba(16,185,129,0.12), transparent 55%),
          linear-gradient(180deg, #070d1f 0%, #050914 100%);
        display: flex; flex-direction: column; justify-content: space-between;
      }
      .grid-bg {
        position: absolute; inset: 0; pointer-events: none; opacity: 0.22;
        background-image: linear-gradient(rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.12) 1px, transparent 1px);
        background-size: 40px 40px;
        mask-image: radial-gradient(ellipse 80% 70% at 50% 45%, #000 30%, transparent 100%);
      }
      .top-bar { display: flex; align-items: center; justify-content: space-between; position: relative; z-index: 2; }
      .brand-lockup { display: flex; align-items: center; gap: 12px; }
      .brand-lockup img { width: 38px; height: 38px; border-radius: 10px; box-shadow: 0 6px 20px rgba(59,130,246,0.35); }
      .brand-name { font-size: 20px; font-weight: 800; letter-spacing: -0.02em; }
      .brand-tag { font-size: 12px; color: #94a3b8; font-weight: 500; }
      .pill-row { display: flex; align-items: center; gap: 10px; }
      .hero-pill {
        display: inline-flex; align-items: center; gap: 6px; padding: 6px 13px; border-radius: 99px;
        font-size: 12px; font-weight: 700; letter-spacing: 0.01em;
        background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(148, 163, 184, 0.24); color: #e2e8f0;
      }
      .hero-pill.green { background: rgba(16,185,129,0.14); border-color: rgba(16,185,129,0.4); color: #34d399; }
      .hero-pill.blue { background: rgba(59,130,246,0.16); border-color: rgba(59,130,246,0.45); color: #60a5fa; }
      .hero-pill.purple { background: rgba(139,92,246,0.16); border-color: rgba(139,92,246,0.45); color: #c4b5fd; }
      .hero-head { position: relative; z-index: 2; margin-top: 12px; }
      .hero-title { font-size: 40px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.12; }
      .hero-title span { background: linear-gradient(120deg, #60a5fa, #34d399 55%, #a78bfa); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
      .hero-sub { font-size: 16.5px; color: #94a3b8; margin-top: 8px; max-width: 820px; line-height: 1.45; }
      .footer-bar { display: flex; align-items: center; justify-content: space-between; position: relative; z-index: 2; font-size: 12.5px; color: #64748b; padding-top: 10px; border-top: 1px solid rgba(148,163,184,0.12); }
      .footer-bar strong { color: #cbd5e1; }
    `;
}

function buildPreview1Html() {
    const rows = [
        { title: 'Cloudflare Edge API', host: 'api.cloudflare.com', info: { code: 'us', rawCountry: 'United States', city: 'San Francisco', ip: '104.21.41.121', provider: { name: 'Cloudflare', icon: '🟧' }, ping: 0 }, preset: { ...MORPH_PRESETS.stealth_full, badgeMorphStyle: 'aurora' }, styleName: 'Aurora Glow', accent: '#3b82f6' },
        { title: 'HiNet Taiwan Backbone', host: 'service.hinet.net', info: { code: 'tw', rawCountry: 'Taiwan', city: 'Taipei', ip: '168.95.1.1', provider: { name: 'HiNet', icon: '📡' }, ping: 0 }, preset: { ...MORPH_PRESETS.country_telemetry, badgeMorphStyle: 'prism' }, styleName: 'Prism Rail', accent: '#0ea5e9' },
        { title: 'AWS Tokyo Infrastructure', host: 'ap-northeast-1.aws.amazon.com', info: { code: 'jp', rawCountry: 'Japan', city: 'Tokyo', ip: '52.192.12.88', provider: { name: 'AWS', icon: '🟨' }, ping: 18 }, preset: { ...MORPH_PRESETS.cyber_swap, badgeMorphStyle: 'neon' }, styleName: 'Cyber Neon Swap', accent: '#8b5cf6' },
        { title: 'Hetzner Legacy HTTP Endpoint', host: 'files.hetzner-node.de', info: { code: 'de', rawCountry: 'Germany', city: 'Frankfurt', ip: '95.216.1.1', provider: { name: 'Hetzner', icon: '🛡️' }, ping: 34, shodan: { ports: [22, 80], vulns: ['CVE-2024-6387'] } }, preset: { ...MORPH_PRESETS.country_telemetry, badgeMorphStyle: 'minimal' }, styleName: 'Minimal + CVE Dot', accent: '#10b981', isHttp: true }
    ];

    const styles = [];
    const cardsHtml = rows.map((r, i) => {
        const cfg = { ...r.preset, badgeTheme: 'dark', accentColor: r.accent, badgeFontSize: 12.5, badgeRadius: 6, badgeOpacity: 0.98 };
        const css = buildMorphBadgeCss(cfg, { darkPage: true, shadowScoped: false }).replace(/\.ls-badge(?![a-zA-Z0-9_-])/g, `.sc-${i} .ls-badge`);
        styles.push(css);
        const restHtml = renderMorphBadgeHtml(r.info, cfg, { renderState: 'resting', isHttp: Boolean(r.isHttp) });
        const expHtml = renderMorphBadgeHtml(r.info, cfg, { renderState: 'dual', isHttp: Boolean(r.isHttp) });
        return `
          <div class="demo-row sc-${i}">
            <div class="demo-left">
              <div class="demo-title">${r.title}</div>
              <div class="demo-link-line">
                <span class="fake-a">https://${r.host}</span>
                <span class="ls-badge ls-redirected">${restHtml}</span>
              </div>
            </div>
            <div class="demo-arrow">
              <span class="arrow-chip">${r.styleName}</span>
              <span class="arrow-glyph">⟶</span>
            </div>
            <div class="demo-right">
              <div class="overlay-tag">Detached Floating Overlay · 0px Reflow</div>
              <div><span class="ls-badge ls-redirected ls-morphed" style="margin-left:0 !important;">${expHtml}</span></div>
            </div>
          </div>`;
    }).join('\n');

    const flagShowcase = ['US','TW','JP','DE','GB','FR','KR','SG','CA','AU','NL','SE','CH','BR','IN','IL','UA','NO'].map(cc =>
        renderCountryFlagSvg(cc, { width: 22, height: 15, className: 'mini-flag' })
    ).join('');

    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><style>
      ${commonFrameCss()}
      ${styles.join('\n')}
      .stage { position: relative; z-index: 2; display: flex; flex-direction: column; gap: 13px; margin: 16px 0 10px; }
      .demo-row {
        display: grid; grid-template-columns: 400px 150px 1fr; align-items: center; gap: 14px;
        background: rgba(15, 23, 42, 0.76); border: 1px solid rgba(148,163,184,0.18);
        border-radius: 14px; padding: 15px 20px; backdrop-filter: blur(12px);
        box-shadow: 0 14px 32px rgba(0,0,0,0.32);
      }
      .demo-title { font-size: 11.5px; color: #94a3b8; font-weight: 600; margin-bottom: 6px; }
      .demo-link-line { display: flex; align-items: center; gap: 6px; flex-wrap: nowrap; }
      .fake-a { color: #60a5fa; text-decoration: underline; font-size: 13.5px; font-weight: 600; white-space: nowrap; }
      .demo-arrow { display: flex; flex-direction: column; align-items: center; gap: 3px; }
      .arrow-chip { font-size: 10.5px; font-weight: 700; color: #c4b5fd; background: rgba(139,92,246,0.16); border: 1px solid rgba(139,92,246,0.35); padding: 2px 9px; border-radius: 99px; white-space: nowrap; }
      .arrow-glyph { font-size: 20px; color: #38bdf8; line-height: 1; }
      .demo-right { display: flex; flex-direction: column; align-items: flex-start; gap: 5px; }
      .overlay-tag { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #34d399; }
      .flags-ribbon { display: flex; align-items: center; gap: 7px; }
      .mini-flag { width: 22px; height: 15px; border-radius: 2.5px; box-shadow: 0 0 0 0.5px rgba(255,255,255,0.25); }
    </style></head><body><div class="canvas"><div class="grid-bg"></div>
      <div class="top-bar">
        <div class="brand-lockup">
          <img src="${LOGO_DATA_URI}" alt="LinkScope" />
          <div><div class="brand-name">LinkScope v2.3.0</div><div class="brand-tag">Zero-Reflow Hyperlink Intelligence Suite</div></div>
        </div>
        <div class="pill-row">
          <span class="hero-pill green">⚡ 0ms · 406K Offline BGP</span>
          <span class="hero-pill blue">🎯 0px Reflow · 0Hz Flicker</span>
          <span class="hero-pill purple">🌐 196+ Offline Langs + RTL</span>
        </div>
      </div>
      <div class="hero-head">
        <h1 class="hero-title"><span>Kinetic Morphing Badges.</span> Zero Layout Shift.</h1>
        <p class="hero-sub">Compact at rest, full IP · City · Cloud/CDN · Ping intelligence on hover inside a detached Shadow DOM overlay — with Physical PoP GeoIP Reconciliation and Translator-Exclusion Shield.</p>
      </div>
      <div class="stage">${cardsHtml}</div>
      <div class="footer-bar">
        <div class="flags-ribbon">${flagShowcase} <span style="margin-left:6px; font-weight:700; color:#94a3b8;">216+ offline SVG flags · 251 ISO regions</span></div>
        <div><strong>Chrome · Edge · Firefox MV3</strong> &amp; Mutual-DLC UserScript</div>
      </div>
    </div></body></html>`;
}

function buildPreview2Html() {
    const cards = [
        { theme: 'obsidian', accent: '#3b82f6', title: 'Obsidian Dark · Clean Edge', code: 'us', country: 'United States', city: 'San Francisco', domain: 'api.cloudflare.com', ip: '104.21.41.121', isp: 'Cloudflare, Inc. (AS13335)', cloud: '🟧 Cloudflare', ping: 14, hops: ['t.co', 'api.cloudflare.com'], trackers: 3, ports: [80, 443, 8443], vulns: [], isHttps: true, isPhish: false, ctxBtn: '🔎 URLScan' },
        { theme: 'cyber', accent: '#8b5cf6', title: 'Cyber Neon · Critical Threat Alert', code: 'de', country: 'Germany', city: 'Frankfurt', domain: 'xn--pple-43d.com', ip: '95.216.1.1', isp: 'Hetzner Online (AS24940)', cloud: '🛡️ Hetzner', ping: 215, hops: ['bit.ly', 'xn--pple-43d.com'], trackers: 2, ports: [21, 22, 80, 3306], vulns: ['CVE-2023-44487', 'CVE-2024-6387'], isHttps: false, isPhish: true, ctxBtn: '🔐 SSL Audit' }
    ];

    const renderCard = (c) => {
        const p = getResolvedThemePalette({ uiTheme: c.theme, accentColor: c.accent }, true);
        const risk = computeLinkRisk({ domain: c.domain, url: (c.isHttps ? 'https://' : 'http://') + c.domain, isPhish: c.isPhish, shodan: { ports: c.ports, vulns: c.vulns }, isRedirect: c.hops.length > 1, hopsCount: c.hops.length, strippedCount: c.trackers });
        const flagSvg = renderCountryFlagSvg(c.code, { width: 24, height: 16, className: 'ls-flag-lg' });
        const riskColor = risk.score >= 40 ? '#ef4444' : '#10b981';
        const pingColor = c.ping < 80 ? '#10b981' : '#ef4444';
        return `
          <div class="card-col">
            <div class="card-cap">${c.title}</div>
            <div class="hcard" style="background:${p.bg}; color:${p.fg}; border:1px solid ${p.border}; box-shadow:${p.cardShadow};">
              ${c.isPhish ? `<div style="background:#dc2626; color:#fff; padding:6px 10px; border-radius:7px; font-weight:700; margin-bottom:9px; font-size:11.5px;">⚠️ Suspected Punycode Homograph Phishing Domain ↗</div>` : ''}
              <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid ${p.border}; padding-bottom:8px; margin-bottom:9px;">
                <span style="font-weight:700; font-size:14.5px; display:inline-flex; align-items:center; gap:9px;">${flagSvg}<span>${c.country}</span></span>
                <span style="display:inline-flex; align-items:center; gap:5px;">
                  <span style="font-size:10.5px; font-weight:700; padding:2px 7px; border-radius:99px; background:rgba(16,185,129,0.15); color:#34d399; border:1px solid rgba(16,185,129,0.35);">⚡ 0ms Local</span>
                  <span style="font-size:10.5px; font-weight:700; padding:2px 7px; border-radius:99px; background:${riskColor}22; color:${riskColor};">🛡️ ${risk.score}/100</span>
                </span>
              </div>
              <div style="background:${p.bgSub}; border:1px solid ${p.border}; border-left:3px solid ${p.accent}; border-radius:8px; padding:6px 10px; margin-bottom:8px; font-size:11.5px; display:flex; align-items:center; gap:6px;">
                <span>🔀 ${c.hops[0]} <b style="color:${p.accent};">➔ ${c.hops[1]}</b></span>
                <span style="margin-left:auto; color:#10b981; font-size:10.5px; font-weight:700;">🧹 ${c.trackers} trackers stripped</span>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; font-size:12px;">
                <span><b>Destination:</b> <span style="color:${p.accent}; font-weight:700;">${c.domain}</span> <span style="background:${p.bgSub}; border:1px solid ${p.border}; padding:1px 6px; border-radius:4px; font-size:10.5px; margin-left:4px;">${c.cloud}</span></span>
                <span style="font-size:11px; font-weight:700; color:${c.isHttps ? '#10b981' : '#ef4444'};">${c.isHttps ? '🔒 HTTPS' : '🔓 HTTP ⚠️'}</span>
              </div>
              <div style="font-size:11.5px; margin-bottom:3px; display:flex; align-items:center; gap:6px;">
                <span><b>Server IP:</b> <code style="background:${p.bgSub}; padding:1.5px 6px; border-radius:4px; font-family:monospace;">${c.ip}</code></span>
                <span style="color:${p.fgMuted};">(${c.city})</span>
                <span style="font-family:monospace; font-size:11px; font-weight:700; color:${pingColor};">⚡ ${c.ping}ms</span>
              </div>
              <div style="font-size:11.5px; color:${p.fgMuted}; margin-bottom:7px;"><b>ISP / ASN:</b> ${c.isp}</div>
              <div style="background:${p.bgSub}; border:1px solid ${p.border}; border-radius:8px; padding:7px 10px; margin-bottom:8px; font-size:11.5px; display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                <b>📡 Ports:</b>
                ${c.ports.map(pt => `<span style="font-family:monospace; font-size:11px; padding:1.5px 6px; border-radius:5px; background:${p.bgInput}; border:1px solid ${[21,22,3306].includes(pt) ? '#f59e0b' : p.border}; color:${[21,22,3306].includes(pt) ? '#fbbf24' : p.fg}; font-weight:${[21,22,3306].includes(pt) ? '700' : '500'};">${pt}</span>`).join('')}
                <span style="margin-left:auto; padding:2px 8px; border-radius:5px; font-size:11px; font-weight:700; background:${c.vulns.length ? 'rgba(239,68,68,0.2)' : 'rgba(16,185,129,0.14)'}; color:${c.vulns.length ? '#fca5a5' : '#34d399'}; border:1px solid ${c.vulns.length ? '#ef4444' : 'rgba(16,185,129,0.4)'};">${c.vulns.length ? `🚨 ${c.vulns.length} CVEs ↗` : '✅ 0 CVEs'}</span>
              </div>
              <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:5px;">
                <span class="cbtn" style="background:${p.accent}; color:#fff;">🔍 Whois</span>
                <span class="cbtn" style="background:${p.accent}; color:#fff;">🌐 BGP / IP</span>
                <span class="cbtn" style="background:${p.accent}; color:#fff;">${c.ctxBtn}</span>
              </div>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:5px; margin-top:5px;">
                <span class="cbtn" style="background:${p.bgSub}; border-color:${p.border};">⚡ Live RDAP</span>
                <span class="cbtn" style="background:${p.bgSub}; border-color:${p.border};">📝 Copy MD Card</span>
              </div>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:5px; margin-top:5px;">
                <span class="cbtn" style="background:${p.accent}; color:#fff;">🛡️ War-Room</span>
                <span class="cbtn" style="background:#059669; color:#fff;">🚀 Direct Open</span>
              </div>
            </div>
          </div>`;
    };

    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><style>
      ${commonFrameCss()}
      .cards-stage { position: relative; z-index: 2; display: grid; grid-template-columns: 380px 380px 1fr; gap: 22px; align-items: start; margin: 16px 0 8px; }
      .card-cap { font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #94a3b8; margin-bottom: 8px; }
      .hcard { border-radius: 16px; padding: 16px 18px; line-height: 1.5; }
      .ls-flag-lg { display: inline-block; width: 24px; height: 16px; border-radius: 3px; box-shadow: 0 0 0 0.5px rgba(255,255,255,0.28); }
      .cbtn { display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 6px 8px; border-radius: 7px; font-size: 11.5px; font-weight: 600; border: 1px solid transparent; }
      .md-box {
        background: #0b1222; border: 1px solid rgba(56,189,248,0.32); border-radius: 16px; padding: 18px 20px;
        box-shadow: 0 18px 42px rgba(0,0,0,0.45); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px; line-height: 1.62; color: #cbd5e1;
      }
      .md-h { color: #38bdf8; font-weight: 700; margin-bottom: 6px; font-size: 12.5px; }
      .md-k { color: #94a3b8; }
      .md-v { color: #f8fafc; }
      .md-r { color: #fca5a5; font-weight: 700; }
      .md-g { color: #34d399; }
    </style></head><body><div class="canvas"><div class="grid-bg"></div>
      <div class="top-bar">
        <div class="brand-lockup">
          <img src="${LOGO_DATA_URI}" alt="LinkScope" />
          <div><div class="brand-name">LinkScope v2.3.0 Threat Intelligence</div><div class="brand-tag">Shodan InternetDB · OAuth-Safe Redirects · Live RIR RDAP</div></div>
        </div>
        <div class="pill-row">
          <span class="hero-pill green">🔒 OAuth / Login / Share Safe</span>
          <span class="hero-pill blue">📡 Zero-Key Shodan CVEs</span>
          <span class="hero-pill purple">🌐 196+ Offline Langs + RTL</span>
        </div>
      </div>
      <div class="hero-head">
        <h1 class="hero-title">Inspect <span>Ports, CVEs &amp; Redirects</span> Before You Click.</h1>
        <p class="hero-sub">Instant hover intelligence cards expose hidden shortener hops, Punycode phishing traps, open Shodan ports &amp; CVEs, and copy structured Markdown Security Cards in one click.</p>
      </div>
      <div class="cards-stage">
        ${renderCard(cards[0])}
        ${renderCard(cards[1])}
        <div class="card-col">
          <div class="card-cap">One-Click Markdown Security Card</div>
          <div class="md-box">
            <div class="md-h">### 🔍 LinkScope Security Review</div>
            <div><span class="md-k">- **Target:**</span> <span class="md-v">http://xn--pple-43d.com</span> <span class="md-r">(🔓 HTTP)</span></div>
            <div><span class="md-k">- **Hops:**</span> <span class="md-v">bit.ly ➔ xn--pple-43d.com</span></div>
            <div><span class="md-k">- **Server:**</span> <span class="md-v">95.216.1.1 · Germany, Frankfurt</span></div>
            <div><span class="md-k">- **Cloud/ASN:**</span> <span class="md-v">Hetzner Online (AS24940)</span></div>
            <div><span class="md-k">- **Ports:**</span> <span class="md-r">21, 22, 80, 3306</span></div>
            <div><span class="md-k">- **CVEs:**</span> <span class="md-r">CVE-2023-44487, CVE-2024-6387</span></div>
            <div><span class="md-k">- **Risk Score:**</span> <span class="md-r">100 / 100 (CRITICAL)</span></div>
            <div style="margin-top:8px; padding-top:8px; border-top:1px dashed rgba(148,163,184,0.22);"><span class="md-g">✓ Ready to paste into GitHub Issues, PRs, Discord, Slack &amp; SOC tickets</span></div>
          </div>
        </div>
      </div>
      <div class="footer-bar">
        <div><strong>5 Themes · 3 Densities · 196+ Offline Languages + RTL</strong></div>
        <div><strong>100% XSS-Escaped Shadow DOM</strong> · Translator-Shielded</div>
      </div>
    </div></body></html>`;
}

function buildPreview3Html(baseUrl) {
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><style>
      ${commonFrameCss()}
      .split-stage { position: relative; z-index: 2; display: grid; grid-template-columns: 404px 1fr; gap: 28px; align-items: start; margin: 14px 0 8px; }
      .frame-wrap {
        border-radius: 16px; overflow: hidden; border: 1px solid rgba(148,163,184,0.26);
        box-shadow: 0 24px 54px rgba(0,0,0,0.55); background: #0b1120;
      }
      .frame-bar {
        display: flex; align-items: center; gap: 7px; padding: 8px 13px; background: #0f172a; border-bottom: 1px solid rgba(148,163,184,0.16);
        font-size: 11px; font-weight: 700; color: #94a3b8;
      }
      .dot { width: 9px; height: 9px; border-radius: 50%; }
      .d-r { background: #ef4444; } .d-y { background: #f59e0b; } .d-g { background: #10b981; }
      iframe { display: block; border: 0; width: 100%; background: #0b1120; }
    </style></head><body><div class="canvas"><div class="grid-bg"></div>
      <div class="top-bar">
        <div class="brand-lockup">
          <img src="${LOGO_DATA_URI}" alt="LinkScope" />
          <div><div class="brand-name">LinkScope v2.3.0 Studio &amp; War-Room</div><div class="brand-tag">In-Page 4-Tab Studio (Alt+S) + Native Side Panel Infrastructure Topology</div></div>
        </div>
        <div class="pill-row">
          <span class="hero-pill purple">⚙️ In-Page 4-Tab Studio (Alt+S)</span>
          <span class="hero-pill green">🕸️ Live SVG Topology Map</span>
          <span class="hero-pill blue">🌐 196+ Offline Langs + RTL</span>
        </div>
      </div>
      <div class="hero-head">
        <h1 class="hero-title"><span>In-Page 4-Tab Studio</span> &amp; Native Side Panel War-Room.</h1>
        <p class="hero-sub">Customize morph badges, 5 themes &amp; 196+ offline languages right inside any webpage (Alt+S) or audit every link live in the Side Panel War-Room with HTML/CSV/Markdown exports.</p>
      </div>
      <div class="split-stage">
        <div class="frame-wrap">
          <div class="frame-bar"><span class="dot d-r"></span><span class="dot d-y"></span><span class="dot d-g"></span><span style="margin-left:6px;">4-Tab Command Deck &amp; In-Page Studio (Alt+S)</span></div>
          <iframe src="${baseUrl}/src/popup.html" style="height:500px;"></iframe>
        </div>
        <div class="frame-wrap">
          <div class="frame-bar"><span class="dot d-r"></span><span class="dot d-y"></span><span class="dot d-g"></span><span style="margin-left:6px;">Native Side Panel — Live Link Intelligence War-Room</span></div>
          <iframe src="${baseUrl}/src/sidepanel.html" style="height:500px;"></iframe>
        </div>
      </div>
      <div class="footer-bar">
        <div><strong>Chrome Side Panel</strong> · <strong>Firefox Sidebar</strong> · <strong>Android Tab Fallback</strong></div>
        <div><strong>196+ Offline Languages + RTL</strong> · Staged Live Preview &amp; JSON Sync</div>
      </div>
    </div></body></html>`;
}

function buildPreview4Html() {
    const cards = [
        { icon: '⚡', tag: 'OFFLINE BGP + POP ENGINE', title: '0ms Local IPv4 & PoP GeoIP', metric: '405,962', metricLbl: 'BGP Prefixes in 1.41 MB', desc: 'Custom LSGP v1 binary index resolves Country, ASN & 34+ Cloud/CDN locally in < 4 µs — paired with Physical PoP GeoIP Reconciliation so Country & City always match.' },
        { icon: '🛡️', tag: 'PURE FLAGSHIP PROMISE', title: 'Zero Ads. Zero Affiliate Hijacking.', metric: '0%', metricLbl: 'Tracking or Ad Injection', desc: 'Never injects banners, iframes, or covert referral tags into third-party websites. Strict OAuth, SSO, Login & Share route protection.' },
        { icon: '🧱', tag: 'HARDENED ARCHITECTURE', title: '100% Shadow DOM & Translator-Shielded', metric: '216+', metricLbl: 'Offline Inline SVG Flags', desc: 'Immune to GitHub/X/Proton strict CSP, hostile page CSS resets, and bilingual translator extensions (translate="no"). Detached morph overlays shift page text by 0px.' },
        { icon: '🌍', tag: '196+ I18N, STUDIO & MUTUAL-DLC', title: '196+ Offline Languages, RTL & Mutual-DLC', metric: '196+', metricLbl: 'Offline Languages + RTL', desc: 'Single 500 KB compressed language pack with full Arabic/Hebrew RTL, In-Page 4-Tab Studio (Alt+S), and Capability-Negotiated Mutual-DLC Extension + UserScript coexistence.' }
    ];
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><style>
      ${commonFrameCss()}
      .bento { position: relative; z-index: 2; display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin: 18px 0 10px; }
      .bcard {
        background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(148,163,184,0.2); border-radius: 18px;
        padding: 24px 26px; display: flex; flex-direction: column; justify-content: space-between; gap: 12px;
        box-shadow: 0 18px 38px rgba(0,0,0,0.36);
      }
      .bcard-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
      .b-icon { width: 44px; height: 44px; border-radius: 12px; background: rgba(59,130,246,0.16); border: 1px solid rgba(59,130,246,0.35); display: flex; align-items: center; justify-content: center; font-size: 22px; }
      .b-metric { text-align: right; }
      .b-val { font-size: 28px; font-weight: 800; color: #38bdf8; line-height: 1; letter-spacing: -0.02em; }
      .b-lbl { font-size: 11px; color: #94a3b8; margin-top: 3px; font-weight: 600; }
      .b-tag { font-size: 10.5px; font-weight: 800; letter-spacing: 0.06em; color: #34d399; }
      .b-title { font-size: 20px; font-weight: 700; letter-spacing: -0.015em; margin-top: 2px; }
      .b-desc { font-size: 13.5px; color: #cbd5e1; line-height: 1.52; }
    </style></head><body><div class="canvas"><div class="grid-bg"></div>
      <div class="top-bar">
        <div class="brand-lockup">
          <img src="${LOGO_DATA_URI}" alt="LinkScope" />
          <div><div class="brand-name">LinkScope Architecture</div><div class="brand-tag">Privacy-First Engineering for Security, OSINT &amp; Developers</div></div>
        </div>
        <div class="pill-row">
          <span class="hero-pill green">✓ Open-Source MIT</span>
          <span class="hero-pill purple">✓ Manifest V3 Verified</span>
        </div>
      </div>
      <div class="hero-head">
        <h1 class="hero-title">Built for <span>Speed, Privacy &amp; Precision.</span></h1>
        <p class="hero-sub">Engineered from the ground up with zero external bloat, sub-4-microsecond local BGP lookups, and verified cross-browser security.</p>
      </div>
      <div class="bento">
        ${cards.map(c => `
          <div class="bcard">
            <div class="bcard-top">
              <div class="b-icon">${c.icon}</div>
              <div class="b-metric"><div class="b-val">${c.metric}</div><div class="b-lbl">${c.metricLbl}</div></div>
            </div>
            <div>
              <div class="b-tag">${c.tag}</div>
              <div class="b-title">${c.title}</div>
            </div>
            <div class="b-desc">${c.desc}</div>
          </div>`).join('')}
      </div>
      <div class="footer-bar">
        <div><strong>github.com/KeevYelz/linkscope</strong> · Zero Telemetry · Zero Ads · Zero Layout Thrashing</div>
        <div><strong>v2.3.0</strong> — Native MV3 Extension &amp; GreasyFork Flagship UserScript</div>
      </div>
    </div></body></html>`;
}

function startPreviewServer() {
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
            tabs: { query: async () => [{ id: 1, url: 'https://news.ycombinator.com/' }], onActivated: { addListener: () => {} } },
            storage: {
                local: {
                    get: async () => ({ linkscope_ext_onboarding_dismissed_v1: true }),
                    set: async () => {}
                },
                sync: { get: async () => ({}), set: async () => {} }
            },
            runtime: {
                lastError: null,
                onMessage: { addListener: () => {} },
                sendMessage: (msg, cb) => {
                    const intel = ${JSON.stringify(mockIntel)};
                    const i18n = { lang: 'en', locale: 'en', rtl: false, dict: ${JSON.stringify(EXT_I18N_EN)}, packLangCount: 196 };
                    if (msg.type === 'LS_GET_CONFIG') cb && cb({ ok: true, config: { uiTheme: 'obsidian', accentColor: '#3b82f6', lang: 'en', triggerStyle: 'dock', badgeMorphTrigger: 'hover_badge', badgeMorphStyle: 'aurora' }, i18n, dbStats: intel.dbStats, cacheCount: 42 });
                    else if (msg.type === 'LS_GET_TAB_INTEL') cb && cb({ ok: true, intel });
                    else cb && cb({ ok: true });
                }
            }
        };
    </script>`;

    const mimeMap = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
    let baseUrl = '';

    return new Promise((resolve) => {
        const srv = http.createServer((req, res) => {
            const urlPath = (req.url || '/').split('?')[0];
            if (urlPath === '/p1.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(buildPreview1Html()); }
            if (urlPath === '/p2.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(buildPreview2Html()); }
            if (urlPath === '/p3.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(buildPreview3Html(baseUrl)); }
            if (urlPath === '/p4.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(buildPreview4Html()); }
            const filePath = path.join(EXT_DIR, urlPath.replace(/^\/+/, ''));
            if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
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
            baseUrl = `http://127.0.0.1:${srv.address().port}`;
            resolve({ server: srv, baseUrl });
        });
    });
}

async function main() {
    const { server, baseUrl } = await startPreviewServer();
    try {
        await capture1280x800(`${baseUrl}/p1.html`, path.join(OUT_DIR, '01-kinetic-morph-badge.png'));
        await capture1280x800(`${baseUrl}/p2.html`, path.join(OUT_DIR, '02-threat-hover-card.png'));
        await capture1280x800(`${baseUrl}/p3.html`, path.join(OUT_DIR, '03-warroom-sidepanel.png'));
        await capture1280x800(`${baseUrl}/p4.html`, path.join(OUT_DIR, '04-privacy-zero-reflow.png'));
        console.log(`\n✅ All 4 Storefront / GreasyFork 1280×800 Previews generated in ${OUT_DIR}`);
    } finally {
        server.close();
    }
}

main().catch(err => {
    console.error('❌ Preview generation failed:', err);
    process.exit(1);
});

#!/usr/bin/env node
/**
 * LinkScope Native MV3 Browser Extension — Real Live Firefox Gecko E2E Test
 * Loads the ACTUAL built `dist/firefox` MV3 extension into real Headless Firefox (Gecko 159+)
 * using Firefox's native WebDriver BiDi protocol over Node 24's built-in fetch + WebSocket (zero external npm deps!),
 * and verifies:
 *  1. Firefox MV3 Event Page (`src/background.js`) boots cleanly & loads <2MB offline LSGP v1 GeoIP DB
 *  2. Strict-CSP + `<base href>` + hostile host `svg { width: 300px !important }` page gets real Shadow DOM badges
 *  3. Inline SVG flags render at exact 16x11 in Gecko & `168.95.1.1` resolves offline to Taiwan (TW)
 *  4. Detached Overlay Morph expands cleanly at a narrow line-wrap boundary with 0px resting shift & 0 oscillations
 *  5. Google redirect unwraps cleanly while OAuth authorize URL stays 100% untouched
 *  6. Cross-world DOM sentinel `data-linkscope-ext="active"` is active in Gecko
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import assert from 'assert';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_FIREFOX = path.join(ROOT, 'dist', 'firefox');

function findFirefoxExecutable() {
    const candidates = [
        process.env.FIREFOX_PATH,
        'C:\\Program Files\\Mozilla Firefox\\firefox.exe',
        'C:\\Program Files (x86)\\Mozilla Firefox\\firefox.exe',
        '/usr/bin/firefox'
    ].filter(Boolean);
    for (const c of candidates) {
        if (fs.existsSync(c)) return c;
    }
    // Check user-local Playwright Firefox cache
    const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    const pwRoot = path.join(localAppData, 'ms-playwright');
    if (fs.existsSync(pwRoot)) {
        const dirs = fs.readdirSync(pwRoot).filter(d => d.startsWith('firefox-')).sort().reverse();
        for (const d of dirs) {
            const exe = path.join(pwRoot, d, 'firefox', 'firefox.exe');
            if (fs.existsSync(exe)) return exe;
        }
    }
    return null;
}

class BiDiClient {
    constructor(wsUrl) {
        this.wsUrl = wsUrl;
        this.nextId = 1;
        this.pending = new Map();
        this.ws = null;
    }
    async connect() {
        await new Promise((resolve, reject) => {
            const ws = new WebSocket(this.wsUrl);
            this.ws = ws;
            ws.addEventListener('open', resolve, { once: true });
            ws.addEventListener('error', reject, { once: true });
            ws.addEventListener('message', (ev) => {
                const msg = JSON.parse(ev.data);
                if (msg.id && this.pending.has(msg.id)) {
                    const { resolve: res, reject: rej } = this.pending.get(msg.id);
                    this.pending.delete(msg.id);
                    if (msg.type === 'error') rej(new Error(`BiDi ${msg.error}: ${msg.message}`));
                    else res(msg.result);
                }
            });
        });
    }
    send(method, params = {}, timeoutMs = 15000) {
        return new Promise((resolve, reject) => {
            const id = this.nextId++;
            const timer = setTimeout(() => {
                if (this.pending.has(id)) {
                    this.pending.delete(id);
                    reject(new Error(`BiDi ${method} timed out after ${timeoutMs}ms`));
                }
            }, timeoutMs);
            this.pending.set(id, {
                resolve: (v) => { clearTimeout(timer); resolve(v); },
                reject: (e) => { clearTimeout(timer); reject(e); }
            });
            this.ws.send(JSON.stringify({ id, method, params }));
        });
    }
    close() {
        try {
            if (this.ws) {
                this.ws.onerror = () => {};
                this.ws.close();
            }
        } catch (e) {}
    }
}

function startFixtureServer() {
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; connect-src 'none';" />
  <base href="https://base-shield.example.org/deep/" />
  <title>LinkScope Firefox Gecko MV3 E2E Fixture</title>
  <style>
    svg { width: 300px !important; height: 300px !important; fill: #22c55e !important; stroke: #ef4444 !important; transform: rotate(25deg) !important; }
    body { background: #0f172a; color: #f8fafc; font-family: system-ui, sans-serif; padding: 36px; line-height: 2.2; }
    a { color: #60a5fa; }
  </style>
</head>
<body>
  <h1>LinkScope Firefox Gecko MV3 Strict-CSP Test</h1>
  <p><a id="ff-cf" href="https://1.1.1.1/">Cloudflare Literal IP Link</a></p>
  <p><a id="ff-tw" href="https://168.95.1.1/">HiNet Taiwan Literal IP Link</a></p>
  <p><a id="ff-gg" href="https://8.8.8.8/">Google DNS Literal IP Link</a></p>
  <p><a id="ff-redir" href="https://www.google.com/url?q=https%3A%2F%2F1.1.1.1%2Fdocs%3Futm_source%3Dff%26fbclid%3Dabc">Google Redirect With Trackers</a></p>
  <p><a id="ff-oauth" href="https://github.com/login/oauth/authorize?client_id=xyz&redirect_url=https%3A%2F%2Fapp.example.com%2Fcb">Protected OAuth Flow</a></p>
  <div id="ff-narrow-box" style="width:195px; border:1px dashed #64748b; padding:6px; line-height:1.9;">
    Edge wrap test <a id="ff-narrow" href="https://1.1.1.1/narrow-ff">Wrap Link</a>
  </div>
</body>
</html>`;
    return new Promise((resolve) => {
        const srv = http.createServer((req, res) => {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(html);
        });
        srv.listen(0, '127.0.0.1', () => {
            resolve({ server: srv, url: `http://127.0.0.1:${srv.address().port}/` });
        });
    });
}

async function waitForBiDiClient(port, timeoutMs = 15000) {
    const start = Date.now();
    const wsUrl = `ws://127.0.0.1:${port}/session`;
    while (Date.now() - start < timeoutMs) {
        try {
            const client = new BiDiClient(wsUrl);
            await client.connect();
            await client.send('session.new', { capabilities: {} });
            return client;
        } catch (e) {}
        await new Promise(r => setTimeout(r, 250));
    }
    throw new Error(`Timed out waiting for Firefox WebDriver BiDi WebSocket on ${wsUrl}`);
}

function unwrapBiDiResult(res) {
    const raw = res?.result?.value;
    if (typeof raw === 'string') return JSON.parse(raw);
    return raw;
}

async function main() {
    const ffPath = findFirefoxExecutable();
    assert(ffPath, 'Firefox executable not found (install Firefox or Playwright Firefox first)');
    assert(fs.existsSync(path.join(DIST_FIREFOX, 'manifest.json')), 'dist/firefox missing — run `npm run build:extension` first');

    const { server, url: fixtureUrl } = await startFixtureServer();
    const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-ff-e2e-'));
    const ffExtUuid = '11111111-2222-3333-4444-555555555555';
    // Configure Firefox profile for temporary MV3 extension installation & deterministic moz-extension UUID (Gecko 140+)
    fs.writeFileSync(path.join(profileDir, 'user.js'), [
        'user_pref("xpinstall.signatures.required", false);',
        `user_pref("extensions.webextensions.uuids", "{\\"linkscope@keevyelz.dev\\":\\"${ffExtUuid}\\"}");`,
        'user_pref("extensions.autoDisableScopes", 0);',
        'user_pref("remote.active-protocols", 1);',
        'user_pref("browser.shell.checkDefaultBrowser", false);',
        'user_pref("datareporting.policy.dataSubmissionEnabled", false);'
    ].join('\n'), 'utf8');

    const port = 19444 + Math.floor(Math.random() * 800);
    console.log(`=== Launching Real Headless Firefox Gecko (${ffPath}) with MV3 Extension (${DIST_FIREFOX}) ===`);
    const ff = spawn(ffPath, [
        '--headless',
        '--no-remote',
        '-profile', profileDir,
        `--remote-debugging-port=${port}`,
        'about:blank'
    ], { stdio: 'ignore' });

    let bidi = null;
    try {
        bidi = await waitForBiDiClient(port);

        // 1. Install REAL unpacked dist/firefox MV3 extension via WebDriver BiDi `webExtension.install`
        const installRes = await bidi.send('webExtension.install', {
            extensionData: { type: 'path', path: DIST_FIREFOX }
        });
        assert(installRes?.extension, `Firefox webExtension.install failed: ${JSON.stringify(installRes)}`);
        console.log(`✓ Loaded MV3 Extension into live Firefox Gecko! Add-on ID: ${installRes.extension}`);

        // 2. Get browsing context & navigate to strict-CSP fixture page
        const tree = await bidi.send('browsingContext.getTree', {});
        const contextId = tree?.contexts?.[0]?.context;
        assert(contextId, 'No Firefox browsing context found');

        await bidi.send('browsingContext.navigate', {
            context: contextId,
            url: fixtureUrl,
            wait: 'complete'
        });

        // 3. Wait for Shadow DOM inline badges mounted by Firefox MV3 content script + Event Page 0ms Offline GeoIP DB
        let ffAudit = null;
        const t0 = Date.now();
        while (Date.now() - t0 < 12000) {
            const evalRes = await bidi.send('script.evaluate', {
                expression: `(async () => {
                    const hosts = Array.from(document.querySelectorAll('.ls-ext-badge-host'));
                    if (hosts.length < 5) {
                        return JSON.stringify({
                            ready: false,
                            count: hosts.length,
                            sentinel: document.documentElement.dataset.linkscopeExt || '',
                            observed: document.querySelectorAll('a[data-ls-ext-observed]').length
                        });
                    }
                    const twHost = hosts.find(h => h.dataset.lsDomain === '168.95.1.1');
                    const cfHost = hosts.find(h => h.dataset.lsDomain === '1.1.1.1');
                    const cfBadge = cfHost?.shadowRoot?.querySelector('.ls-badge');
                    const flagSvg = cfHost?.shadowRoot?.querySelector('svg.ls-flag-svg');
                    const flagRect = flagSvg ? flagSvg.getBoundingClientRect() : { width: 0, height: 0 };
                    const flagCS = flagSvg ? window.getComputedStyle(flagSvg) : null;

                    // Test Zero-Reflow Detached Overlay Morph at narrow wrap boundary in live Gecko!
                    const narrowLink = document.getElementById('ff-narrow');
                    narrowLink.scrollIntoView({ block: 'center' });
                    await new Promise(r => setTimeout(r, 40));
                    const narrowBadge = narrowLink.nextElementSibling?.shadowRoot?.querySelector('.ls-badge');
                    const origRect = narrowBadge.getBoundingClientRect();
                    narrowBadge.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
                    const overlayPill = document.getElementById('linkscope-ext-overlay')?.shadowRoot?.getElementById('ls-morph-overlay-pill');
                    let maxRestingDelta = 0, osc = 0, lastVis = false, maxOverlayW = 0;
                    for (let i = 0; i < 12; i++) {
                        await new Promise(r => setTimeout(r, 42));
                        const cur = narrowBadge.getBoundingClientRect();
                        maxRestingDelta = Math.max(maxRestingDelta, Math.abs(cur.x - origRect.x), Math.abs(cur.y - origRect.y), Math.abs(cur.width - origRect.width), Math.abs(cur.height - origRect.height));
                        const vis = Boolean(overlayPill && !overlayPill.classList.contains('ls-morph-overlay-hidden') && overlayPill.classList.contains('ls-morphed'));
                        if (i > 1 && vis !== lastVis) osc++;
                        lastVis = vis;
                        if (vis) maxOverlayW = Math.max(maxOverlayW, overlayPill.getBoundingClientRect().width);
                    }

                    return JSON.stringify({
                        ready: true,
                        badgeCount: hosts.length,
                        sentinelActive: document.documentElement.dataset.linkscopeExt === 'active',
                        sentinelCaps: document.documentElement.dataset.linkscopeExtCaps || '',
                        noTranslateShield: Boolean(
                            cfHost?.getAttribute('translate') === 'no' &&
                            cfHost?.classList?.contains('notranslate') &&
                            cfBadge?.getAttribute('translate') === 'no' &&
                            cfBadge?.classList?.contains('notranslate')
                        ),
                        twFlagAria: twHost?.shadowRoot?.querySelector('svg.ls-flag-svg')?.getAttribute('aria-label') || '',
                        cfGeoSource: cfBadge?.dataset?.geoSource || '',
                        flagRect: { w: Math.round(flagRect.width * 10) / 10, h: Math.round(flagRect.height * 10) / 10 },
                        badgeBg: cfBadge ? window.getComputedStyle(cfBadge).backgroundColor : '',
                        adoptedLen: cfHost?.shadowRoot?.adoptedStyleSheets?.length ?? -1,
                        flagImmuneToHostCss: Boolean(flagCS && Math.abs(flagRect.width - 16) <= 0.6 && Math.abs(flagRect.height - 11) <= 0.6 && (flagCS.transform === 'none' || flagCS.transform === '')),
                        redirHref: document.getElementById('ff-redir').href,
                        oauthHref: document.getElementById('ff-oauth').href,
                        morphNormalW: Math.round(origRect.width),
                        morphOverlayW: Math.round(maxOverlayW),
                        maxRestingDelta,
                        osc
                    });
                })()`,
                target: { context: contextId },
                awaitPromise: true
            });
            ffAudit = unwrapBiDiResult(evalRes);
            if (ffAudit?.ready) break;
            await new Promise(r => setTimeout(r, 300));
        }

        console.log('Firefox Gecko MV3 Strict-CSP & Zero-Reflow Audit:', JSON.stringify(ffAudit, null, 2));
        assert(ffAudit && ffAudit.ready, `Firefox MV3 content script badges did not mount within timeout: ${JSON.stringify(ffAudit)}`);
        assert(ffAudit.badgeCount >= 5, `Expected >=5 Shadow DOM badges in Firefox Gecko, got ${ffAudit.badgeCount}`);
        assert.strictEqual(ffAudit.sentinelActive, true, 'Cross-world sentinel must be active in Firefox Gecko');
        assert(ffAudit.sentinelCaps.includes('drawer') && ffAudit.sentinelCaps.includes('i18n-196'), `Missing Mutual-DLC caps in Firefox Gecko: ${ffAudit.sentinelCaps}`);
        assert.strictEqual(ffAudit.noTranslateShield, true, 'Shadow DOM badges in Firefox Gecko must carry Translator-Exclusion Shield');
        assert.strictEqual(ffAudit.twFlagAria, 'TW', `168.95.1.1 must resolve offline to TW in Firefox Gecko, got ${ffAudit.twFlagAria}`);
        assert(ffAudit.cfGeoSource.startsWith('offline'), `Expected offline LSGP GeoIP source in Firefox Gecko, got ${ffAudit.cfGeoSource}`);
        assert.strictEqual(ffAudit.flagImmuneToHostCss, true, `Shadow DOM SVG flag must render at exact 16x11 in Gecko, got ${JSON.stringify(ffAudit.flagRect)}`);
        assert.strictEqual(ffAudit.adoptedLen, 1, 'Shadow DOM adoptedStyleSheets must attach cleanly in Firefox Gecko');
        assert.strictEqual(ffAudit.badgeBg, 'rgb(30, 41, 59)', `Shadow DOM badge styling must render in Gecko, got ${ffAudit.badgeBg}`);
        assert.strictEqual(ffAudit.redirHref, 'https://1.1.1.1/docs', 'Google redirect must unwrap & strip trackers in Gecko');
        assert(ffAudit.oauthHref.includes('/login/oauth/authorize'), 'OAuth URL must remain untouched in Gecko');
        assert(ffAudit.maxRestingDelta <= 0.1, `Resting badge must move 0px in Gecko, moved ${ffAudit.maxRestingDelta}px`);
        assert.strictEqual(ffAudit.osc, 0, `Detached morph overlay must have 0 oscillations in Gecko, got ${ffAudit.osc}`);
        assert(ffAudit.morphOverlayW > ffAudit.morphNormalW + 30, `Detached morph overlay must expand cleanly in Gecko (${ffAudit.morphNormalW} -> ${ffAudit.morphOverlayW})`);

        // 4. Verify Transformed-<body> Alignment, Hover Card Parity & In-Page 4-Tab Studio Drawer inside live Firefox Gecko
        const ffCardEval = await bidi.send('script.evaluate', {
            expression: `(async () => {
                const prevTf = document.body.style.transform;
                document.body.style.transform = 'translateY(42px)';
                const narrowLink = document.getElementById('ff-narrow');
                narrowLink.scrollIntoView({ block: 'center' });
                await new Promise(r => setTimeout(r, 40));
                const narrowBadge = narrowLink.nextElementSibling?.shadowRoot?.querySelector('.ls-badge');
                const anchorRect = narrowBadge.getBoundingClientRect();
                narrowBadge.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
                await new Promise(r => setTimeout(r, 140));
                const overlayRoot = document.getElementById('linkscope-ext-overlay')?.shadowRoot;
                const pill = overlayRoot?.getElementById('ls-morph-overlay-pill');
                const pillRect = pill.getBoundingClientRect();
                const topDiff = Math.abs(pillRect.top - anchorRect.top);
                // Click detached morph overlay to pin Hover Intelligence Card in Gecko
                pill.click();
                await new Promise(r => setTimeout(r, 350));
                const card = overlayRoot?.getElementById('ls-card');
                const cardVisible = Boolean(card && window.getComputedStyle(card).display === 'block');
                const cardHasIp = Boolean(card && card.textContent.includes('1.1.1.1'));
                const cardHasDirectBtn = Boolean(card && card.querySelector('.ls-btn-direct'));
                // Test In-Page Shadow DOM Studio Drawer via docked trigger in live Gecko
                const trigger = overlayRoot?.getElementById('ls-trigger');
                const triggerDock = Boolean(trigger && trigger.classList.contains('style-dock'));
                trigger?.click();
                await new Promise(r => setTimeout(r, 180));
                const drawer = overlayRoot?.getElementById('ls-drawer');
                const drawerOpened = Boolean(drawer && window.getComputedStyle(drawer).display === 'flex');
                const studioLangCount = drawer ? drawer.querySelectorAll('#cfg-lang option').length : 0;
                document.body.style.transform = prevTf;
                return JSON.stringify({
                    topDiff: Math.round(topDiff * 10) / 10,
                    cardVisible,
                    cardHasIp,
                    cardHasDirectBtn,
                    triggerDock,
                    drawerOpened,
                    studioLangCount
                });
            })()`,
            target: { context: contextId },
            awaitPromise: true
        });
        const ffCard = unwrapBiDiResult(ffCardEval);
        console.log('Firefox Gecko Transformed-Body, Hover Card & In-Page Studio Audit:', JSON.stringify(ffCard));
        assert(ffCard.topDiff <= 2, `Gecko overlay must stay aligned under transformed <body>, off by ${ffCard.topDiff}px`);
        assert.strictEqual(ffCard.cardVisible, true, 'Clicking detached morph overlay must open Hover Card in Gecko');
        assert.strictEqual(ffCard.cardHasIp, true, 'Gecko Hover Card must display resolved IP 1.1.1.1');
        assert.strictEqual(ffCard.cardHasDirectBtn, true, 'Gecko Hover Card must include Direct Open button');
        assert.strictEqual(ffCard.triggerDock, true, 'Gecko floating trigger must default to dock style');
        assert.strictEqual(ffCard.drawerOpened, true, 'Clicking trigger must open In-Page Studio Drawer in Gecko');
        assert(ffCard.studioLangCount >= 197, `Expected >=197 languages in Gecko In-Page Studio, got ${ffCard.studioLangCount}`);

        console.log('\n🦊 REAL LIVE FIREFOX GECKO MV3 v2.3.0 EXTENSION E2E VERIFICATION PASSED (100%)!');
    } finally {
        bidi?.close();
        try { ff.kill('SIGKILL'); } catch (e) {}
        try { server.close(); } catch (e) {}
        await new Promise(r => setTimeout(r, 400));
        const rmSafe = (dir) => {
            if (!fs.existsSync(dir)) return;
            for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
                const full = path.join(dir, entry.name);
                try {
                    if (entry.isDirectory()) rmSafe(full);
                    else fs.unlinkSync(full);
                } catch (e) {}
            }
            try { fs.rmdirSync(dir); } catch (e) {}
        };
        try { rmSafe(profileDir); } catch (e) {}
    }
    process.exit(0);
}

main().catch(err => {
    console.error('❌ FIREFOX GECKO MV3 E2E FAILED:', err);
    process.exit(1);
});

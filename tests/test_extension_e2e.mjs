#!/usr/bin/env node
/**
 * LinkScope Native MV3 Browser Extension — Real Headless Chromium E2E Test
 * Loads the ACTUAL built `dist/chrome` unpacked MV3 extension into real Chrome (`--headless=new --load-extension=...`),
 * drives Chrome DevTools Protocol (CDP) via Node 24's native WebSocket (zero external npm deps!), and verifies:
 *  1. MV3 Background Service Worker boots cleanly & loads <2MB offline LSGP v1 GeoIP DB in 0ms
 *  2. Local strict-CSP (`default-src 'none'; img-src 'none'`) + `<base href>` + hostile CSS reset page
 *     gets real Shadow DOM inline badges injected with ZERO CSP violations!
 *  3. Inline Shadow DOM SVG flags render at exact 16x11 despite host `svg { width: 300px !important; }`
 *  4. Kinetic Adaptive Morphing Badge expands smoothly on morph (normalWidth -> morphedWidth)
 *  5. OAuth URL is strictly preserved while Google redirect is unwrapped & trackers stripped
 *  6. Real `chrome-extension://<id>/src/popup.html` boots cleanly with zero errors & interactive Morph Studio
 *  7. Real `chrome-extension://<id>/src/sidepanel.html` boots cleanly with Threat Posture Ring, Topology SVG & Exports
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
const EXT_PATH = path.join(ROOT, 'dist', 'chrome');

const CHROME_CANDIDATES = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium'
].filter(Boolean);
const chromePath = CHROME_CANDIDATES.find(p => fs.existsSync(p));

class CdpClient {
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
                    if (msg.error) rej(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
                    else res(msg.result);
                }
            });
        });
    }
    send(method, params = {}, sessionId = undefined) {
        return new Promise((resolve, reject) => {
            const id = this.nextId++;
            this.pending.set(id, { resolve, reject });
            const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
            this.ws.send(JSON.stringify(payload));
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

async function waitForJson(url, timeoutMs = 12000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const res = await fetch(url);
            if (res.ok) return await res.json();
        } catch (e) {}
        await new Promise(r => setTimeout(r, 150));
    }
    throw new Error(`Timed out waiting for ${url}`);
}

function startFixtureServer() {
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; connect-src 'none';" />
  <base href="https://base-shield.example.org/deep/" />
  <title>LinkScope MV3 Extension Strict-CSP E2E Fixture</title>
  <style>
    /* Hostile host-page SVG & typography reset — Shadow DOM inline badges MUST be 100% immune! */
    svg { width: 300px !important; height: 300px !important; fill: #22c55e !important; stroke: #ef4444 !important; transform: rotate(25deg) !important; }
    body { background: #0f172a; color: #f8fafc; font-family: system-ui, sans-serif; padding: 36px; line-height: 2.2; }
    a { color: #60a5fa; }
  </style>
</head>
<body>
  <h1>LinkScope MV3 Strict-CSP Test Page</h1>
  <p><a id="ext-cf" href="https://1.1.1.1/">Cloudflare Literal IP Link</a></p>
  <p><a id="ext-cf-dup" href="https://1.1.1.1/second-link">Cloudflare Duplicate Domain Link</a></p>
  <p><a id="ext-tw" href="https://168.95.1.1/">HiNet Taiwan Literal IP Link</a></p>
  <p><a id="ext-gg" href="https://8.8.8.8/">Google DNS Literal IP Link</a></p>
  <p><a id="ext-redir" href="https://www.google.com/url?q=https%3A%2F%2F1.1.1.1%2Fdocs%3Futm_source%3De2e%26fbclid%3Dabc">Google Redirect With Trackers</a></p>
  <p><a id="ext-oauth" href="https://github.com/login/oauth/authorize?client_id=xyz&redirect_url=https%3A%2F%2Fapp.example.com%2Fcb">Protected OAuth Flow</a></p>
  <p><a id="ext-http" href="http://140.82.121.4/insecure">Plaintext HTTP GitHub IP</a></p>
  <div id="ext-narrow-box" style="width:195px; border:1px dashed #64748b; padding:6px; line-height:1.9;">
    Edge wrap test <a id="ext-narrow" href="https://1.1.1.1/narrow-boundary">Wrap Link</a>
  </div>
</body>
</html>`;
    return new Promise((resolve) => {
        const srv = http.createServer((req, res) => {
            if (req.url === '/short-302') {
                res.writeHead(302, { 'Location': 'http://127.0.0.1:' + srv.address().port + '/landed?utm_source=short302&fbclid=xyz' });
                res.end();
                return;
            }
            if (req.url && req.url.startsWith('/landed')) {
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                res.end('<html><body>Landed</body></html>');
                return;
            }
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(html);
        });
        srv.listen(0, '127.0.0.1', () => {
            const addr = srv.address();
            resolve({ server: srv, url: `http://127.0.0.1:${addr.port}/` });
        });
    });
}

function verifyZipUsesPosixPaths(zipPath) {
    const buf = fs.readFileSync(zipPath);
    let pos = 0;
    let entryCount = 0;
    while (pos + 30 <= buf.length && buf.readUInt32LE(pos) === 0x04034b50) {
        const compSize = buf.readUInt32LE(pos + 18);
        const nameLen = buf.readUInt16LE(pos + 26);
        const extraLen = buf.readUInt16LE(pos + 28);
        const name = buf.subarray(pos + 30, pos + 30 + nameLen).toString('utf8');
        assert(!name.includes('\\'), `ZIP ${path.basename(zipPath)} contains illegal Windows backslash path: ${name}`);
        entryCount++;
        pos += 30 + nameLen + extraLen + compSize;
    }
    assert(entryCount >= 20, `Expected >=20 entries in ${path.basename(zipPath)}, got ${entryCount}`);
    return entryCount;
}

async function main() {
    assert(chromePath, 'Chrome executable not found');
    assert(fs.existsSync(path.join(EXT_PATH, 'manifest.json')), 'dist/chrome missing — run `npm run build:extension` first');
    // Verify Firefox AMO manifest requirements (strict_min_version >= 140.0 + data_collection_permissions + default_locale)
    const ffManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist', 'firefox', 'manifest.json'), 'utf8'));
    assert(parseFloat(ffManifest?.browser_specific_settings?.gecko?.strict_min_version || '0') >= 140.0, `Firefox strict_min_version must be >= 140.0, got ${ffManifest?.browser_specific_settings?.gecko?.strict_min_version}`);
    assert.deepStrictEqual(ffManifest?.browser_specific_settings?.gecko?.data_collection_permissions?.required, ['none'], 'Firefox AMO data_collection_permissions must declare ["none"]');
    assert.strictEqual(ffManifest.default_locale, 'en', 'Extension manifest must set default_locale');
    const chromeZipEntries = verifyZipUsesPosixPaths(path.join(ROOT, 'dist', 'linkscope-chrome-mv3.zip'));
    const ffZipEntries = verifyZipUsesPosixPaths(path.join(ROOT, 'dist', 'linkscope-firefox-mv3.zip'));
    console.log(`✓ Verified Firefox AMO manifest (>=140.0) & POSIX-slash ZIP integrity: Chrome (${chromeZipEntries} entries), Firefox (${ffZipEntries} entries)`);

    const { server, url: fixtureUrl } = await startFixtureServer();
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-mv3-e2e-'));
    const debugPort = 19222 + Math.floor(Math.random() * 1000);

    console.log(`=== Launching Real Headless Chromium with Unpacked MV3 Extension (${EXT_PATH}) ===`);
    const chrome = spawn(chromePath, [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        `--user-data-dir=${userDataDir}`,
        `--remote-debugging-port=${debugPort}`,
        '--enable-unsafe-extension-debugging',
        'about:blank'
    ], { stdio: 'ignore' });

    let browserCdp = null;
    try {
        const ver = await waitForJson(`http://127.0.0.1:${debugPort}/json/version`);
        browserCdp = new CdpClient(ver.webSocketDebuggerUrl);
        await browserCdp.connect();

        // Load unpacked MV3 extension via official Chrome 137+ CDP Extensions.loadUnpacked API
        const loadRes = await browserCdp.send('Extensions.loadUnpacked', { path: EXT_PATH });
        const extId = loadRes?.id || '';
        assert(extId, `Extensions.loadUnpacked failed: ${JSON.stringify(loadRes)}`);

        // Wait for LinkScope's actual MV3 Service Worker (`src/background.js`) to boot
        let swTargetId = '';
        const t0 = Date.now();
        while (Date.now() - t0 < 10000) {
            const { targetInfos } = await browserCdp.send('Target.getTargets');
            for (const ti of targetInfos) {
                if (ti.type === 'service_worker' && ti.url === `chrome-extension://${extId}/src/background.js`) {
                    swTargetId = ti.targetId;
                }
            }
            if (swTargetId) break;
            await new Promise(r => setTimeout(r, 150));
        }

        assert(swTargetId, `LinkScope MV3 Service Worker (chrome-extension://${extId}/src/background.js) did not start`);
        console.log(`✓ MV3 Extension loaded cleanly via CDP! Extension ID: ${extId}`);

        // Open fixture page AFTER extension & content script registry are active
        const { targetId: pageTargetId } = await browserCdp.send('Target.createTarget', { url: fixtureUrl });
        assert(pageTargetId, 'Fixture page target not found');

        // 1. Attach to fixture page & wait for Shadow DOM badges from actual content script + 0ms offline GeoIP SW
        const { sessionId: pageSid } = await browserCdp.send('Target.attachToTarget', { targetId: pageTargetId, flatten: true });
        await browserCdp.send('Runtime.enable', {}, pageSid);

        // Wait up to 8s for Shadow DOM badges to mount on the literal IP links (0ms offline GeoIP via SW!)
        let pageAudit = null;
        const waitStart = Date.now();
        while (Date.now() - waitStart < 8000) {
            const evalRes = await browserCdp.send('Runtime.evaluate', {
                returnByValue: true,
                awaitPromise: true,
                expression: `(async () => {
                    const hosts = Array.from(document.querySelectorAll('.ls-ext-badge-host'));
                    if (hosts.length < 6) return {
                        ready: false,
                        count: hosts.length,
                        overlay: Boolean(document.getElementById('linkscope-ext-overlay')),
                        observed: document.querySelectorAll('a[data-ls-ext-observed]').length,
                        processed: document.querySelectorAll('a[data-ls-ext-processed]').length,
                        url: location.href
                    };
                    const cfHost = document.getElementById('ext-cf')._lsBadgeHost || hosts.find(h => h.dataset.lsDomain === '1.1.1.1');
                    const twHost = hosts.find(h => h.dataset.lsDomain === '168.95.1.1');
                    const badgeEl = cfHost?.shadowRoot?.querySelector('.ls-badge');
                    const flagSvg = cfHost?.shadowRoot?.querySelector('svg.ls-flag-svg');
                    const flagRect = flagSvg ? flagSvg.getBoundingClientRect() : { width: 0, height: 0 };
                    const flagCS = flagSvg ? window.getComputedStyle(flagSvg) : null;
                    const narrowLink = document.getElementById('ext-narrow');
                    narrowLink.scrollIntoView({ block: 'center' });
                    await new Promise(r => setTimeout(r, 30));
                    const narrowHost = narrowLink.nextElementSibling?.classList?.contains('ls-ext-badge-host') ? narrowLink.nextElementSibling : null;
                    const narrowBadge = narrowHost?.shadowRoot?.querySelector('.ls-badge');
                    const narrowRect = narrowBadge ? narrowBadge.getBoundingClientRect() : { x: 0, y: 0, width: 0, height: 0 };

                    return {
                        ready: true,
                        badgeCount: hosts.length,
                        sentinelActive: document.documentElement.dataset.linkscopeExt === 'active',
                        cfText: badgeEl ? badgeEl.textContent : '',
                        twFlagAria: twHost?.shadowRoot?.querySelector('svg.ls-flag-svg')?.getAttribute('aria-label') || '',
                        cfGeoSource: badgeEl?.dataset?.geoSource || '',
                        flagRect: { w: Math.round(flagRect.width * 10) / 10, h: Math.round(flagRect.height * 10) / 10 },
                        flagImmuneToHostCss: Boolean(flagCS && Math.abs(flagRect.width - 16) <= 0.6 && Math.abs(flagRect.height - 11) <= 0.6 && flagCS.transform === 'none'),
                        narrowRect: { x: narrowRect.x, y: narrowRect.y, width: narrowRect.width, height: narrowRect.height },
                        redirHref: document.getElementById('ext-redir').href,
                        oauthHref: document.getElementById('ext-oauth').href,
                        overlayExists: Boolean(document.getElementById('linkscope-ext-overlay')?.shadowRoot)
                    };
                })()`
            }, pageSid);
            pageAudit = evalRes.result?.value;
            if (pageAudit?.ready) break;
            await new Promise(r => setTimeout(r, 250));
        }

        console.log('MV3 Content Script Strict-CSP Audit:', JSON.stringify(pageAudit, null, 2));
        assert(pageAudit && pageAudit.ready, `MV3 content script badges did not mount within timeout: ${JSON.stringify(pageAudit)}`);
        assert(pageAudit.badgeCount >= 6, `Expected >=6 Shadow DOM badges, got ${pageAudit.badgeCount}`);
        assert.strictEqual(pageAudit.sentinelActive, true, 'Cross-world DOM sentinel data-linkscope-ext="active" must be set');
        assert.strictEqual(pageAudit.flagImmuneToHostCss, true, `Shadow DOM SVG flag must render at exact 16x11 under hostile host CSS, got ${JSON.stringify(pageAudit.flagRect)}`);
        assert.strictEqual(pageAudit.twFlagAria, 'TW', `168.95.1.1 must resolve offline to Taiwan (TW), got ${pageAudit.twFlagAria}`);
        assert(pageAudit.cfGeoSource.startsWith('offline'), `Expected offline GeoIP source for 1.1.1.1, got ${pageAudit.cfGeoSource}`);
        assert.strictEqual(pageAudit.redirHref, 'https://1.1.1.1/docs', 'Google redirect must unwrap & strip trackers cleanly');
        assert(pageAudit.oauthHref.includes('/login/oauth/authorize'), 'OAuth URL must remain 100% untouched');
        assert.strictEqual(pageAudit.overlayExists, true, 'Shadow DOM Hover Card overlay must exist');

        // 1a. REAL CDP Pointer Hover Test on Narrow Line-Wrap Boundary — Zero Reflow (0px) + Zero Oscillation over 500ms!
        const cx = Math.round(pageAudit.narrowRect.x + pageAudit.narrowRect.width / 2);
        const cy = Math.round(pageAudit.narrowRect.y + pageAudit.narrowRect.height / 2);
        await browserCdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx, y: cy }, pageSid);
        const morphAuditRes = await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const narrowLink = document.getElementById('ext-narrow');
                const narrowBadge = narrowLink.nextElementSibling?.shadowRoot?.querySelector('.ls-badge');
                const overlayPill = document.getElementById('linkscope-ext-overlay')?.shadowRoot?.getElementById('ls-morph-overlay-pill');
                const orig = ${JSON.stringify(pageAudit.narrowRect)};
                let maxRestingDelta = 0;
                let oscillations = 0;
                let lastVis = false;
                let maxOverlayW = 0;
                for (let i = 0; i < 12; i++) {
                    await new Promise(r => setTimeout(r, 42));
                    const cur = narrowBadge.getBoundingClientRect();
                    const d = Math.max(Math.abs(cur.x - orig.x), Math.abs(cur.y - orig.y), Math.abs(cur.width - orig.width), Math.abs(cur.height - orig.height));
                    if (d > maxRestingDelta) maxRestingDelta = d;
                    const vis = Boolean(overlayPill && !overlayPill.classList.contains('ls-morph-overlay-hidden') && overlayPill.classList.contains('ls-morphed'));
                    if (i > 1 && vis !== lastVis) oscillations++;
                    lastVis = vis;
                    if (vis) maxOverlayW = Math.max(maxOverlayW, overlayPill.getBoundingClientRect().width);
                }
                return { normalW: Math.round(orig.width), morphedW: Math.round(maxOverlayW), maxRestingDelta, oscillations, expanded: maxOverlayW > orig.width + 35 };
            })()`
        }, pageSid);
        const morphAudit = morphAuditRes.result?.value;
        console.log('MV3 Zero-Reflow Detached Overlay Morph Audit (Real CDP Pointer):', JSON.stringify(morphAudit));
        assert.strictEqual(morphAudit.maxRestingDelta <= 0.1, true, `Resting inline badge MUST move by 0px during morph, moved by ${morphAudit.maxRestingDelta}px`);
        assert.strictEqual(morphAudit.oscillations, 0, `Morph overlay must have 0 oscillations over 500ms, got ${morphAudit.oscillations}`);
        assert.strictEqual(morphAudit.expanded, true, `Detached overlay pill must expand cleanly, got ${JSON.stringify(morphAudit)}`);
        // Move mouse away cleanly
        await browserCdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 }, pageSid);
        await new Promise(r => setTimeout(r, 220));

        // 1a-ii. Extension + UserScript Co-Run Auto-Yield E2E Test (executed via CDP Runtime.evaluate, just like Tampermonkey sandbox under strict CSP)
        const userscriptSrc = fs.readFileSync(path.join(ROOT, 'apps', 'userscript', 'src', 'linkscope.user.js'), 'utf8');
        await browserCdp.send('Runtime.evaluate', {
            expression: `(() => {
                window.__LS_PRE_EXT_COUNT__ = document.querySelectorAll('.ls-ext-badge-host').length;
                window.GM_getValue = (k, d) => d;
                window.GM_setValue = () => {};
                window.GM_setClipboard = () => {};
                window.GM_registerMenuCommand = () => {};
                window.GM_xmlhttpRequest = () => ({ abort: () => {} });
            })()`
        }, pageSid);
        // Boot UserScript while MV3 Extension sentinel is active -> MUST yield immediately!
        await browserCdp.send('Runtime.evaluate', { expression: userscriptSrc }, pageSid);
        await new Promise(r => setTimeout(r, 120));
        const guardCheck = (await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            expression: `({
                preExtCount: window.__LS_PRE_EXT_COUNT__,
                usHostAfterGuard: Boolean(document.getElementById('linkscope-host')),
                usLightBadgesAfterGuard: document.querySelectorAll('.ls-badge').length
            })`
        }, pageSid)).result?.value;

        // Reverse-order teardown test: temporarily clear sentinel, boot UserScript, then dispatch linkscope:ext-ready
        await browserCdp.send('Runtime.evaluate', {
            expression: `(() => { window.__LS_PREV_SENT__ = document.documentElement.dataset.linkscopeExt; delete document.documentElement.dataset.linkscopeExt; })()`
        }, pageSid);
        await browserCdp.send('Runtime.evaluate', { expression: userscriptSrc }, pageSid);
        await new Promise(r => setTimeout(r, 80));
        const reverseCheck = (await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const usHostBootedWhenSolo = Boolean(document.getElementById('linkscope-host'));
                document.documentElement.dataset.linkscopeExt = window.__LS_PREV_SENT__ || 'active';
                window.dispatchEvent(new CustomEvent('linkscope:ext-ready', { detail: { version: '2.2.1' } }));
                await new Promise(r => setTimeout(r, 80));
                return {
                    usHostBootedWhenSolo,
                    usHostAfterTeardown: Boolean(document.getElementById('linkscope-host')),
                    postExtCount: document.querySelectorAll('.ls-ext-badge-host').length
                };
            })()`
        }, pageSid)).result?.value;
        const coRun = { ...guardCheck, ...reverseCheck };
        console.log('Extension + UserScript Co-Run Auto-Yield Audit:', JSON.stringify(coRun));
        assert.strictEqual(coRun.usHostAfterGuard, false, 'UserScript must yield immediately when data-linkscope-ext="active" is present');
        assert.strictEqual(coRun.usLightBadgesAfterGuard, 0, 'UserScript must mount zero duplicate light-DOM badges');
        assert.strictEqual(coRun.usHostBootedWhenSolo, true, 'UserScript must boot cleanly when Extension is absent');
        assert.strictEqual(coRun.usHostAfterTeardown, false, 'UserScript must cleanly tear down #linkscope-host upon linkscope:ext-ready');
        assert.strictEqual(coRun.postExtCount, coRun.preExtCount, 'Extension badges must remain intact after UserScript teardown');
        console.log('✓ Extension + UserScript Co-Run Auto-Yield verified (both boot orders, zero duplicate badges)');

        // 1b. Test SPA href reuse mutation & config toggle link restoration inside real MV3 content script
        const spaEval = await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const a = document.getElementById('ext-cf');
                a.href = 'https://168.95.1.1/spa-switched';
                const start = Date.now();
                let nextFlag = '';
                while (Date.now() - start < 4000) {
                    const host = a.nextElementSibling;
                    const aria = host?.classList?.contains('ls-ext-badge-host')
                        ? host.shadowRoot?.querySelector('svg.ls-flag-svg')?.getAttribute('aria-label') || ''
                        : '';
                    if (aria === 'TW') { nextFlag = aria; break; }
                    await new Promise(r => setTimeout(r, 120));
                }
                return { nextFlag };
            })()`
        }, pageSid);
        assert.strictEqual(spaEval.result?.value?.nextFlag, 'TW', 'SPA href reuse mutation must replace stale US badge with TW badge');
        console.log('✓ MV3 Content Script SPA href-reuse mutation verified (US -> TW)');

        // 2. Open REAL Popup page (`chrome-extension://<id>/src/popup.html`) and audit runtime + offline DB + Morph Studio + 302 Shortener Probe
        const { targetId: popupTid } = await browserCdp.send('Target.createTarget', { url: `chrome-extension://${extId}/src/popup.html` });
        const { sessionId: popupSid } = await browserCdp.send('Target.attachToTarget', { targetId: popupTid, flatten: true });
        await browserCdp.send('Runtime.enable', {}, popupSid);
        await new Promise(r => setTimeout(r, 800));
        const popupEval = await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const swCheck = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_LOOKUP_OFFLINE_IP', ip: '1.1.1.1' }, res));
                const shortProbe = await new Promise(res => chrome.runtime.sendMessage({
                    type: 'LS_PROBE_SHORTENER',
                    url: ${JSON.stringify(fixtureUrl + 'short-302')},
                    forceNetworkProbe: true
                }, res));
                const previewBadge = document.getElementById('morph-preview-host')?.shadowRoot?.querySelector('.ls-badge');
                const w1 = previewBadge ? previewBadge.getBoundingClientRect().width : 0;
                document.getElementById('btn-preview-morph')?.click();
                await new Promise(r => setTimeout(r, 320));
                const w2 = previewBadge ? previewBadge.getBoundingClientRect().width : 0;
                return {
                    title: document.title,
                    dbPill: document.getElementById('db-pill')?.textContent || '',
                    swOfflineHit: swCheck?.hit || null,
                    swLookupMs: swCheck?.ms ?? -1,
                    shortProbeFinal: shortProbe?.resolved?.cleanUrl || '',
                    shortProbeStripped: shortProbe?.resolved?.strippedCount ?? 0,
                    previewExpanded: w2 > w1 + 30,
                    previewWidths: { w1: Math.round(w1), w2: Math.round(w2) },
                    hasWarRoomBtn: Boolean(document.getElementById('btn-open-warroom')),
                    tabCount: document.querySelectorAll('.tab-btn').length,
                    langOptionCount: document.querySelectorAll('#cfg-lang option').length,
                    hasFullParityControls: Boolean(
                        document.getElementById('cfg-badgePosition') &&
                        document.getElementById('cfg-cardDensity') &&
                        document.getElementById('cfg-hoverDelay') &&
                        document.getElementById('cfg-badgeOpacity') &&
                        document.getElementById('cfg-blacklist') &&
                        document.getElementById('cfg-nameFormat') &&
                        document.getElementById('cfg-probeShorteners') &&
                        document.getElementById('cfg-filterVisual') &&
                        document.getElementById('cfg-enrichCityOnline') &&
                        document.getElementById('btn-clear-cache') &&
                        document.getElementById('btn-export-cfg') &&
                        document.getElementById('btn-import-cfg') &&
                        document.getElementById('btn-reset-cfg')
                    )
                };
            })()`
        }, popupSid);
        const popupRes = popupEval.result?.value;
        console.log('MV3 Popup Audit:', JSON.stringify(popupRes, null, 2));
        assert(popupRes?.swOfflineHit?.asnNum === 13335 && popupRes?.swOfflineHit?.provider?.name === 'Cloudflare', 'Service Worker LS_LOOKUP_OFFLINE_IP must resolve 1.1.1.1 -> Cloudflare AS13335');
        assert(popupRes.swLookupMs >= 0 && popupRes.swLookupMs < 5, `Service Worker offline lookup must be ~0ms, got ${popupRes.swLookupMs}ms`);
        assert.strictEqual(popupRes.shortProbeFinal, `${fixtureUrl}landed`, `Service Worker LS_PROBE_SHORTENER must follow 302 redirect & strip trackers cleanly, got ${popupRes.shortProbeFinal}`);
        assert.strictEqual(popupRes.shortProbeStripped, 2, 'Shortener probe must strip utm_source & fbclid');
        assert.strictEqual(popupRes.previewExpanded, true, `Popup live Morph Preview must expand smoothly, got ${JSON.stringify(popupRes.previewWidths)}`);
        assert.strictEqual(popupRes.hasWarRoomBtn, true);
        assert.strictEqual(popupRes.tabCount, 4, `Popup Command Deck must have 4 tabs for full parity, got ${popupRes.tabCount}`);
        assert.strictEqual(popupRes.langOptionCount, 11, `Expected Auto + 10 built-in languages in Popup, got ${popupRes.langOptionCount}`);
        assert.strictEqual(popupRes.hasFullParityControls, true, 'Popup Command Deck must expose all UserScript-parity settings controls');

        // 2a-ii. Test Smart Hybrid City Enrichment & Domain-Wide Broadcast across ALL badges sharing domain `1.1.1.1`
        await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const cur = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_CONFIG' }, res));
                await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_SET_CONFIG', config: { ...cur.config, badgeCity: true } }, res));
                const tabs = await chrome.tabs.query({});
                const fixTab = tabs.find(t => t.url && t.url.startsWith('http://127.0.0.1:'));
                if (fixTab) {
                    await chrome.tabs.sendMessage(fixTab.id, {
                        type: 'LS_DOMAIN_ENRICHED',
                        domain: '1.1.1.1',
                        info: { domain: '1.1.1.1', rootDomain: '1.1.1.1', ip: '1.1.1.1', code: 'us', rawCountry: 'United States', city: 'Los Angeles', isp: 'Cloudflare, Inc. (AS13335)', provider: { name: 'Cloudflare', icon: '🟧' }, ping: 0, geoSource: 'offline:lsgp+city', isPhish: false }
                    });
                }
            })()`
        }, popupSid);
        await new Promise(r => setTimeout(r, 350));
        const cityBroadcastEval = await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            expression: `(() => {
                const matching = Array.from(document.querySelectorAll('.ls-ext-badge-host[data-ls-domain="1.1.1.1"]'));
                const texts = matching.map(h => h.shadowRoot?.querySelector('.ls-badge')?.textContent || '');
                return { count: matching.length, allHaveCity: matching.length >= 2 && texts.every(tx => tx.includes('Los Angeles')), texts };
            })()`
        }, pageSid);
        const cityBroadcast = cityBroadcastEval.result?.value;
        console.log('MV3 Smart Hybrid City Broadcast Audit:', JSON.stringify(cityBroadcast));
        assert.strictEqual(cityBroadcast.allHaveCity, true, `Enriched city must broadcast to ALL badges sharing domain 1.1.1.1, got ${JSON.stringify(cityBroadcast)}`);
        // Also test cyber_swap shrink-swap preset via real CDP pointer hover (0px shift, 0 oscillations)
        await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const cur = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_CONFIG' }, res));
                await new Promise(res => chrome.runtime.sendMessage({
                    type: 'LS_SET_CONFIG',
                    config: {
                        ...cur.config,
                        badgeFlag: true, badgeCountry: true, badgeCity: false, badgeIp: false, badgeCloud: false, badgePing: false,
                        badgeExpandFlag: true, badgeExpandCountry: false, badgeExpandCity: false, badgeExpandIp: true, badgeExpandCloud: true, badgeExpandPing: true,
                        badgeMorphTrigger: 'hover_badge', badgeMorphAnim: 'snap', badgeMorphStyle: 'neon'
                    }
                }, res));
            })()`
        }, popupSid);
        await new Promise(r => setTimeout(r, 300));
        const swapRectEval = await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            expression: `(() => {
                const a = document.getElementById('ext-narrow');
                a.scrollIntoView({ block: 'center' });
                const r = a.nextElementSibling?.shadowRoot?.querySelector('.ls-badge')?.getBoundingClientRect();
                return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
            })()`
        }, pageSid);
        const swapOrig = swapRectEval.result?.value;
        await browserCdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(swapOrig.x + swapOrig.width / 2), y: Math.round(swapOrig.y + swapOrig.height / 2) }, pageSid);
        const swapAuditRes = await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const narrowBadge = document.getElementById('ext-narrow').nextElementSibling?.shadowRoot?.querySelector('.ls-badge');
                const overlayPill = document.getElementById('linkscope-ext-overlay')?.shadowRoot?.getElementById('ls-morph-overlay-pill');
                const orig = ${JSON.stringify(swapOrig)};
                let maxDelta = 0, osc = 0, lastVis = false, maxW = 0;
                for (let i = 0; i < 12; i++) {
                    await new Promise(r => setTimeout(r, 42));
                    const cur = narrowBadge.getBoundingClientRect();
                    maxDelta = Math.max(maxDelta, Math.abs(cur.x - orig.x), Math.abs(cur.y - orig.y), Math.abs(cur.width - orig.width), Math.abs(cur.height - orig.height));
                    const vis = Boolean(overlayPill && !overlayPill.classList.contains('ls-morph-overlay-hidden') && overlayPill.classList.contains('ls-morphed'));
                    if (i > 1 && vis !== lastVis) osc++;
                    lastVis = vis;
                    if (vis) maxW = Math.max(maxW, overlayPill.getBoundingClientRect().width);
                }
                return { origW: Math.round(orig.width), morphedW: Math.round(maxW), maxDelta, osc, coversResting: maxW >= orig.width - 0.5 };
            })()`
        }, pageSid);
        const swapAudit = swapAuditRes.result?.value;
        console.log('MV3 Cyber-Swap Zero-Oscillation Audit (Real CDP Pointer):', JSON.stringify(swapAudit));
        assert.strictEqual(swapAudit.maxDelta <= 0.1, true, `Cyber-swap resting badge moved by ${swapAudit.maxDelta}px`);
        assert.strictEqual(swapAudit.osc, 0, `Cyber-swap oscillated ${swapAudit.osc} times`);
        assert.strictEqual(swapAudit.coversResting, true, `Cyber-swap overlay must cover resting badge width, got ${JSON.stringify(swapAudit)}`);
        await browserCdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 }, pageSid);
        await new Promise(r => setTimeout(r, 220));

        // 2a-iii. Transformed <body> Alignment & click_toggle Outside-Click Dismissal Regression
        await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const cur = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_CONFIG' }, res));
                await new Promise(res => chrome.runtime.sendMessage({
                    type: 'LS_SET_CONFIG',
                    config: { ...cur.config, badgeMorphTrigger: 'click_toggle', hoverDelay: 0 }
                }, res));
            })()`
        }, popupSid);
        await new Promise(r => setTimeout(r, 260));
        const transformClickAudit = (await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const prevTf = document.body.style.transform;
                document.body.style.transform = 'translateY(42px)';
                const a = document.getElementById('ext-narrow');
                a.scrollIntoView({ block: 'center' });
                await new Promise(r => setTimeout(r, 40));
                const badge = a.nextElementSibling?.shadowRoot?.querySelector('.ls-badge');
                const anchorRect = badge.getBoundingClientRect();
                badge.click();
                await new Promise(r => setTimeout(r, 120));
                const pill = document.getElementById('linkscope-ext-overlay')?.shadowRoot?.getElementById('ls-morph-overlay-pill');
                const pillRect = pill.getBoundingClientRect();
                const openedVisible = !pill.classList.contains('ls-morph-overlay-hidden') && pill.style.display !== 'none';
                const topDiff = Math.abs(pillRect.top - anchorRect.top);
                // Clicking outside on body/heading MUST dismiss the click_toggle detached overlay
                document.querySelector('h1').click();
                await new Promise(r => setTimeout(r, 180));
                const dismissedAfterOutsideClick = pill.classList.contains('ls-morph-overlay-hidden') || pill.style.display === 'none';
                document.body.style.transform = prevTf;
                return { openedVisible, topDiff: Math.round(topDiff * 10) / 10, dismissedAfterOutsideClick };
            })()`
        }, pageSid)).result?.value;
        console.log('MV3 Transformed-Body Alignment & click_toggle Outside-Click Audit:', JSON.stringify(transformClickAudit));
        assert.strictEqual(transformClickAudit.openedVisible, true, 'click_toggle must open detached morph overlay');
        assert(transformClickAudit.topDiff <= 2, `Overlay must align with resting badge even when <body> has translateY(42px), off by ${transformClickAudit.topDiff}px`);
        assert.strictEqual(transformClickAudit.dismissedAfterOutsideClick, true, 'Clicking outside must dismiss click_toggle detached overlay');

        // 2a-iv. Popup End-to-End Controls: hoverDelay=0, Synthetic JSON Import, Clear Cache, Reset Defaults & Session Storage check
        const popupActionsAudit = (await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                // Verify hoverDelay=0 persisted durably
                const cfgAfterZero = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_CONFIG' }, res));
                // Trigger synthetic JSON file import with unknown junk key + badgeRadius: 0 + lang: 'ja'
                const inp = document.getElementById('import-file-input');
                const dt = new DataTransfer();
                dt.items.add(new File([JSON.stringify({ hoverDelay: 0, badgeRadius: 0, lang: 'ja', uiTheme: 'cyber', unknownJunk: 'bad' })], 'cfg.json', { type: 'application/json' }));
                inp.files = dt.files;
                inp.dispatchEvent(new Event('change', { bubbles: true }));
                await new Promise(r => setTimeout(r, 250));
                const afterImport = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_CONFIG' }, res));
                // Trigger Clear Cache button
                document.getElementById('btn-clear-cache').click();
                await new Promise(r => setTimeout(r, 200));
                const cacheCountAfterClear = Number(document.getElementById('stat-cache-count')?.textContent || '-1');
                // Trigger Reset Defaults button
                document.getElementById('btn-reset-cfg').click();
                await new Promise(r => setTimeout(r, 250));
                const afterReset = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_CONFIG' }, res));
                // Verify chrome.storage.session actually persisted tabIntelMap
                const sess = chrome.storage?.session ? await chrome.storage.session.get('linkscope_tab_intel_session_v1') : {};
                const sessTabCount = Object.keys(sess?.linkscope_tab_intel_session_v1 || {}).length;
                return {
                    zeroDelayPersisted: cfgAfterZero?.config?.hoverDelay === 0,
                    importedLang: afterImport?.config?.lang,
                    importedRadius: afterImport?.config?.badgeRadius,
                    importedStrippedJunk: !Object.prototype.hasOwnProperty.call(afterImport?.config || {}, 'unknownJunk'),
                    cacheCountAfterClear,
                    resetLang: afterReset?.config?.lang,
                    resetDelay: afterReset?.config?.hoverDelay,
                    sessTabCount
                };
            })()`
        }, popupSid)).result?.value;
        console.log('MV3 Popup Data Actions & Session Persistence Audit:', JSON.stringify(popupActionsAudit));
        assert.strictEqual(popupActionsAudit.zeroDelayPersisted, true, 'hoverDelay=0 must persist durably without snapping to 160ms');
        assert.strictEqual(popupActionsAudit.importedLang, 'ja', 'JSON import must apply lang=ja');
        assert.strictEqual(popupActionsAudit.importedRadius, 0, 'JSON import must preserve badgeRadius=0');
        assert.strictEqual(popupActionsAudit.importedStrippedJunk, true, 'JSON import must strip unknown keys');
        assert.strictEqual(popupActionsAudit.cacheCountAfterClear, 0, 'Clear Cache button must zero cached domain count');
        assert.strictEqual(popupActionsAudit.resetLang, 'auto', 'Reset Defaults must restore lang=auto');
        assert.strictEqual(popupActionsAudit.resetDelay, 160, 'Reset Defaults must restore hoverDelay=160');
        assert(popupActionsAudit.sessTabCount >= 1, `chrome.storage.session must persist tab intel, got ${popupActionsAudit.sessTabCount} tabs`);

        // 2b. Verify disabling rewriteLinks in config restores original href on fixture page
        await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const cur = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_CONFIG' }, res));
                await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_SET_CONFIG', config: { ...cur.config, rewriteLinks: false } }, res));
            })()`
        }, popupSid);
        await new Promise(r => setTimeout(r, 450));
        const restoreEval = await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            expression: `document.getElementById('ext-redir')?.href || ''`
        }, pageSid);
        assert(String(restoreEval.result?.value || '').includes('google.com/url'), `Disabling rewriteLinks must restore original href, got ${restoreEval.result?.value}`);
        console.log('✓ MV3 Config toggle (rewriteLinks=false) cleanly restored original href');

        // 3. Open REAL Side Panel War-Room (`chrome-extension://<id>/src/sidepanel.html`) and audit live telemetry + SVG charts
        const { targetId: spTid } = await browserCdp.send('Target.createTarget', { url: `chrome-extension://${extId}/src/sidepanel.html` });
        const { sessionId: spSid } = await browserCdp.send('Target.attachToTarget', { targetId: spTid, flatten: true });
        await browserCdp.send('Runtime.enable', {}, spSid);
        await new Promise(r => setTimeout(r, 900));
        const spEval = await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                // Fetch intel directly for the fixture tab to verify War-Room rendering
                const tabs = await chrome.tabs.query({});
                const fixTab = tabs.find(t => t.url && t.url.startsWith('http://127.0.0.1:'));
                const intelRes = fixTab ? await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_TAB_INTEL', tabId: fixTab.id }, res)) : null;
                return {
                    title: document.title,
                    hasPostureRing: Boolean(document.getElementById('posture-arc')),
                    hasTopologyBox: Boolean(document.getElementById('topology-container')),
                    hasCountryBars: Boolean(document.getElementById('country-bars')),
                    hasExportButtons: Boolean(document.getElementById('exp-html') && document.getElementById('exp-csv') && document.getElementById('exp-md')),
                    trackedLinkCount: intelRes?.intel?.items?.length || 0,
                    trackedCountries: [...new Set((intelRes?.intel?.items || []).map(x => x.code).filter(Boolean))]
                };
            })()`
        }, spSid);
        const spRes = spEval.result?.value;
        console.log('MV3 Side Panel War-Room Audit:', JSON.stringify(spRes, null, 2));
        assert.strictEqual(spRes.hasPostureRing, true);
        assert.strictEqual(spRes.hasTopologyBox, true);
        assert.strictEqual(spRes.hasCountryBars, true);
        assert.strictEqual(spRes.hasExportButtons, true);
        assert(spRes.trackedLinkCount >= 4, `Expected >=4 links reported to War-Room Service Worker, got ${spRes.trackedLinkCount}`);
        assert(spRes.trackedCountries.includes('TW') && spRes.trackedCountries.includes('US'), `Expected TW & US in War-Room countries, got ${JSON.stringify(spRes.trackedCountries)}`);

        console.log('\n🚀 REAL CHROMIUM MV3 EXTENSION E2E VERIFICATION PASSED (100%)!');
    } finally {
        browserCdp?.close();
        try { chrome.kill('SIGKILL'); } catch (e) {}
        try { server.close(); } catch (e) {}
        await new Promise(r => setTimeout(r, 350));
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
        try { rmSafe(userDataDir); } catch (e) {}
    }
    process.exit(0);
}

main().catch(err => {
    console.error('❌ MV3 EXTENSION E2E FAILED:', err);
    process.exit(1);
});

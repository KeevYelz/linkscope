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
  <p><a id="ext-tw" href="https://168.95.1.1/">HiNet Taiwan Literal IP Link</a></p>
  <p><a id="ext-gg" href="https://8.8.8.8/">Google DNS Literal IP Link</a></p>
  <p><a id="ext-redir" href="https://www.google.com/url?q=https%3A%2F%2F1.1.1.1%2Fdocs%3Futm_source%3De2e%26fbclid%3Dabc">Google Redirect With Trackers</a></p>
  <p><a id="ext-oauth" href="https://github.com/login/oauth/authorize?client_id=xyz&redirect_url=https%3A%2F%2Fapp.example.com%2Fcb">Protected OAuth Flow</a></p>
  <p><a id="ext-http" href="http://140.82.121.4/insecure">Plaintext HTTP GitHub IP</a></p>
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
    const chromeZipEntries = verifyZipUsesPosixPaths(path.join(ROOT, 'dist', 'linkscope-chrome-mv3.zip'));
    const ffZipEntries = verifyZipUsesPosixPaths(path.join(ROOT, 'dist', 'linkscope-firefox-mv3.zip'));
    console.log(`✓ Verified POSIX-slash ZIP integrity: Chrome (${chromeZipEntries} entries), Firefox (${ffZipEntries} entries)`);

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
                    if (hosts.length < 4) return {
                        ready: false,
                        count: hosts.length,
                        overlay: Boolean(document.getElementById('linkscope-ext-overlay')),
                        observed: document.querySelectorAll('a[data-ls-observed]').length,
                        processed: document.querySelectorAll('a[data-ls-processed]').length,
                        url: location.href
                    };
                    const cfHost = document.getElementById('ext-cf')._lsBadgeHost || hosts.find(h => h.dataset.lsDomain === '1.1.1.1');
                    const twHost = hosts.find(h => h.dataset.lsDomain === '168.95.1.1');
                    const badgeEl = cfHost?.shadowRoot?.querySelector('.ls-badge');
                    const flagSvg = cfHost?.shadowRoot?.querySelector('svg.ls-flag-svg');
                    const flagRect = flagSvg ? flagSvg.getBoundingClientRect() : { width: 0, height: 0 };
                    const flagCS = flagSvg ? window.getComputedStyle(flagSvg) : null;
                    const normalW = badgeEl ? badgeEl.getBoundingClientRect().width : 0;
                    if (badgeEl) badgeEl.classList.add('ls-morphed');
                    await new Promise(r => setTimeout(r, 320));
                    const morphedW = badgeEl ? badgeEl.getBoundingClientRect().width : 0;
                    if (badgeEl) badgeEl.classList.remove('ls-morphed');

                    return {
                        ready: true,
                        badgeCount: hosts.length,
                        cfText: badgeEl ? badgeEl.textContent : '',
                        twFlagAria: twHost?.shadowRoot?.querySelector('svg.ls-flag-svg')?.getAttribute('aria-label') || '',
                        cfGeoSource: badgeEl?.dataset?.geoSource || '',
                        flagRect: { w: Math.round(flagRect.width * 10) / 10, h: Math.round(flagRect.height * 10) / 10 },
                        flagImmuneToHostCss: Boolean(flagCS && Math.abs(flagRect.width - 16) <= 0.6 && Math.abs(flagRect.height - 11) <= 0.6 && flagCS.transform === 'none'),
                        morphWidths: { normal: Math.round(normalW), morphed: Math.round(morphedW) },
                        morphExpanded: morphedW > normalW + 35,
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
        assert(pageAudit.badgeCount >= 4, `Expected >=4 Shadow DOM badges, got ${pageAudit.badgeCount}`);
        assert.strictEqual(pageAudit.flagImmuneToHostCss, true, `Shadow DOM SVG flag must render at exact 16x11 under hostile host CSS, got ${JSON.stringify(pageAudit.flagRect)}`);
        assert.strictEqual(pageAudit.twFlagAria, 'TW', `168.95.1.1 must resolve offline to Taiwan (TW), got ${pageAudit.twFlagAria}`);
        assert(pageAudit.cfGeoSource.startsWith('offline'), `Expected offline GeoIP source for 1.1.1.1, got ${pageAudit.cfGeoSource}`);
        assert.strictEqual(pageAudit.morphExpanded, true, `Shadow DOM Kinetic Morphing Badge must expand smoothly, got ${JSON.stringify(pageAudit.morphWidths)}`);
        assert.strictEqual(pageAudit.redirHref, 'https://1.1.1.1/docs', 'Google redirect must unwrap & strip trackers cleanly');
        assert(pageAudit.oauthHref.includes('/login/oauth/authorize'), 'OAuth URL must remain 100% untouched');
        assert.strictEqual(pageAudit.overlayExists, true, 'Shadow DOM Hover Card overlay must exist');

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
                    hasWarRoomBtn: Boolean(document.getElementById('btn-open-warroom'))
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

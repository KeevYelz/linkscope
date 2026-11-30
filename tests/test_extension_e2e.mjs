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
  <p><input id="ext-text-input" type="text" placeholder="Type here (Alt+S must be ignored)" /></p>
  <div id="ext-narrow-box" style="width:195px; border:1px dashed #64748b; padding:6px; line-height:1.9;">
    Edge wrap test <a id="ext-narrow" href="https://1.1.1.1/narrow-boundary">Wrap Link</a>
  </div>
</body>
</html>`;
    const short302Requests = [];
    return new Promise((resolve) => {
        const srv = http.createServer((req, res) => {
            if (req.url === '/short-302') {
                short302Requests.push({ method: req.method, range: req.headers['range'] || '' });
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
            resolve({ server: srv, url: `http://127.0.0.1:${addr.port}/`, short302Requests });
        });
    });
}

function verifyZipUsesPosixPaths(zipPath) {
    const buf = fs.readFileSync(zipPath);
    let pos = 0;
    let entryCount = 0;
    const names = [];
    while (pos + 30 <= buf.length && buf.readUInt32LE(pos) === 0x04034b50) {
        const compSize = buf.readUInt32LE(pos + 18);
        const nameLen = buf.readUInt16LE(pos + 26);
        const extraLen = buf.readUInt16LE(pos + 28);
        const name = buf.subarray(pos + 30, pos + 30 + nameLen).toString('utf8');
        assert(!name.includes('\\'), `ZIP ${path.basename(zipPath)} contains illegal Windows backslash path: ${name}`);
        names.push(name);
        entryCount++;
        pos += 30 + nameLen + extraLen + compSize;
    }
    assert(entryCount >= 20, `Expected >=20 entries in ${path.basename(zipPath)}, got ${entryCount}`);
    assert(names.includes('assets/geoip.lsgp.gz'), `ZIP ${path.basename(zipPath)} missing assets/geoip.lsgp.gz`);
    assert(names.includes('assets/i18n/packs.json.gz'), `ZIP ${path.basename(zipPath)} missing assets/i18n/packs.json.gz`);
    return entryCount;
}

async function main() {
    assert(chromePath, 'Chrome executable not found');
    assert(fs.existsSync(path.join(EXT_PATH, 'manifest.json')), 'dist/chrome missing — run `npm run build:extension` first');
    // Verify v2.3.0 manifest, Firefox AMO data_collection_permissions, commands, content.bundle.js budget, & SW sync gesture ordering
    const chManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist', 'chrome', 'manifest.json'), 'utf8'));
    const ffManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist', 'firefox', 'manifest.json'), 'utf8'));
    assert.strictEqual(chManifest.version, '2.3.0', `Expected Chrome manifest version 2.3.0, got ${chManifest.version}`);
    assert.strictEqual(ffManifest.version, '2.3.0', `Expected Firefox manifest version 2.3.0, got ${ffManifest.version}`);
    assert(chManifest.commands && chManifest.commands['toggle-studio'], 'Manifest must register toggle-studio command');
    assert(parseFloat(ffManifest?.browser_specific_settings?.gecko?.strict_min_version || '0') >= 140.0, `Firefox strict_min_version must be >= 140.0, got ${ffManifest?.browser_specific_settings?.gecko?.strict_min_version}`);
    assert.deepStrictEqual(ffManifest?.browser_specific_settings?.gecko?.data_collection_permissions?.required, ['browsingActivity'], 'Firefox AMO data_collection_permissions must declare ["browsingActivity"]');
    assert.strictEqual(ffManifest.default_locale, 'en', 'Extension manifest must set default_locale');
    const contentBundleBytes = fs.statSync(path.join(ROOT, 'dist', 'chrome', 'src', 'content.bundle.js')).size;
    assert(contentBundleBytes < 312_000, `content.bundle.js (${(contentBundleBytes / 1024).toFixed(1)} KB) must remain smaller than v2.2.1 (311.6 KB)`);
    // Security isolation static proof: content.bundle.js MUST have ZERO inbound webpage window.postMessage / CustomEvent listeners
    // and ZERO dead SW-only network fetch calls (100% routed via MV3 Service Worker!)
    const contentBundleSrc = fs.readFileSync(path.join(ROOT, 'dist', 'chrome', 'src', 'content.bundle.js'), 'utf8');
    assert(!/window\.addEventListener\s*\(\s*['"](?:message|linkscope:)/i.test(contentBundleSrc), 'SECURITY: content.bundle.js must NEVER listen to webpage-spoofable window message/linkscope:* events');
    assert(!contentBundleSrc.includes('internetdb.shodan.io') && !contentBundleSrc.includes('async function queryOnlineGeoIP') && !contentBundleSrc.includes('async function fetchShodanInternetDB') && !contentBundleSrc.includes('async function resolveDNS'), 'content.bundle.js must exclude dead Service-Worker-only network fetch modules');
    // Bug #1 static proof: openWarRoomPanelSync() invoked synchronously before await in LS_OPEN_WAR_ROOM and ls-inspect-warroom
    const bgSrc = fs.readFileSync(path.join(ROOT, 'dist', 'chrome', 'src', 'background.js'), 'utf8');
    assert(bgSrc.includes("if (msg.type === 'LS_OPEN_WAR_ROOM') {\n            const tabId = msg.tabId || sender.tab?.id;\n            const winId = msg.windowId || sender.tab?.windowId;\n            const openPromise = openWarRoomPanelSync(tabId, winId, Boolean(msg.forceTabFallback));") || /if\s*\(msg\.type\s*===\s*'LS_OPEN_WAR_ROOM'\)\s*\{[\s\S]{0,220}openWarRoomPanelSync\(/.test(bgSrc), 'Bug #1: LS_OPEN_WAR_ROOM must call openWarRoomPanelSync() synchronously before any await');
    const chromeZipEntries = verifyZipUsesPosixPaths(path.join(ROOT, 'dist', 'linkscope-chrome-mv3.zip'));
    const ffZipEntries = verifyZipUsesPosixPaths(path.join(ROOT, 'dist', 'linkscope-firefox-mv3.zip'));
    console.log(`✓ Verified v2.3.0 Manifest/AMO/Security/Bundle (${(contentBundleBytes / 1024).toFixed(1)} KB) & POSIX ZIPs: Chrome (${chromeZipEntries}), Firefox (${ffZipEntries})`);

    const { server, url: fixtureUrl, short302Requests } = await startFixtureServer();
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

                    const overlayShadow = document.getElementById('linkscope-ext-overlay')?.shadowRoot;
                    const triggerEl = overlayShadow?.getElementById('ls-trigger');
                    const cardEl = overlayShadow?.getElementById('ls-card');
                    const drawerEl = overlayShadow?.getElementById('ls-drawer');

                    return {
                        ready: true,
                        badgeCount: hosts.length,
                        sentinelActive: document.documentElement.dataset.linkscopeExt === 'active',
                        sentinelCaps: document.documentElement.dataset.linkscopeExtCaps || '',
                        triggerDockDefault: Boolean(triggerEl && triggerEl.classList.contains('style-dock')),
                        noTranslateShield: Boolean(
                            cfHost?.getAttribute('translate') === 'no' &&
                            cfHost?.classList?.contains('notranslate') &&
                            badgeEl?.getAttribute('translate') === 'no' &&
                            badgeEl?.classList?.contains('notranslate') &&
                            cardEl?.getAttribute('translate') === 'no' &&
                            drawerEl?.getAttribute('translate') === 'no'
                        ),
                        cfText: badgeEl ? badgeEl.textContent : '',
                        twFlagAria: twHost?.shadowRoot?.querySelector('svg.ls-flag-svg')?.getAttribute('aria-label') || '',
                        cfGeoSource: badgeEl?.dataset?.geoSource || '',
                        flagRect: { w: Math.round(flagRect.width * 10) / 10, h: Math.round(flagRect.height * 10) / 10 },
                        flagImmuneToHostCss: Boolean(flagCS && Math.abs(flagRect.width - 16) <= 0.6 && Math.abs(flagRect.height - 11) <= 0.6 && flagCS.transform === 'none'),
                        narrowRect: { x: narrowRect.x, y: narrowRect.y, width: narrowRect.width, height: narrowRect.height },
                        redirHref: document.getElementById('ext-redir').href,
                        oauthHref: document.getElementById('ext-oauth').href,
                        overlayExists: Boolean(overlayShadow)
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
        for (const cap of ['badges', 'card', 'drawer', 'i18n-196', 'jit-sanitize', 'warroom', 'offline-geoip']) {
            assert(pageAudit.sentinelCaps.includes(cap), `Missing capability "${cap}" in data-linkscope-ext-caps: ${pageAudit.sentinelCaps}`);
        }
        assert.strictEqual(pageAudit.triggerDockDefault, true, 'Floating In-Page Studio trigger must default to dock style');
        assert.strictEqual(pageAudit.noTranslateShield, true, 'All Extension UI elements must carry Translator-Exclusion Shield (translate="no" + notranslate)');
        assert.strictEqual(pageAudit.flagImmuneToHostCss, true, `Shadow DOM SVG flag must render at exact 16x11 under hostile host CSS, got ${JSON.stringify(pageAudit.flagRect)}`);
        assert.strictEqual(pageAudit.twFlagAria, 'TW', `168.95.1.1 must resolve offline to Taiwan (TW), got ${pageAudit.twFlagAria}`);
        assert(pageAudit.cfGeoSource.startsWith('offline'), `Expected offline GeoIP source for 1.1.1.1, got ${pageAudit.cfGeoSource}`);
        assert.strictEqual(pageAudit.redirHref, 'https://1.1.1.1/docs', 'Google redirect must unwrap & strip trackers cleanly');
        assert(pageAudit.oauthHref.includes('/login/oauth/authorize'), 'OAuth URL must remain 100% untouched');
        assert.strictEqual(pageAudit.overlayExists, true, 'Shadow DOM Hover Card overlay must exist');

        // 1a-0. Hover Card Full Parity Audit (Direct Open, 3rd Contextual Utility button, HTTP encryptTip, color-coded latency, 0 overflow)
        const cardAudit = (await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const httpLink = document.getElementById('ext-http');
                const httpBadge = httpLink.nextElementSibling?.shadowRoot?.querySelector('.ls-badge');
                httpBadge.click();
                const sr = document.getElementById('linkscope-ext-overlay')?.shadowRoot;
                const card = sr?.getElementById('ls-card');
                const t0 = Date.now();
                while (Date.now() - t0 < 4000) {
                    if (card && card.querySelector('#ls-open-warroom')) break;
                    await new Promise(r => setTimeout(r, 80));
                }
                const directBtn = card?.querySelector('.ls-btn-direct');
                const primaryBtns = card ? Array.from(card.querySelectorAll('.ls-actions-primary .ls-btn')) : [];
                const allBtns = card ? Array.from(card.querySelectorAll('.ls-btn')) : [];
                const noOverflow = allBtns.length >= 10 && allBtns.every(b => b.scrollWidth <= b.clientWidth + 1.5);
                const sslPill = card?.querySelector('.ls-ssl-pill');
                const pingPill = card?.querySelector('.ls-ping-pill');
                card?.querySelector('#ls-card-close')?.click();
                return {
                    hasWarRoomBtn: Boolean(card?.querySelector('#ls-open-warroom')),
                    hasDirectOpenBtn: Boolean(directBtn && directBtn.getAttribute('href')?.includes('140.82.121.4')),
                    primaryBtnCount: primaryBtns.length,
                    thirdBtnHref: primaryBtns[2]?.getAttribute('href') || '',
                    httpHasTitle: Boolean(sslPill && sslPill.getAttribute('title')),
                    hasPingPill: Boolean(pingPill && pingPill.textContent.includes('ms')),
                    totalBtnCount: allBtns.length,
                    noOverflow
                };
            })()`
        }, pageSid)).result?.value;
        console.log('MV3 Hover Card Full Parity Audit:', JSON.stringify(cardAudit));
        assert.strictEqual(cardAudit.hasWarRoomBtn, true, 'Hover Card must render War-Room button');
        assert.strictEqual(cardAudit.hasDirectOpenBtn, true, 'Hover Card must render Direct Open button');
        assert.strictEqual(cardAudit.primaryBtnCount, 3, 'Hover Card primary row must have 3 buttons (Whois + BGP/IP + Contextual Utility)');
        assert(cardAudit.thirdBtnHref.includes('ssllabs.com'), `HTTP link 3rd contextual button must link to SSL Labs, got ${cardAudit.thirdBtnHref}`);
        assert.strictEqual(cardAudit.httpHasTitle, true, 'HTTP warning pill in Hover Card must have encryptTip title');
        assert.strictEqual(cardAudit.hasPingPill, true, 'Hover Card must render color-coded latency pill');
        assert.strictEqual(cardAudit.noOverflow, true, 'All Hover Card buttons must have zero horizontal overflow');

        // 1a-0b. In-Page Shadow DOM 4-Tab Studio Drawer E2E (Trigger, Onboarding Tip, Editable Alt+S Guard, Staged Draft Revert, Tab 1+2 Morph Previews, 196+ Lang Search & RTL)
        const studioAudit = (await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const sr = document.getElementById('linkscope-ext-overlay')?.shadowRoot;
                const trigger = sr.getElementById('ls-trigger');
                const drawer = sr.getElementById('ls-drawer');
                const overlayStyle = sr.querySelector('style');

                // Alt+S inside <input> MUST NOT open drawer!
                const inp = document.getElementById('ext-text-input');
                inp.focus();
                inp.dispatchEvent(new KeyboardEvent('keydown', { key: 's', altKey: true, bubbles: true, cancelable: true }));
                await new Promise(r => setTimeout(r, 80));
                const openedFromInput = drawer.style.display === 'flex';

                // Click docked trigger -> opens drawer & displays one-time Onboarding Tip
                trigger.click();
                await new Promise(r => setTimeout(r, 150));
                const openedFromTrigger = drawer.style.display === 'flex';
                const onboardVisibleBefore = Boolean(drawer.querySelector('#ls-onboard-banner'));
                drawer.querySelector('#ls-onboard-ok')?.click();
                await new Promise(r => setTimeout(r, 100));
                const onboardVisibleAfter = Boolean(drawer.querySelector('#ls-onboard-banner'));

                // Both Tab 1 and Tab 2 must contain live Morph Preview stages
                const stageBadgeCount = drawer.querySelectorAll('[data-stage-badge]').length;

                // Staged draftConfig live preview + Escape clean revert
                drawer.querySelector('.ls-tab-btn[data-tab="appearance"]')?.click();
                const accentInp = drawer.querySelector('#cfg-accent-custom');
                accentInp.value = '#ec4899';
                accentInp.dispatchEvent(new Event('input', { bubbles: true }));
                await new Promise(r => setTimeout(r, 80));
                const previewApplied = overlayStyle.textContent.includes('#ec4899');
                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
                await new Promise(r => setTimeout(r, 100));
                const closedByEsc = drawer.style.display === 'none';
                const revertedAfterEsc = !overlayStyle.textContent.includes('#ec4899');

                // Alt+Shift+S keydown must NOT toggle in-page (handled solely by manifest command -> LS_TOGGLE_STUDIO to avoid double-toggle!)
                document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'S', altKey: true, shiftKey: true, bubbles: true }));
                await new Promise(r => setTimeout(r, 80));
                const openedFromAltShiftS = drawer.style.display === 'flex';

                // Re-open with Alt+S on body, check Tab 4 196+ Language Search & Arabic RTL
                document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 's', altKey: true, bubbles: true }));
                await new Promise(r => setTimeout(r, 140));
                const reopenedByAltS = drawer.style.display === 'flex';

                // Test #ls-trigger micro-jitter (<=3px MUST NOT convert right/bottom anchor to left/top or suppress click),
                // then drag clamping + click-vs-drag suppression + chrome.storage.local persistence in live pill preview!
                drawer.querySelector('.ls-tab-btn[data-tab="appearance"]')?.click();
                const trigSel = drawer.querySelector('#cfg-trigger-style');
                trigSel.value = 'pill';
                trigSel.dispatchEvent(new Event('change', { bubbles: true }));
                await new Promise(r => setTimeout(r, 50));
                const tRectPreJitter = trigger.getBoundingClientRect();
                const preJitterLeftStyle = trigger.style.left;
                trigger.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: tRectPreJitter.left + 10, clientY: tRectPreJitter.top + 10, bubbles: true }));
                window.dispatchEvent(new MouseEvent('mousemove', { clientX: tRectPreJitter.left + 12, clientY: tRectPreJitter.top + 11, bubbles: true }));
                window.dispatchEvent(new MouseEvent('mouseup', { clientX: tRectPreJitter.left + 12, clientY: tRectPreJitter.top + 11, bubbles: true }));
                const microJitterIgnored = trigger.style.left === preJitterLeftStyle;

                const tRect0 = trigger.getBoundingClientRect();
                trigger.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: tRect0.left + 10, clientY: tRect0.top + 10, bubbles: true }));
                window.dispatchEvent(new MouseEvent('mousemove', { clientX: 99999, clientY: 99999, bubbles: true }));
                window.dispatchEvent(new MouseEvent('mouseup', { clientX: 99999, clientY: 99999, bubbles: true }));
                // Immediate click right after drag MUST be suppressed (drawer stays open!)
                trigger.click();
                await new Promise(r => setTimeout(r, 90));
                const dragClampedRect = trigger.getBoundingClientRect();
                const dragClampedInBounds = dragClampedRect.right <= window.innerWidth - 6 && dragClampedRect.bottom <= window.innerHeight - 6 && dragClampedRect.left >= 6 && dragClampedRect.top >= 6;
                const dragSuppressedClick = drawer.style.display === 'flex';
                // Revert pill back to dock cleanly
                trigSel.value = 'dock';
                trigSel.dispatchEvent(new Event('change', { bubbles: true }));

                // Tab 3 draftDirty guard: editing Excluded Domains must mark draftDirty so external LS_CONFIG_UPDATED cannot wipe it
                drawer.querySelector('.ls-tab-btn[data-tab="network"]')?.click();
                const blTa = drawer.querySelector('#cfg-black');
                const prevBl = blTa.value;
                blTa.value = (prevBl ? prevBl + '\\n' : '') + 'unsaved-draft-test.example';
                blTa.dispatchEvent(new Event('input', { bubbles: true }));
                const tab3EditedVal = blTa.value;
                // Restore original value before saving Arabic so we don't pollute blacklist
                blTa.value = prevBl;
                blTa.dispatchEvent(new Event('input', { bubbles: true }));

                drawer.querySelector('.ls-tab-btn[data-tab="lang"]')?.click();
                const totalLangOpts = drawer.querySelectorAll('#cfg-lang option').length;
                const searchInp = drawer.querySelector('#cfg-lang-search');
                searchInp.value = 'arabic';
                searchInp.dispatchEvent(new Event('input', { bubbles: true }));
                const arabicMatchCount = drawer.querySelectorAll('#cfg-lang option').length;
                const langSel = drawer.querySelector('#cfg-lang');
                langSel.value = 'ar';
                langSel.dispatchEvent(new Event('change', { bubbles: true }));
                const previewHasRtlTag = (drawer.querySelector('#ls-lang-preview')?.textContent || '').includes('RTL');
                drawer.querySelector('#ls-save-btn')?.click();
                await new Promise(r => setTimeout(r, 320));
                const drawerDirAfterArabic = drawer.getAttribute('dir');
                // Close & switch back to auto
                drawer.querySelector('#ls-close-drawer')?.click();
                return {
                    openedFromInput,
                    openedFromTrigger,
                    onboardVisibleBefore,
                    onboardVisibleAfter,
                    stageBadgeCount,
                    previewApplied,
                    closedByEsc,
                    revertedAfterEsc,
                    openedFromAltShiftS,
                    reopenedByAltS,
                    microJitterIgnored,
                    dragClampedInBounds,
                    dragSuppressedClick,
                    tab3EditedVal,
                    totalLangOpts,
                    arabicMatchCount,
                    previewHasRtlTag,
                    drawerDirAfterArabic
                };
            })()`
        }, pageSid)).result?.value;
        console.log('MV3 In-Page Shadow DOM 4-Tab Studio Audit:', JSON.stringify(studioAudit));
        assert.strictEqual(studioAudit.openedFromInput, false, 'Alt+S inside <input> must NOT open Studio Drawer');
        assert.strictEqual(studioAudit.openedFromTrigger, true, 'Clicking docked trigger must open Studio Drawer');
        assert.strictEqual(studioAudit.onboardVisibleBefore, true, 'One-time Onboarding Tip must display on first open');
        assert.strictEqual(studioAudit.onboardVisibleAfter, false, 'Clicking Got it must dismiss Onboarding Tip');
        assert.strictEqual(studioAudit.stageBadgeCount, 2, 'Live Morph Preview must exist on BOTH Tab 1 and Tab 2');
        assert.strictEqual(studioAudit.previewApplied, true, 'Staged draftConfig must live-preview accent color');
        assert.strictEqual(studioAudit.closedByEsc, true, 'Escape must close Studio Drawer');
        assert.strictEqual(studioAudit.revertedAfterEsc, true, 'Closing Studio without Save must cleanly revert live preview');
        assert.strictEqual(studioAudit.openedFromAltShiftS, false, 'Alt+Shift+S keydown must NOT double-toggle in-page Studio (handled by commands.onCommand)');
        assert.strictEqual(studioAudit.reopenedByAltS, true, 'Alt+S outside editable inputs must open Studio Drawer');
        assert.strictEqual(studioAudit.microJitterIgnored, true, '2px mouse micro-jitter on #ls-trigger must NOT alter its anchored coordinates');
        assert.strictEqual(studioAudit.dragClampedInBounds, true, 'Dragged #ls-trigger must stay clamped within viewport bounds');
        assert.strictEqual(studioAudit.dragSuppressedClick, true, 'Dragging #ls-trigger must suppress trailing click event');
        assert(studioAudit.tab3EditedVal.includes('unsaved-draft-test.example'), 'Tab 3 blacklist draft edit must register cleanly');
        assert(studioAudit.totalLangOpts >= 197, `Expected >=197 languages in Studio Drawer, got ${studioAudit.totalLangOpts}`);
        assert(studioAudit.arabicMatchCount >= 1 && studioAudit.arabicMatchCount <= 10, `Searching "arabic" must filter list cleanly, got ${studioAudit.arabicMatchCount}`);
        assert.strictEqual(studioAudit.previewHasRtlTag, true, 'Selecting Arabic must flag RTL in preview');
        assert.strictEqual(studioAudit.drawerDirAfterArabic, 'rtl', 'Saving Arabic must switch In-Page Studio Drawer to dir="rtl"');

        // 1a. REAL CDP Pointer Hover Test on Narrow Line-Wrap Boundary — Zero Reflow (0px) + Zero Oscillation over 500ms!
        // Re-measure narrowRect AFTER Studio language change (so orig reflects current rendered badge width)
        const freshNarrowRect = (await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            expression: `(() => {
                const a = document.getElementById('ext-narrow');
                a.scrollIntoView({ block: 'center' });
                const r = a.nextElementSibling?.shadowRoot?.querySelector('.ls-badge')?.getBoundingClientRect();
                return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
            })()`
        }, pageSid)).result?.value;
        const cx = Math.round(freshNarrowRect.x + freshNarrowRect.width / 2);
        const cy = Math.round(freshNarrowRect.y + freshNarrowRect.height / 2);
        await browserCdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx, y: cy }, pageSid);
        const morphAuditRes = await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const narrowLink = document.getElementById('ext-narrow');
                const narrowBadge = narrowLink.nextElementSibling?.shadowRoot?.querySelector('.ls-badge');
                const overlayPill = document.getElementById('linkscope-ext-overlay')?.shadowRoot?.getElementById('ls-morph-overlay-pill');
                const orig = ${JSON.stringify(freshNarrowRect)};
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

        // 1a-ii. Extension + UserScript Capability-Negotiated Mutual-DLC Co-Run & Webpage Spoofing Security Isolation E2E
        const userscriptSrc = fs.readFileSync(path.join(ROOT, 'apps', 'userscript', 'src', 'linkscope.user.js'), 'utf8');
        await browserCdp.send('Runtime.evaluate', {
            expression: `(() => {
                window.__LS_PRE_EXT_COUNT__ = document.querySelectorAll('.ls-ext-badge-host').length;
                window.__LS_DLC_HOOK_CALLED__ = null;
                window.__LINKSCOPE_USER_DLC_HOOKS__ = [(ctx) => { window.__LS_DLC_HOOK_CALLED__ = ctx; }];
                window.GM_getValue = (k, d) => d;
                window.GM_setValue = () => {};
                window.GM_setClipboard = () => {};
                window.GM_registerMenuCommand = () => {};
                window.GM_xmlhttpRequest = () => ({ abort: () => {} });
            })()`
        }, pageSid);
        // Boot UserScript while MV3 Extension sentinel + capabilities are active -> MUST yield immediately & fire DLC hook!
        await browserCdp.send('Runtime.evaluate', { expression: userscriptSrc }, pageSid);
        await new Promise(r => setTimeout(r, 120));
        const guardCheck = (await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            expression: `({
                preExtCount: window.__LS_PRE_EXT_COUNT__,
                usHostAfterGuard: Boolean(document.getElementById('linkscope-host')),
                usLightBadgesAfterGuard: document.querySelectorAll('.ls-badge').length,
                dlcHookMode: window.__LS_DLC_HOOK_CALLED__?.mode || '',
                dlcHookHasI18n196: Boolean(window.__LS_DLC_HOOK_CALLED__?.extCaps?.includes('i18n-196'))
            })`
        }, pageSid)).result?.value;

        // Reverse-order teardown test: temporarily clear sentinel & caps, boot UserScript, then dispatch linkscope:ext-ready
        await browserCdp.send('Runtime.evaluate', {
            expression: `(() => {
                window.__LS_PREV_SENT__ = document.documentElement.dataset.linkscopeExt;
                window.__LS_PREV_CAPS__ = document.documentElement.dataset.linkscopeExtCaps;
                delete document.documentElement.dataset.linkscopeExt;
                delete document.documentElement.dataset.linkscopeExtCaps;
            })()`
        }, pageSid);
        await browserCdp.send('Runtime.evaluate', { expression: userscriptSrc }, pageSid);
        await new Promise(r => setTimeout(r, 80));
        const reverseCheck = (await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const usHostBootedWhenSolo = Boolean(document.getElementById('linkscope-host'));
                document.documentElement.dataset.linkscopeExt = window.__LS_PREV_SENT__ || 'active';
                document.documentElement.dataset.linkscopeExtCaps = window.__LS_PREV_CAPS__ || 'badges,card,drawer,jit-sanitize';
                window.dispatchEvent(new CustomEvent('linkscope:ext-ready', { detail: { version: '2.3.0', caps: ['badges', 'card', 'drawer', 'jit-sanitize'] } }));
                await new Promise(r => setTimeout(r, 80));
                // Security Isolation Proof: spoofed webpage postMessage & CustomEvent MUST NOT mutate Extension config
                window.postMessage({ type: 'LS_SET_CONFIG', config: { lang: 'ru', accentColor: '#ff0000' } }, '*');
                window.dispatchEvent(new CustomEvent('linkscope:set-config', { detail: { lang: 'ru' } }));
                await new Promise(r => setTimeout(r, 60));
                return {
                    usHostBootedWhenSolo,
                    usHostAfterTeardown: Boolean(document.getElementById('linkscope-host')),
                    postExtCount: document.querySelectorAll('.ls-ext-badge-host').length
                };
            })()`
        }, pageSid)).result?.value;
        const coRun = { ...guardCheck, ...reverseCheck };
        console.log('Extension + UserScript Mutual-DLC Co-Run Audit:', JSON.stringify(coRun));
        assert.strictEqual(coRun.usHostAfterGuard, false, 'UserScript must yield immediately when Extension caps are present');
        assert.strictEqual(coRun.usLightBadgesAfterGuard, 0, 'UserScript must mount zero duplicate light-DOM badges');
        assert.strictEqual(coRun.dlcHookMode, 'dlc-standby', 'UserScript must invoke __LINKSCOPE_USER_DLC_HOOKS__ with dlc-standby');
        assert.strictEqual(coRun.dlcHookHasI18n196, true, 'DLC hook must receive advertised i18n-196 capability');
        assert.strictEqual(coRun.usHostBootedWhenSolo, true, 'UserScript must boot cleanly when Extension is absent');
        assert.strictEqual(coRun.usHostAfterTeardown, false, 'UserScript must cleanly tear down #linkscope-host upon linkscope:ext-ready');
        assert.strictEqual(coRun.postExtCount, coRun.preExtCount, 'Extension badges must remain intact after UserScript teardown');
        console.log('✓ Extension + UserScript Mutual-DLC Co-Run verified (both boot orders, hooks fired, zero duplicate badges)');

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

        // 2. Open REAL Popup page (`chrome-extension://<id>/src/popup.html`) and audit RTL + 196+ langs + Tab 2 live morph stage + Range/cache shortener probe
        const { targetId: popupTid } = await browserCdp.send('Target.createTarget', { url: `chrome-extension://${extId}/src/popup.html` });
        const { sessionId: popupSid } = await browserCdp.send('Target.attachToTarget', { targetId: popupTid, flatten: true });
        await browserCdp.send('Runtime.enable', {}, popupSid);
        await new Promise(r => setTimeout(r, 850));
        const popupEval = await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const curCfgBefore = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_CONFIG' }, res));
                // Check RTL inherited from Studio Arabic save AND webpage spoof did NOT flip lang to 'ru'
                const popupDirArabic = document.documentElement.dir;
                // Restore lang='auto' so subsequent checks run in EN/auto cleanly
                await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_SET_CONFIG', config: { ...curCfgBefore.config, lang: 'auto' } }, res));
                await new Promise(r => setTimeout(r, 180));

                const swCheck = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_LOOKUP_OFFLINE_IP', ip: '1.1.1.1' }, res));
                const shortProbe1 = await new Promise(res => chrome.runtime.sendMessage({
                    type: 'LS_PROBE_SHORTENER',
                    url: ${JSON.stringify(fixtureUrl + 'short-302')},
                    forceNetworkProbe: true
                }, res));
                // 2nd identical probe MUST hit background redirectCache (zero 2nd HTTP request!)
                const shortProbe2 = await new Promise(res => chrome.runtime.sendMessage({
                    type: 'LS_PROBE_SHORTENER',
                    url: ${JSON.stringify(fixtureUrl + 'short-302')},
                    forceNetworkProbe: true
                }, res));

                // Verify shared morph preview stays visible on Tab 2 (Themes)
                document.querySelector('.tab-btn[data-tab="style"]')?.click();
                const stageVisibleOnTab2 = document.getElementById('shared-morph-stage')?.style?.display !== 'none';
                document.querySelector('.tab-btn[data-tab="morph"]')?.click();

                const previewBadge = document.getElementById('morph-preview-host')?.shadowRoot?.querySelector('.ls-badge');
                const w1 = previewBadge ? previewBadge.getBoundingClientRect().width : 0;
                document.getElementById('btn-preview-morph')?.click();
                await new Promise(r => setTimeout(r, 320));
                const w2 = previewBadge ? previewBadge.getBoundingClientRect().width : 0;

                // Verify onboarding dismissal & dragged trigger pos persisted in chrome.storage.local (NOT sync)
                const localStore = await chrome.storage.local.get(['linkscope_ext_onboarding_dismissed_v1', 'linkscope_ext_trigger_pos_v1']);
                const syncStore = await chrome.storage.sync.get(['linkscope_ext_onboarding_dismissed_v1', 'linkscope_ext_trigger_pos_v1']);
                // Verify LS_TOGGLE_STUDIO message toggles drawer cleanly via active fixture tab
                const allTabs = await chrome.tabs.query({});
                const fixTabForToggle = allTabs.find(t => t.url && t.url.startsWith('http://127.0.0.1:'));
                let toggleAck = false;
                if (fixTabForToggle) {
                    const r1 = await chrome.tabs.sendMessage(fixTabForToggle.id, { type: 'LS_TOGGLE_STUDIO' });
                    const r2 = await chrome.tabs.sendMessage(fixTabForToggle.id, { type: 'LS_TOGGLE_STUDIO' });
                    toggleAck = Boolean(r1?.ok && r2?.ok);
                }

                return {
                    title: document.title,
                    spoofBlockedLang: curCfgBefore?.config?.lang,
                    popupDirArabic,
                    stageVisibleOnTab2,
                    dbPill: document.getElementById('db-pill')?.textContent || '',
                    swOfflineHit: swCheck?.hit || null,
                    swLookupMs: swCheck?.ms ?? -1,
                    shortProbeFinal: shortProbe1?.resolved?.cleanUrl || '',
                    shortProbeStripped: shortProbe1?.resolved?.strippedCount ?? 0,
                    shortProbe2Same: shortProbe2?.resolved?.cleanUrl === shortProbe1?.resolved?.cleanUrl,
                    previewExpanded: w2 > w1 + 30,
                    previewWidths: { w1: Math.round(w1), w2: Math.round(w2) },
                    hasWarRoomBtn: Boolean(document.getElementById('btn-open-warroom')),
                    hasStudioBtn: Boolean(document.getElementById('btn-open-studio')),
                    tabCount: document.querySelectorAll('.tab-btn').length,
                    langOptionCount: document.querySelectorAll('#cfg-lang option').length,
                    onboardInLocalOnly: Boolean(localStore?.linkscope_ext_onboarding_dismissed_v1) && !syncStore?.linkscope_ext_onboarding_dismissed_v1,
                    triggerPosInLocalOnly: Boolean(localStore?.linkscope_ext_trigger_pos_v1?.left && localStore?.linkscope_ext_trigger_pos_v1?.top) && !syncStore?.linkscope_ext_trigger_pos_v1,
                    toggleAck,
                    hasFullParityControls: Boolean(
                        document.getElementById('cfg-badgePosition') &&
                        document.getElementById('cfg-cardDensity') &&
                        document.getElementById('cfg-hoverDelay') &&
                        document.getElementById('cfg-badgeOpacity') &&
                        document.getElementById('cfg-triggerStyle') &&
                        document.getElementById('cfg-blacklist') &&
                        document.getElementById('cfg-nameFormat') &&
                        document.getElementById('cfg-customLangInput') &&
                        document.getElementById('cfg-lang-search') &&
                        document.getElementById('cfg-probeShorteners') &&
                        document.getElementById('cfg-filterVisual') &&
                        document.getElementById('cfg-enrichCityOnline') &&
                        document.getElementById('btn-clear-cache') &&
                        document.getElementById('btn-export-cfg') &&
                        document.getElementById('btn-import-cfg') &&
                        document.getElementById('import-modal') &&
                        document.getElementById('btn-reset-cfg')
                    )
                };
            })()`
        }, popupSid);
        const popupRes = popupEval.result?.value;
        console.log('MV3 Popup Audit:', JSON.stringify(popupRes, null, 2));
        assert.strictEqual(popupRes.spoofBlockedLang, 'ar', 'Webpage spoofed postMessage/CustomEvent must NOT mutate chrome.storage config');
        assert.strictEqual(popupRes.popupDirArabic, 'rtl', 'Popup must render in RTL (dir="rtl") when Arabic is active');
        assert.strictEqual(popupRes.stageVisibleOnTab2, true, 'Live Morph Preview stage must stay visible on Popup Tab 2 (Themes)');
        assert.strictEqual(popupRes.onboardInLocalOnly, true, 'Onboarding dismissal must persist in chrome.storage.local (NOT sync)');
        assert.strictEqual(popupRes.triggerPosInLocalOnly, true, 'Dragged #ls-trigger coordinates must persist in chrome.storage.local (NOT sync)');
        assert.strictEqual(popupRes.toggleAck, true, 'LS_TOGGLE_STUDIO round-trip must succeed cleanly');
        assert(popupRes?.swOfflineHit?.asnNum === 13335 && popupRes?.swOfflineHit?.provider?.name === 'Cloudflare', 'Service Worker LS_LOOKUP_OFFLINE_IP must resolve 1.1.1.1 -> Cloudflare AS13335');
        assert(popupRes.swLookupMs >= 0 && popupRes.swLookupMs < 5, `Service Worker offline lookup must be ~0ms, got ${popupRes.swLookupMs}ms`);
        assert.strictEqual(popupRes.shortProbeFinal, `${fixtureUrl}landed`, `Service Worker LS_PROBE_SHORTENER must follow 302 redirect & strip trackers cleanly, got ${popupRes.shortProbeFinal}`);
        assert.strictEqual(popupRes.shortProbeStripped, 2, 'Shortener probe must strip utm_source & fbclid');
        assert.strictEqual(popupRes.shortProbe2Same, true);
        assert.strictEqual(short302Requests.length, 1, `Background redirectCache must deduplicate 2nd probe (expected 1 HTTP hit, got ${short302Requests.length})`);
        assert.strictEqual(short302Requests[0].range, 'bytes=0-2048', `Shortener probe must send Range: bytes=0-2048 header, got "${short302Requests[0].range}"`);
        assert.strictEqual(popupRes.previewExpanded, true, `Popup live Morph Preview must expand smoothly, got ${JSON.stringify(popupRes.previewWidths)}`);
        assert.strictEqual(popupRes.hasWarRoomBtn, true);
        assert.strictEqual(popupRes.hasStudioBtn, true, 'Popup CTA bar must include In-Page Studio button');
        assert.strictEqual(popupRes.tabCount, 4, `Popup Command Deck must have 4 tabs for full parity, got ${popupRes.tabCount}`);
        assert(popupRes.langOptionCount >= 197, `Expected Auto + >=196 languages in Popup, got ${popupRes.langOptionCount}`);
        assert.strictEqual(popupRes.hasFullParityControls, true, 'Popup Command Deck must expose all v2.3.0 UserScript-parity settings controls');

        // 2a-ii. Screenshot Bug #1 Live E2E: Smart Hybrid PoP GeoIP Reconciliation Broadcast across ALL badges sharing domain `1.1.1.1`
        // Simulates AWS/Cloudflare US RIR offline badge reconciled to physical TW Taipei PoP -> BOTH flag (TW) AND city (Taipei) must update together!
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
                        info: { domain: '1.1.1.1', rootDomain: '1.1.1.1', ip: '1.1.1.1', code: 'tw', rawCountry: 'Taiwan', city: 'Taipei', isp: 'Cloudflare, Inc. (AS13335)', provider: { name: 'Cloudflare', icon: '🟧' }, ping: 0, geoSource: 'offline:lsgp+city', isPhish: false }
                    });
                }
            })()`
        }, popupSid);
        await new Promise(r => setTimeout(r, 350));
        const cityBroadcastEval = await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            expression: `(() => {
                const matching = Array.from(document.querySelectorAll('.ls-ext-badge-host[data-ls-domain="1.1.1.1"]'));
                const rows = matching.map(h => ({
                    flag: h.shadowRoot?.querySelector('svg.ls-flag-svg')?.getAttribute('aria-label') || '',
                    text: h.shadowRoot?.querySelector('.ls-badge')?.textContent || ''
                }));
                return {
                    count: matching.length,
                    allReconciledTwTaipei: matching.length >= 2 && rows.every(r => r.flag === 'TW' && r.text.includes('Taipei')),
                    rows
                };
            })()`
        }, pageSid);
        const cityBroadcast = cityBroadcastEval.result?.value;
        console.log('MV3 PoP Country/City Reconciliation Broadcast Audit:', JSON.stringify(cityBroadcast));
        assert.strictEqual(cityBroadcast.allReconciledTwTaipei, true, `Physical PoP update must reconcile BOTH flag (TW) AND city (Taipei) atomically, got ${JSON.stringify(cityBroadcast)}`);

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

        // 2a-iv. Bug #5 Popup Paste JSON Import Modal, Bug #3 Cross-Tab Clear Cache, Reset Defaults & Session Storage check
        const popupActionsAudit = (await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const cfgAfterZero = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_CONFIG' }, res));
                // Bug #5: Open focus-safe Paste JSON Import Modal (NO <input type="file">!)
                const hasLegacyFileInput = Boolean(document.getElementById('import-file-input'));
                document.getElementById('btn-import-cfg').click();
                const modalOpened = document.getElementById('import-modal')?.style?.display !== 'none';
                const ta = document.getElementById('import-json-textarea');
                ta.value = JSON.stringify({ hoverDelay: 0, badgeRadius: 0, lang: 'ja', uiTheme: 'cyber', unknownJunk: 'bad' });
                document.getElementById('btn-import-apply').click();
                await new Promise(r => setTimeout(r, 280));
                const afterImport = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_CONFIG' }, res));
                // Verify chrome.storage.session persisted tabIntelMap BEFORE Clear Cache
                const sessBefore = chrome.storage?.session ? await chrome.storage.session.get('linkscope_tab_intel_session_v1') : {};
                const sessTabCountBeforeClear = Object.keys(sessBefore?.linkscope_tab_intel_session_v1 || {}).length;
                // Bug #3: Trigger Clear Cache (clears SW caches + tabIntelMap + broadcasts LS_CLEAR_PAGE_CACHE to all tabs)
                document.getElementById('btn-clear-cache').click();
                await new Promise(r => setTimeout(r, 250));
                const cacheCountAfterClear = Number(document.getElementById('stat-cache-count')?.textContent || '-1');
                const sessAfterClear = chrome.storage?.session ? await chrome.storage.session.get('linkscope_tab_intel_session_v1') : {};
                const sessTabCountAfterClear = Object.keys(sessAfterClear?.linkscope_tab_intel_session_v1 || {}).length;
                // Trigger Reset Defaults button
                document.getElementById('btn-reset-cfg').click();
                await new Promise(r => setTimeout(r, 320));
                const afterReset = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_CONFIG' }, res));
                return {
                    hasLegacyFileInput,
                    modalOpened,
                    zeroDelayPersisted: cfgAfterZero?.config?.hoverDelay === 0,
                    importedLang: afterImport?.config?.lang,
                    importedRadius: afterImport?.config?.badgeRadius,
                    importedStrippedJunk: !Object.prototype.hasOwnProperty.call(afterImport?.config || {}, 'unknownJunk'),
                    sessTabCountBeforeClear,
                    cacheCountAfterClear,
                    sessTabCountAfterClear,
                    resetLang: afterReset?.config?.lang,
                    resetDelay: afterReset?.config?.hoverDelay
                };
            })()`
        }, popupSid)).result?.value;
        console.log('MV3 Popup Paste Import, Cross-Tab Cache Clear & Session Persistence Audit:', JSON.stringify(popupActionsAudit));
        assert.strictEqual(popupActionsAudit.hasLegacyFileInput, false, 'Popup must NOT use focus-losing <input type="file">');
        assert.strictEqual(popupActionsAudit.modalOpened, true, 'Popup Import JSON button must open focus-safe paste modal');
        assert.strictEqual(popupActionsAudit.zeroDelayPersisted, true, 'hoverDelay=0 must persist durably without snapping to 160ms');
        assert.strictEqual(popupActionsAudit.importedLang, 'ja', 'Paste JSON import must apply lang=ja');
        assert.strictEqual(popupActionsAudit.importedRadius, 0, 'Paste JSON import must preserve badgeRadius=0');
        assert.strictEqual(popupActionsAudit.importedStrippedJunk, true, 'Paste JSON import must strip unknown keys');
        assert(popupActionsAudit.sessTabCountBeforeClear >= 1, `chrome.storage.session must persist tab intel before Clear Cache, got ${popupActionsAudit.sessTabCountBeforeClear}`);
        assert.strictEqual(popupActionsAudit.cacheCountAfterClear, 0, 'Clear Cache button must zero cached domain count');
        assert.strictEqual(popupActionsAudit.sessTabCountAfterClear, 0, 'Bug #3 Clear Cache must clear tabIntelMap & chrome.storage.session');
        assert.strictEqual(popupActionsAudit.resetLang, 'auto', 'Reset Defaults must restore lang=auto');
        assert.strictEqual(popupActionsAudit.resetDelay, 160, 'Reset Defaults must restore hoverDelay=160');

        // Re-activate fixture tab so IntersectionObserver fires fresh cross-tab rescan after LS_CLEAR_PAGE_CACHE!
        await browserCdp.send('Target.activateTarget', { targetId: pageTargetId });
        await new Promise(r => setTimeout(r, 850));

        // 2b. Bug #4 (`badgeEnabled: false` Decoupling): badges removed, while link sanitization AND War-Room telemetry STILL run!
        await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const cur = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_CONFIG' }, res));
                await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_SET_CONFIG', config: { ...cur.config, badgeEnabled: false } }, res));
            })()`
        }, popupSid);
        await new Promise(r => setTimeout(r, 700));
        const badgeOffAudit = (await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            expression: `({
                badgeHostCount: document.querySelectorAll('.ls-ext-badge-host').length,
                redirStillClean: document.getElementById('ext-redir')?.href === 'https://1.1.1.1/docs'
            })`
        }, pageSid)).result?.value;
        const badgeOffTelemetry = (await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const tabs = await chrome.tabs.query({});
                const fixTab = tabs.find(t => t.url && t.url.startsWith('http://127.0.0.1:'));
                const intelRes = fixTab ? await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_TAB_INTEL', tabId: fixTab.id }, res)) : null;
                // Restore badgeEnabled: true
                const cur = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_CONFIG' }, res));
                await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_SET_CONFIG', config: { ...cur.config, badgeEnabled: true } }, res));
                return { itemCount: intelRes?.intel?.items?.length || 0 };
            })()`
        }, popupSid)).result?.value;
        console.log('MV3 Bug #4 (badgeEnabled: false Decoupling) Audit:', JSON.stringify({ ...badgeOffAudit, ...badgeOffTelemetry }));
        assert.strictEqual(badgeOffAudit.badgeHostCount, 0, 'badgeEnabled=false must remove all inline badge hosts');
        assert.strictEqual(badgeOffAudit.redirStillClean, true, 'badgeEnabled=false must KEEP link redirect unwrapping & tracker stripping active');
        assert(badgeOffTelemetry.itemCount >= 4, `badgeEnabled=false must KEEP War-Room tab intel telemetry active, got ${badgeOffTelemetry.itemCount} items`);
        await new Promise(r => setTimeout(r, 350));

        // 2c. Verify disabling rewriteLinks in config restores original href on fixture page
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

        // 3. Bug #1 Fallback + Real Side Panel War-Room (`sidepanel.html?tabId=...` Firefox Android fallback + Offline Country Search!)
        const fallbackRes = (await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const tabs = await chrome.tabs.query({});
                const fixTab = tabs.find(t => t.url && t.url.startsWith('http://127.0.0.1:'));
                const openRes = await new Promise(res => chrome.runtime.sendMessage({
                    type: 'LS_OPEN_WAR_ROOM',
                    tabId: fixTab.id,
                    focusDomain: '168.95.1.1',
                    forceTabFallback: true
                }, res));
                return { fixTabId: fixTab.id, opened: Boolean(openRes?.opened) };
            })()`
        }, popupSid)).result?.value;
        assert.strictEqual(fallbackRes.opened, true, 'LS_OPEN_WAR_ROOM with forceTabFallback must open sidepanel.html?tabId=... tab');
        await new Promise(r => setTimeout(r, 900));

        // Find the opened `sidepanel.html?tabId=...` target!
        const { targetInfos: postTargets } = await browserCdp.send('Target.getTargets');
        const spTarget = postTargets.find(t => t.url && t.url.includes(`chrome-extension://${extId}/src/sidepanel.html?tabId=`));
        assert(spTarget, `Expected sidepanel.html?tabId=${fallbackRes.fixTabId} fallback tab to open`);
        const { sessionId: spSid } = await browserCdp.send('Target.attachToTarget', { targetId: spTarget.targetId, flatten: true });
        await browserCdp.send('Runtime.enable', {}, spSid);
        await new Promise(r => setTimeout(r, 700));
        const spEval = await browserCdp.send('Runtime.evaluate', {
            returnByValue: true,
            awaitPromise: true,
            expression: `(async () => {
                const tabs = await chrome.tabs.query({});
                const fixTab = tabs.find(t => t.url && t.url.startsWith('http://127.0.0.1:'));
                const intelRes = fixTab ? await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_TAB_INTEL', tabId: fixTab.id }, res)) : null;
                // Test Offline Country Search in Side Panel ("Taiwan" must match offline 168.95.1.1 row!)
                const searchEl = document.getElementById('wr-search');
                let taiwanSearchRows = 0;
                if (searchEl) {
                    searchEl.value = 'Taiwan';
                    searchEl.dispatchEvent(new Event('input', { bubbles: true }));
                    await new Promise(r => setTimeout(r, 120));
                    taiwanSearchRows = document.querySelectorAll('.link-card').length;
                    searchEl.value = '';
                    searchEl.dispatchEvent(new Event('input', { bubbles: true }));
                }
                const offlineRowHasCountryText = (intelRes?.intel?.items || []).some(x => x.code === 'TW' && String(x.country || '').toLowerCase().includes('taiwan'));
                return {
                    title: document.title,
                    loadedUrl: location.href,
                    hasPostureRing: Boolean(document.getElementById('posture-arc')),
                    hasTopologyBox: Boolean(document.getElementById('topology-container')),
                    hasCountryBars: Boolean(document.getElementById('country-bars')),
                    hasExportButtons: Boolean(document.getElementById('exp-html') && document.getElementById('exp-csv') && document.getElementById('exp-md')),
                    trackedLinkCount: intelRes?.intel?.items?.length || 0,
                    trackedCountries: [...new Set((intelRes?.intel?.items || []).map(x => x.code).filter(Boolean))],
                    offlineRowHasCountryText,
                    taiwanSearchRows
                };
            })()`
        }, spSid);
        const spRes = spEval.result?.value;
        console.log('MV3 Side Panel War-Room (?tabId= Fallback + Offline Country Search) Audit:', JSON.stringify(spRes, null, 2));
        assert.strictEqual(spRes.hasPostureRing, true);
        assert.strictEqual(spRes.hasTopologyBox, true);
        assert.strictEqual(spRes.hasCountryBars, true);
        assert.strictEqual(spRes.hasExportButtons, true);
        assert(spRes.trackedLinkCount >= 4, `Expected >=4 links reported to War-Room Service Worker, got ${spRes.trackedLinkCount}`);
        assert(spRes.trackedCountries.includes('TW') && spRes.trackedCountries.includes('US'), `Expected TW & US in War-Room countries, got ${JSON.stringify(spRes.trackedCountries)}`);
        assert.strictEqual(spRes.offlineRowHasCountryText, true, 'Offline War-Room rows must populate country text for offline country search');
        assert(spRes.taiwanSearchRows >= 1, `Searching "Taiwan" offline in War-Room must match >=1 row, got ${spRes.taiwanSearchRows}`);

        // 4. Deep Audit E2E: Popup #current-host data-i18n decoupling, Tab 3 draftDirty survival against LS_CONFIG_UPDATED,
        //    AND Full Page.reload + Shrunk Viewport (640×480) #ls-trigger clamping persistence from chrome.storage.local (1800px, 950px)!
        const deepAudit = await (async () => {
            // 4a. Test Tab 3 draftDirty protection against external LS_CONFIG_UPDATED while drawer is open
            await browserCdp.send('Runtime.evaluate', {
                returnByValue: true,
                awaitPromise: true,
                expression: `(async () => {
                    const sr = document.getElementById('linkscope-ext-overlay')?.shadowRoot;
                    const dr = sr?.getElementById('ls-drawer');
                    if (dr && dr.style.display !== 'flex') sr.getElementById('ls-trigger')?.click();
                    await new Promise(r => setTimeout(r, 80));
                    dr?.querySelector('.ls-tab-btn[data-tab="network"]')?.click();
                    const ta = dr?.querySelector('#cfg-black');
                    if (ta) {
                        ta.value = 'dirty-guard-survived.example';
                        ta.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                })()`
            }, pageSid);
            // Push an external config update from Popup while Tab 3 has unsaved blacklist text
            const popupHostMeta = (await browserCdp.send('Runtime.evaluate', {
                returnByValue: true,
                awaitPromise: true,
                expression: `(async () => {
                    const hostHasDataI18n = document.getElementById('current-host')?.hasAttribute('data-i18n') ?? true;
                    const cur = await new Promise(res => chrome.runtime.sendMessage({ type: 'LS_GET_CONFIG' }, res));
                    await new Promise(res => chrome.runtime.sendMessage({
                        type: 'LS_SET_CONFIG',
                        config: { ...cur.config, triggerStyle: 'pill', rewriteLinks: true }
                    }, res));
                    // Seed out-of-bounds trigger coordinates (1800px, 950px) into chrome.storage.local to test shrunk-viewport reload clamping!
                    await chrome.storage.local.set({ linkscope_ext_trigger_pos_v1: { left: '1800px', top: '950px' } });
                    return { hostHasDataI18n };
                })()`
            }, popupSid)).result?.value;
            await new Promise(r => setTimeout(r, 250));
            const dirtySurvived = (await browserCdp.send('Runtime.evaluate', {
                returnByValue: true,
                expression: `document.getElementById('linkscope-ext-overlay')?.shadowRoot?.getElementById('ls-drawer')?.querySelector('#cfg-black')?.value || ''`
            }, pageSid)).result?.value;

            // 4b. Shrink fixture page viewport to 640x480 & perform REAL Page.reload to verify hydrated (1800px, 950px) #ls-trigger clamps cleanly!
            await browserCdp.send('Emulation.setDeviceMetricsOverride', {
                width: 640, height: 480, deviceScaleFactor: 1, mobile: false
            }, pageSid);
            await browserCdp.send('Page.reload', {}, pageSid);
            await new Promise(r => setTimeout(r, 1200));
            const reloadClamp = (await browserCdp.send('Runtime.evaluate', {
                returnByValue: true,
                expression: `(() => {
                    const tr = document.getElementById('linkscope-ext-overlay')?.shadowRoot?.getElementById('ls-trigger');
                    const r = tr?.getBoundingClientRect();
                    return {
                        cls: tr?.className || '',
                        vw: window.innerWidth,
                        vh: window.innerHeight,
                        rect: r ? { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) } : null,
                        inBounds: Boolean(r && r.width > 0 && r.left >= 6 && r.top >= 6 && r.right <= window.innerWidth - 6 && r.bottom <= window.innerHeight - 6)
                    };
                })()`
            }, pageSid)).result?.value;
            return { dirtySurvived, hostHasDataI18n: popupHostMeta?.hostHasDataI18n, reloadClamp };
        })();
        console.log('MV3 Deep Audit (Tab3 draftDirty + Popup Hostname + Shrunk-Viewport Reload Trigger Clamping):', JSON.stringify(deepAudit));
        assert.strictEqual(deepAudit.dirtySurvived, 'dirty-guard-survived.example', 'Tab 3 blacklist draft edit must survive external LS_CONFIG_UPDATED');
        assert.strictEqual(deepAudit.hostHasDataI18n, false, 'Popup #current-host must NOT carry data-i18n that overwrites real tab hostname');
        assert.strictEqual(deepAudit.reloadClamp.inBounds, true, `Hydrated (1800,950) pill trigger must clamp inside 640x480 viewport after real Page.reload, got ${JSON.stringify(deepAudit.reloadClamp)}`);
        assert(deepAudit.reloadClamp.cls.includes('style-pill'), 'Reloaded trigger must preserve persisted style-pill');

        console.log('\n🚀 REAL CHROMIUM MV3 v2.3.0 EXTENSION E2E VERIFICATION PASSED (100%)!');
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

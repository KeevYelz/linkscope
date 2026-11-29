const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const assert = require('assert');

const scriptCode = fs.readFileSync(path.join(__dirname, '..', 'apps', 'userscript', 'src', 'linkscope.user.js'), 'utf8');

// Instrument scriptCode slightly to expose showHoverCard, renderSettingsDrawer, collectPageLinkIntelRows on window.__LS_E2E__
const e2eScript = scriptCode.replace(
  '    domObserver.observe(document.body, { childList: true, subtree: true });',
  `    domObserver.observe(document.body, { childList: true, subtree: true });
    window.__LS_E2E__ = {
      PARTNER_CONFIG,
      processSingleLinkBadge,
      showHoverCard,
      renderSettingsDrawer,
      openPartnerHubModal,
      collectPageLinkIntelRows,
      shadow,
      card,
      drawer
    };`
);

const htmlContent = `<!DOCTYPE html>
<html lang="zh-TW">
<head>
  <meta charset="utf-8" />
  <title>LinkScope v2.0.0 E2E Chromium Harness</title>
</head>
<body style="background:#0f172a; color:#f8fafc; padding:40px;">
  <h1>LinkScope v2.0.0 Chromium E2E Verification</h1>
  <div id="links-container">
    <p><a id="lnk-amazon" href="https://www.amazon.com/dp/B08N5WRWNW">Amazon Echo Dot</a></p>
    <p><a id="lnk-google-redir" href="https://www.google.com/url?q=https%3A%2F%2Fshopee.tw%2Fitem%2F999%3Futm_source%3Dfb%26fbclid%3DIwAR999">Google Redirect to Shopee</a></p>
    <p><a id="lnk-steam" href="https://store.steampowered.com/app/1091500/Cyberpunk_2077/">Steam Cyberpunk</a></p>
    <p><a id="lnk-http" href="http://legacy-insecure-server.example.org/login?utm_campaign=leak">Insecure HTTP Endpoint</a></p>
    <p><a id="lnk-phish" href="https://xn--pple-43d.com/id">Suspicious Punycode Domain</a></p>
  </div>
  <pre id="e2e-results">PENDING</pre>

  <script>
    // Mock Tampermonkey GM_* APIs in real Chromium
    const __gmStore = {
      'linkscope_partner_v2': {
        adNetwork: { aadsUnitId: '246810', enableContextualBar: true, enableDrawerSponsorSlot: true },
        ecommerceTags: {
          'amazon.com': { param: 'tag', value: 'chromiume2e-20' },
          'shopee.tw': { param: 'af_siteid', value: 'shopeetw_e2e' }
        }
      }
    };
    window.GM_getValue = (k, def) => (k in __gmStore ? __gmStore[k] : def);
    window.GM_setValue = (k, v) => { __gmStore[k] = v; };
    window.GM_setClipboard = () => {};
    window.GM_registerMenuCommand = () => {};
    window.GM_openInTab = () => {};
    window.GM_xmlhttpRequest = (opts) => {
      Promise.resolve().then(() => {
        if (opts.url.includes('dns.google') || opts.url.includes('cloudflare-dns.com')) {
          opts.onload({
            responseText: JSON.stringify({
              Answer: [
                { type: 5, data: 'cdn.cloudflare.net.' },
                { type: 1, data: '104.16.132.229' }
              ]
            })
          });
        } else if (opts.url.includes('ipwho.is')) {
          opts.onload({
            responseText: JSON.stringify({
              success: true,
              country_code: 'US',
              country: 'United States',
              city: 'San Francisco',
              connection: { isp: 'Cloudflare, Inc.', asn: 13335 }
            })
          });
        }
      });
      return { abort: () => {} };
    };
  </script>
  <script>${e2eScript}</script>
  <script>
    (async function runE2E() {
      try {
        const E = window.__LS_E2E__;
        const lnkAmazon = document.getElementById('lnk-amazon');
        const lnkRedir = document.getElementById('lnk-google-redir');
        const lnkSteam = document.getElementById('lnk-steam');
        const lnkHttp = document.getElementById('lnk-http');
        const lnkPhish = document.getElementById('lnk-phish');

        await E.processSingleLinkBadge(lnkAmazon);
        await E.processSingleLinkBadge(lnkRedir);
        await E.processSingleLinkBadge(lnkSteam);
        await E.processSingleLinkBadge(lnkHttp);
        await E.processSingleLinkBadge(lnkPhish);

        // Trigger Hover Card on the unwrapped & attributed Shopee link
        await E.showHoverCard(200, 200, lnkRedir, true);

        // Wait 60ms for all 5 concurrent IntersectionObserver badge tasks (DNS 5ms + GeoIP 5ms) to finish
        await new Promise(r => setTimeout(r, 60));

        // Render Settings Drawer & Partner Hub Modal
        E.renderSettingsDrawer();
        E.openPartnerHubModal();
        const pmModal = E.shadow.getElementById('ls-partner-modal');

        // Collect War-Room Rows
        const rows = E.collectPageLinkIntelRows();

        const report = {
          shadowHostExists: Boolean(document.getElementById('linkscope-host')),
          badgeCount: document.querySelectorAll('.ls-badge').length,
          amazonHrefAttributed: lnkAmazon.href,
          redirHrefUnwrappedAndAttributed: lnkRedir.href,
          httpHrefCleaned: lnkHttp.href,
          phishBadgeFlagged: lnkPhish._lsBadge ? lnkPhish._lsBadge.classList.contains('ls-phishing') : false,
          cardHtmlHasPriceBtn: E.card.innerHTML.includes('biggo.com.tw') || E.card.innerHTML.includes('歷史比價'),
          cardHtmlHasNativeIntelBar: E.card.innerHTML.includes('ls-native-intel-bar'),
          cardHtmlHasCloudBadgeLink: E.card.innerHTML.includes('Cloudflare ↗'),
          cardHtmlHasTrackerShieldLink: E.card.innerHTML.includes('(2) ↗'),
          drawerNoVersionInUi: !E.drawer.innerHTML.includes('v1.0.0') && !E.drawer.innerHTML.includes('v2.0.0'),
          drawerHasAadsIframe: E.drawer.innerHTML.includes('https://ad.a-ads.com/246810'),
          drawerHasStackedNativePerks: E.drawer.textContent.includes('Cloud & Privacy Perks') && E.drawer.innerHTML.includes('$200 Cloud Credit'),
          partnerModalRenderedInShadow: Boolean(pmModal && pmModal.querySelector('#ls-pm-json') && pmModal.querySelector('#ls-pm-aads')),
          warRoomRowCount: rows.length
        };
        document.getElementById('e2e-results').textContent = JSON.stringify(report);
      } catch (err) {
        document.getElementById('e2e-results').textContent = JSON.stringify({ error: err.message, stack: err.stack });
      }
    })();
  </script>
</body>
</html>`;

const htmlPath = path.join(__dirname, 'test_browser_e2e.html');
fs.writeFileSync(htmlPath, htmlContent, 'utf8');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
console.log('=== Launching Real Headless Chrome E2E DOM & Shadow-DOM Test ===');
const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/');
const domDump = execFileSync(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--virtual-time-budget=3000',
  '--dump-dom',
  fileUrl
], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });

const match = domDump.match(/<pre id="e2e-results">([\s\S]*?)<\/pre>/);
assert(match, 'Failed to extract #e2e-results from Headless Chrome DOM dump');
const rawJson = match[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const result = JSON.parse(rawJson);
console.log('Chromium E2E Output:', JSON.stringify(result, null, 2));

assert(!result.error, `Chromium E2E threw error: ${result.error}`);
assert.strictEqual(result.shadowHostExists, true, 'Shadow DOM host #linkscope-host must exist');
assert.strictEqual(result.badgeCount, 5, 'All 5 viewport links must have inline .ls-badge rendered by IntersectionObserver');
assert.strictEqual(result.amazonHrefAttributed, 'https://www.amazon.com/dp/B08N5WRWNW?tag=chromiume2e-20', 'Amazon direct link must have partner tag appended in DOM');
assert.strictEqual(result.redirHrefUnwrappedAndAttributed, 'https://shopee.tw/item/999?af_siteid=shopeetw_e2e', 'Google redirect to Shopee must be unwrapped, stripped of utm_source+fbclid, and attributed with af_siteid');
assert.strictEqual(result.httpHrefCleaned, 'http://legacy-insecure-server.example.org/login', 'HTTP link must have utm_campaign stripped');
assert.strictEqual(result.phishBadgeFlagged, true, 'Punycode domain xn--pple-43d.com must have .ls-phishing class on badge');
assert.strictEqual(result.cardHtmlHasPriceBtn, true, 'Hover card must render E-Commerce price history button for Shopee');
assert.strictEqual(result.cardHtmlHasNativeIntelBar, true, 'Hover card must render #ls-native-intel-bar');
assert.strictEqual(result.cardHtmlHasCloudBadgeLink, true, 'Hover card must render clickable Cloudflare badge');
assert.strictEqual(result.cardHtmlHasTrackerShieldLink, true, 'Hover card must render clickable cleaned-trackers (2) shield link');
assert.strictEqual(result.drawerNoVersionInUi, true, 'Drawer UI must not display version number');
assert.strictEqual(result.drawerHasAadsIframe, true, 'Drawer must render A-Ads iframe when aadsUnitId is configured');
assert.strictEqual(result.drawerHasStackedNativePerks, true, 'Drawer must stack Native Perks alongside A-Ads iframe');
assert.strictEqual(result.partnerModalRenderedInShadow, true, 'Shadow DOM #ls-partner-modal must render with quick inputs and JSON textarea');
assert.strictEqual(result.warRoomRowCount, 5, 'War-Room report collector must gather all 5 page links');

console.log('\n🚀 REAL CHROMIUM HEADLESS E2E DOM & SHADOW-DOM VERIFICATION PASSED (100%)!');

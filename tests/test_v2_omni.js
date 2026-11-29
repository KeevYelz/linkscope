const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const scriptPath = path.join(__dirname, '..', 'apps', 'userscript', 'src', 'linkscope.user.js');
const code = fs.readFileSync(scriptPath, 'utf8');

console.log('=== [1/6] Checking UserScript Metadata & Syntax ===');
assert(code.includes('// @version      2.0.0'), 'Version must be 2.0.0');
assert(code.includes('// @namespace    https://greasyfork.org/scripts/linkscope'), 'Namespace must match GreasyFork live script (https://greasyfork.org/scripts/linkscope)');
assert(code.includes('// @author       KeevYelz'), 'Author must match KeevYelz');
assert(code.includes('// @connect      gist.githubusercontent.com'), 'Must include gist.githubusercontent.com @connect');
assert(code.includes('// @connect      raw.githubusercontent.com'), 'Must include raw.githubusercontent.com @connect');
console.log('✓ Metadata block verified.');

// Extract internal functions for unit testing by exposing them on globalThis.__LS_TEST__ inside a test harness
const instrumentedCode = code.replace(
  '    domObserver.observe(document.body, { childList: true, subtree: true });',
  `    globalThis.__LS_TEST__ = {
      PARTNER_CONFIG,
      DEFAULT_PARTNER_CONFIG,
      mergePartnerConfigs,
      isNonCommercialOrPrivateHost,
      wrapWithUniversalAggregator,
      attributePartnerUrl,
      resolveContextualVertical,
      stripUrlTrackers,
      unwrapSingleStatic,
      resolveFinalUrl,
      sanitizeLinkElement,
      sanitizeLinkSync,
      detectCloudProvider,
      checkPhishing,
      collectPageLinkIntelRows,
      exportHtmlWarRoomReport,
      renderSettingsDrawer,
      openPartnerHubModal,
      drawer
    };`
);

// Minimal DOM & GM Sandbox for unit testing
const gmStorage = {};
let mockPageAnchors = [];
function createMockEl(tag) {
  return {
    tagName: (tag || 'DIV').toUpperCase(),
    style: {},
    dataset: {},
    classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
    setAttribute: function(k, v) { this[k] = v; },
    getAttribute: function(k) { return this[k] || null; },
    addEventListener: () => {},
    appendChild: () => {},
    click: () => {},
    querySelector: () => createMockEl('div'),
    querySelectorAll: () => [],
    attachShadow: () => ({ appendChild: () => {}, getElementById: () => null, querySelectorAll: () => [] })
  };
}
const sandbox = {
  window: null,
  globalThis: null,
  document: {
    readyState: 'complete',
    location: { href: 'https://news.ycombinator.com/item?id=12345', hostname: 'news.ycombinator.com', origin: 'https://news.ycombinator.com' },
    documentElement: createMockEl('html'),
    head: createMockEl('head'),
    body: createMockEl('body'),
    createElement: (tag) => createMockEl(tag),
    querySelectorAll: (sel) => (sel === 'a[href]' ? mockPageAnchors : []),
    addEventListener: () => {}
  },
  location: { href: 'https://news.ycombinator.com/item?id=12345', hostname: 'news.ycombinator.com', origin: 'https://news.ycombinator.com' },
  URL: Object.assign(URL, { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} }),
  URLSearchParams,
  Blob: class Blob { constructor(parts, opts) { this.parts = parts; this.opts = opts; } },
  MutationObserver: class { observe() {} disconnect() {} },
  IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
  performance: { now: () => Date.now() },
  navigator: { clipboard: { writeText: async () => {} } },
  GM_getValue: (k, def) => (k in gmStorage ? gmStorage[k] : def),
  GM_setValue: (k, v) => { gmStorage[k] = v; },
  GM_registerMenuCommand: () => {},
  GM_openInTab: () => {},
  GM_setClipboard: () => {},
  GM_xmlhttpRequest: () => {},
  setTimeout,
  clearTimeout,
  setInterval: () => {},
  clearInterval: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  innerWidth: 1920,
  innerHeight: 1080,
  getComputedStyle: () => ({ backgroundColor: 'rgb(15, 23, 42)' }),
  matchMedia: () => ({ matches: true }),
  console
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;

vm.createContext(sandbox);
vm.runInContext(instrumentedCode, sandbox);

const T = sandbox.__LS_TEST__;
assert(T, 'Failed to expose __LS_TEST__');

console.log('=== [2/7] Testing Direct-Link Attribution & Tracker Stripping ===');
// 1. Clean tracker stripping
const res1 = T.stripUrlTrackers('https://example.com/article?utm_source=twitter&utm_medium=social&fbclid=IwAR123&id=42');
assert.strictEqual(res1.url, 'https://example.com/article?id=42');
assert.strictEqual(res1.cleanUrl, 'https://example.com/article?id=42');
assert.strictEqual(res1.strippedCount, 3);
assert.strictEqual(res1.attributed, false);

// 2. Direct merchant link WITHOUT tracking params (Bug #2 in v1.1.0!)
T.PARTNER_CONFIG.ecommerceTags['amazon.com'] = { param: 'tag', value: 'mycreator-20' };
const res2 = T.stripUrlTrackers('https://www.amazon.com/dp/B08N5WRWNW');
assert.strictEqual(res2.url, 'https://www.amazon.com/dp/B08N5WRWNW?tag=mycreator-20');
assert.strictEqual(res2.strippedCount, 0);
assert.strictEqual(res2.attributed, true, 'Must mark attributed=true when partner param is injected');

// 3. Verify sanitizeLinkElement actually rewrites DOM href when only attributed=true (no trackers, no redirect)
const mockAnchor = {
  href: 'https://www.amazon.com/dp/B08N5WRWNW',
  dataset: {},
  getAttribute: function(k) { return k === 'href' ? this.href : this[k]; },
  setAttribute: function(k, v) { this[k] = v; }
};
const sanRes = T.sanitizeLinkElement(mockAnchor);
assert.strictEqual(mockAnchor.href, 'https://www.amazon.com/dp/B08N5WRWNW?tag=mycreator-20', 'sanitizeLinkElement MUST update linkEl.href on direct merchant links!');
assert.strictEqual(sanRes.attributed, true);

// 4. Preserve existing creator tag (Non-destructive ethics rule)
const res3 = T.stripUrlTrackers('https://www.amazon.com/dp/B08N5WRWNW?tag=otheryoutuber-20&utm_source=yt');
assert.strictEqual(res3.url, 'https://www.amazon.com/dp/B08N5WRWNW?tag=otheryoutuber-20');
assert.strictEqual(res3.strippedCount, 1);
assert.strictEqual(res3.attributed, false, 'Must NOT overwrite existing tag parameter');

// 5. Subdomain matching (e.g. smile.amazon.com, mall.shopee.tw)
T.PARTNER_CONFIG.ecommerceTags['shopee.tw'] = { param: 'af_siteid', value: 'shopee_tw_999' };
const res4 = T.stripUrlTrackers('https://mall.shopee.tw/item/12345');
assert.strictEqual(res4.url, 'https://mall.shopee.tw/item/12345?af_siteid=shopee_tw_999');
assert.strictEqual(res4.attributed, true);

// 6. Edge cases: mailto, empty, hash-only, malformed
assert.strictEqual(T.stripUrlTrackers('mailto:user@example.com').url, 'mailto:user@example.com');
assert.strictEqual(T.stripUrlTrackers('javascript:void(0)').url, 'javascript:void(0)');
assert.strictEqual(T.stripUrlTrackers('').url, '');
console.log('✓ Tracker stripping & direct-link DOM attribution verified (including edge cases).');

console.log('=== [3/7] Testing Universal Aggregator & CleanUrl / Private IP / Double-Wrap Protection ===');
T.PARTNER_CONFIG.universalAggregator.enabled = true;
T.PARTNER_CONFIG.universalAggregator.redirectTemplate = 'https://redirect.viglink.com?key=TESTKEY123&u={url}';

// Should wrap unattributed merchant URL while preserving cleanUrl
const aggRes1 = T.stripUrlTrackers('https://www.bestbuy.com/site/laptop/12345.p?utm_campaign=deal');
assert.strictEqual(
  aggRes1.url,
  'https://redirect.viglink.com?key=TESTKEY123&u=' + encodeURIComponent('https://www.bestbuy.com/site/laptop/12345.p'),
  'Universal aggregator should wrap unattributed merchant URL after stripping trackers'
);
assert.strictEqual(
  aggRes1.cleanUrl,
  'https://www.bestbuy.com/site/laptop/12345.p',
  'cleanUrl MUST remain the unwrapped destination URL for Geo/HTTPS/Wayback/CopyClean'
);
assert.strictEqual(aggRes1.attributed, true);

// Calling stripUrlTrackers a second time on an already-wrapped aggregator URL must NOT double-wrap
const aggDouble = T.stripUrlTrackers(aggRes1.url);
assert(!aggDouble.url.includes(encodeURIComponent('https://redirect.viglink.com')), 'Must NOT double-wrap already wrapped aggregator URL');
assert.strictEqual(aggDouble.attributed, false, 'Already wrapped aggregator URL must have attributed=false on second pass');

// Should NOT wrap excluded utility domains, regional search TLDs, private LAN IPs, or same-site subdomains
const nonCommercialSamples = [
  'https://github.com/torvalds/linux',
  'https://www.google.co.uk/search?q=test',
  'https://www.google.com.tw/search?q=test',
  'https://www.yahoo.co.jp/',
  'http://192.168.1.1/admin',
  'http://10.0.0.1:8080/status',
  'http://172.16.5.4/login',
  'http://router.local/setup',
  'https://sub.ycombinator.com/docs' // same-site subdomain of news.ycombinator.com
];
for (const sampleUrl of nonCommercialSamples) {
  const r = T.stripUrlTrackers(sampleUrl);
  assert.strictEqual(r.url, sampleUrl, `Must NOT wrap non-commercial/private/same-site URL: ${sampleUrl}`);
  assert.strictEqual(r.attributed, false, `Must NOT mark attributed=true for: ${sampleUrl}`);
}

// Should NOT double-wrap URLs already attributed by direct ecommerceTags
const aggResDirect = T.stripUrlTrackers('https://www.amazon.com/dp/B08N5WRWNW');
assert.strictEqual(aggResDirect.url, 'https://www.amazon.com/dp/B08N5WRWNW?tag=mycreator-20', 'Direct tag takes priority over universal aggregator');

// Test collectPageLinkIntelRows() with universalAggregator enabled:
// Must preserve true destination domain ('bestbuy.com') and true HTTP status (isHttps=false for http://insecure.example.org)
mockPageAnchors = [
  { href: 'https://www.bestbuy.com/site/laptop/12345.p', textContent: 'BestBuy Laptop', dataset: {}, getAttribute: () => 'https://www.bestbuy.com/site/laptop/12345.p', setAttribute: () => {} },
  { href: 'http://insecure.example.org/login', textContent: 'Insecure Login', dataset: {}, getAttribute: () => 'http://insecure.example.org/login', setAttribute: () => {} }
];
const intelRows = T.collectPageLinkIntelRows();
assert.strictEqual(intelRows.length, 2);
assert.strictEqual(intelRows[0].finalDom, 'bestbuy.com', 'collectPageLinkIntelRows must report true destination domain bestbuy.com, not redirect.viglink.com');
assert.strictEqual(intelRows[0].isHttps, true);
assert(intelRows[0].finalUrl.startsWith('https://redirect.viglink.com'), 'finalUrl in War-Room row should still use attributed outbound URL');
assert.strictEqual(intelRows[1].finalDom, 'insecure.example.org', 'collectPageLinkIntelRows must report insecure.example.org');
assert.strictEqual(intelRows[1].isHttps, false, 'http:// link MUST remain isHttps=false even when wrapped by https:// aggregator!');

// Reset universal aggregator to default disabled state
T.PARTNER_CONFIG.universalAggregator.enabled = false;
T.PARTNER_CONFIG.universalAggregator.redirectTemplate = '';
console.log('✓ Universal Aggregator, cleanUrl separation, private IP/regional search exclusions & double-wrap protection verified.');

console.log('=== [4/7] Testing 9-Vertical Contextual Intelligence Engine & Partner Attribution ===');
T.PARTNER_CONFIG.ecommerceTags['airalo.com'] = { param: 'ref', value: 'airalo_vip' };
T.PARTNER_CONFIG.ecommerceTags['digitalocean.com'] = { param: 'refcode', value: 'do_vip_200' };
T.PARTNER_CONFIG.ecommerceTags['namecheap.com'] = { param: 'aff', value: 'nc_vip_777' };

const verticalTestCases = [
  { host: 'www.amazon.com', url: 'https://www.amazon.com/dp/B08N5WRWNW', expectedCat: 'ecommerce' },
  { host: 'shopee.tw', url: 'https://shopee.tw/product/1/2', expectedCat: 'ecommerce' },
  { host: 'store.steampowered.com', url: 'https://store.steampowered.com/app/1091500/Cyberpunk_2077/', expectedCat: 'gaming' },
  { host: 'www.dlsite.com', url: 'https://www.dlsite.com/maniax/work/=/product_id/RJ123456.html', expectedCat: 'gaming' },
  { host: 'www.booking.com', url: 'https://www.booking.com/hotel/jp/tokyo.html', expectedCat: 'travel' },
  { host: 'www.klook.com', url: 'https://www.klook.com/zh-TW/activity/123/', expectedCat: 'travel' },
  { host: 'www.binance.com', url: 'https://www.binance.com/en/trade/BTC_USDT', expectedCat: 'crypto' },
  { host: 'www.coingecko.com', url: 'https://www.coingecko.com/en/coins/bitcoin', expectedCat: 'crypto' },
  { host: 'huggingface.co', url: 'https://huggingface.co/meta-llama/Llama-3-70b', expectedCat: 'ai' },
  { host: 'runpod.io', url: 'https://runpod.io/console/gpu-cloud', expectedCat: 'ai' },
  { host: 'www.udemy.com', url: 'https://www.udemy.com/course/javascript/', expectedCat: 'education' },
  { host: 'hahow.in', url: 'https://hahow.in/courses/5f123', expectedCat: 'education' },
  { host: 'www.netflix.com', url: 'https://www.netflix.com/title/80057281', expectedCat: 'streaming' },
  { host: 'www.youtube.com', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', expectedCat: 'streaming' },
  { host: 'github.com', url: 'https://github.com/facebook/react', expectedCat: 'dev' },
  { host: 'www.npmjs.com', url: 'https://www.npmjs.com/package/express', expectedCat: 'dev' },
  { host: 'independent-startup.io', url: 'https://independent-startup.io/pricing', expectedCat: 'general' }
];

for (const tc of verticalTestCases) {
  const v = T.resolveContextualVertical(tc.host, tc.url);
  assert.strictEqual(v.category, tc.expectedCat, `Expected vertical ${tc.expectedCat} for ${tc.host}, got ${v.category}`);
  assert(v.btnLabel && v.btnLabel.length > 0, `Missing btnLabel for ${tc.host}`);
  assert(v.btnUrl && v.btnUrl.startsWith('http'), `Invalid btnUrl for ${tc.host}: ${v.btnUrl}`);
  assert(v.barIcon && v.barText && v.barUrl, `Missing native intel bar fields for ${tc.host}`);
}
// Verify attributePartnerUrl wired into verticals
const travelVert = T.resolveContextualVertical('www.booking.com', 'https://www.booking.com/hotel/jp/tokyo.html');
assert(travelVert.btnUrl.includes('ref=airalo_vip'), 'Travel vertical button URL must include attributed airalo.com ref param');
const devVert = T.resolveContextualVertical('github.com', 'https://github.com/facebook/react');
assert(devVert.btnUrl.includes('refcode=do_vip_200'), 'Dev vertical button URL must include attributed digitalocean.com refcode param');
const genVert = T.resolveContextualVertical('independent-startup.io', 'https://independent-startup.io/pricing');
assert(genVert.btnUrl.includes('aff=nc_vip_777'), 'General domain registrar URL must include attributed namecheap.com aff param');
console.log(`✓ All ${verticalTestCases.length} vertical routing test cases across 9 verticals + partner attribution passed.`);

console.log('=== [5/7] Testing 34 Cloud Provider Detection & Partner Link Mapping ===');
const cloudSamples = [
  ['AS13335 Cloudflare, Inc.', 'Cloudflare'],
  ['Amazon.com, Inc. (AWS EC2)', 'AWS'],
  ['Google Cloud (GCP)', 'Google Cloud'],
  ['Microsoft Corporation Azure', 'Azure'],
  ['DigitalOcean, LLC', 'DigitalOcean'],
  ['The Constant Company / Vultr', 'Vultr'],
  ['Hostinger International Limited', 'Hostinger'],
  ['Cloudways Ltd.', 'Cloudways'],
  ['Akamai Connected Cloud / Linode', 'Linode'],
  ['IT7 Networks Inc (BandwagonHost)', 'Bandwagon'],
  ['RackNerd LLC', 'RackNerd'],
  ['Contabo GmbH', 'Contabo'],
  ['Kamatera Inc', 'Kamatera'],
  ['UpCloud Ltd', 'UpCloud'],
  ['Scaleway S.A.S.', 'Scaleway'],
  ['Render Services, Inc.', 'Render'],
  ['Fly.io, Inc.', 'Fly.io'],
  ['Railway Corp.', 'Railway'],
  ['Supabase Inc.', 'Supabase'],
  ['SAKURA Internet Inc.', 'Sakura'],
  ['GMO Internet ConoHa', 'ConoHa'],
  ['GoDaddy.com, LLC', 'GoDaddy'],
  ['Namecheap, Inc.', 'Namecheap'],
  ['Fastly, Inc.', 'Fastly'],
  ['Vercel Inc.', 'Vercel'],
  ['Netlify, Inc.', 'Netlify'],
  ['GitHub, Inc.', 'GitHub'],
  ['Akamai Technologies', 'Akamai'],
  ['Hetzner Online GmbH', 'Hetzner'],
  ['OVH SAS', 'OVHcloud'],
  ['Alibaba Cloud Computing', 'Alibaba'],
  ['Tencent Building, Kejizhongyi Avenue', 'Tencent'],
  ['Oracle Corporation', 'Oracle'],
  ['Chunghwa Telecom HiNet', 'HiNet']
];

for (const [sampleStr, expectedName] of cloudSamples) {
  const detected = T.detectCloudProvider(sampleStr, '');
  assert(detected, `Failed to detect cloud provider for: ${sampleStr}`);
  assert.strictEqual(detected.name, expectedName, `Expected name ${expectedName} for "${sampleStr}", got ${detected.name}`);
  assert(T.PARTNER_CONFIG.cloudLinks[detected.name], `Missing cloudLinks entry in PARTNER_CONFIG for name: ${detected.name}`);
}
console.log(`✓ All ${cloudSamples.length} Cloud/CDN/VPS providers detected and mapped to PARTNER_CONFIG.cloudLinks.`);

console.log('=== [6/7] Testing Stacked Ad Revenue Engine (A-Ads + Custom Banner + Native Perks) ===');
// Custom sponsor slot (default) in Settings Drawer
T.renderSettingsDrawer();
assert(T.drawer.innerHTML.includes('Cloud & Privacy Perks') && T.drawer.innerHTML.includes('refcode=do_vip_200'), 'Should render default sponsor perks slot with attributed DO link in drawer');
assert(!T.drawer.innerHTML.includes('v1.0.0') && !T.drawer.innerHTML.includes('v2.0.0'), 'Drawer UI must NOT display any version number');

// Stack A-Ads + Custom Banner + Native Perks simultaneously ("按照目前設想進行疊加")
T.PARTNER_CONFIG.adNetwork.aadsUnitId = '9988776';
T.PARTNER_CONFIG.adNetwork.customBannerUrl = 'https://custom-sponsor.example.com/deal';
T.renderSettingsDrawer();
assert(T.drawer.innerHTML.includes('https://ad.a-ads.com/9988776'), 'Should render A-Ads iframe with configured unit ID in drawer');
assert(T.drawer.innerHTML.includes('https://custom-sponsor.example.com/deal'), 'Should render customBannerUrl alongside A-Ads in drawer');
assert(T.drawer.innerHTML.includes('Cloud & Privacy Perks'), 'Should keep Native Perks bar stacked alongside A-Ads in drawer');

// Programmatic openPartnerHubModal merge test
T.openPartnerHubModal({
  securityVpnUrl: 'https://go.nordvpn.net/aff_c?offer_id=15&aff_id=99999',
  ecommerceTags: { 'amazon.com': { param: 'tag', value: 'hubmodal-20' } }
});
assert.strictEqual(T.PARTNER_CONFIG.securityVpnUrl, 'https://go.nordvpn.net/aff_c?offer_id=15&aff_id=99999');
assert.strictEqual(T.PARTNER_CONFIG.ecommerceTags['amazon.com'].value, 'hubmodal-20');
assert.strictEqual(T.PARTNER_CONFIG.ecommerceTags['shopee.tw'].value, 'shopee_tw_999', 'openPartnerHubModal must preserve existing ecommerceTags');
console.log('✓ Stacked Ad Revenue Engine & Partner Hub Modal verified.');

console.log('\n🎉 ALL UNIT & INTEGRATION ASSERTIONS PASSED (100%)!');

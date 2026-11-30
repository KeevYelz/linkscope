const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const scriptPath = path.join(__dirname, '..', 'apps', 'userscript', 'src', 'linkscope.user.js');
const code = fs.readFileSync(scriptPath, 'utf8');

function createMockEl(tag) {
  return {
    tagName: (tag || 'DIV').toUpperCase(),
    isConnected: true,
    style: { setProperty: function (k, v) { this[k] = v; } },
    dataset: {},
    classList: {
      _set: new Set(),
      add: function (...cls) { for (const c of cls) this._set.add(c); },
      remove: function (...cls) { for (const c of cls) this._set.delete(c); },
      toggle: function (c, force) {
        if (force === undefined) {
          if (this._set.has(c)) this._set.delete(c);
          else this._set.add(c);
        } else if (force) this._set.add(c);
        else this._set.delete(c);
      },
      contains: function (c) { return this._set.has(c); }
    },
    setAttribute: function (k, v) { this[k] = v; },
    getAttribute: function (k) { return this[k] || null; },
    hasAttribute: function (k) { return k in this && this[k] !== undefined; },
    removeAttribute: function (k) { delete this[k]; },
    addEventListener: () => {},
    appendChild: () => {},
    prepend: () => {},
    before: () => {},
    after: () => {},
    remove: function () { this.isConnected = false; },
    click: () => {},
    contains: () => false,
    closest: () => null,
    querySelector: () => createMockEl('div'),
    querySelectorAll: () => [],
    attachShadow: () => ({ appendChild: () => {}, getElementById: () => null, querySelectorAll: () => [] })
  };
}

function createSandbox({ gmStorage = {}, gmXhrHandler = null, docBody = createMockEl('body'), contentType = 'text/html', navLangs = ['en-US'] } = {}) {
  const mockPageAnchors = [];
  const xhrLog = [];
  const clipboardLog = [];
  const listeners = {};
  const sandbox = {
    window: null,
    globalThis: null,
    document: {
      readyState: 'complete',
      contentType,
      location: { href: 'https://news.ycombinator.com/item?id=12345', hostname: 'news.ycombinator.com', origin: 'https://news.ycombinator.com' },
      documentElement: Object.assign(createMockEl('html'), { lang: navLangs[0] || 'en' }),
      head: createMockEl('head'),
      body: docBody,
      createElement: (tag) => createMockEl(tag),
      querySelectorAll: (sel) => (sel === 'a[href]' ? mockPageAnchors : []),
      addEventListener: (ev, fn) => { listeners[ev] = listeners[ev] || []; listeners[ev].push(fn); }
    },
    location: { href: 'https://news.ycombinator.com/item?id=12345', hostname: 'news.ycombinator.com', origin: 'https://news.ycombinator.com' },
    URL: Object.assign(URL, { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} }),
    URLSearchParams,
    Blob: class Blob { constructor(parts, opts) { this.parts = parts; this.opts = opts; } },
    MutationObserver: class { observe() { sandbox.__observerStarted = true; } disconnect() {} },
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
    performance: { now: () => Date.now() },
    navigator: { languages: navLangs, language: navLangs[0] || 'en', clipboard: { writeText: async (s) => { clipboardLog.push(s); } } },
    GM_getValue: (k, def) => (k in gmStorage ? gmStorage[k] : def),
    GM_setValue: (k, v) => { gmStorage[k] = v; },
    GM_registerMenuCommand: () => {},
    GM_setClipboard: (s) => { clipboardLog.push(s); },
    GM_xmlhttpRequest: (opts) => {
      xhrLog.push(opts);
      if (gmXhrHandler) return gmXhrHandler(opts);
      return { abort: () => {} };
    },
    setTimeout,
    clearTimeout,
    setInterval: () => {},
    clearInterval: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    innerWidth: 1920,
    innerHeight: 1080,
    getComputedStyle: () => ({ backgroundColor: 'rgb(15, 23, 42)', transform: '' }),
    matchMedia: () => ({ matches: true }),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    console,
    __mockPageAnchors: mockPageAnchors,
    __xhrLog: xhrLog,
    __clipboardLog: clipboardLog,
    __listeners: listeners,
    __observerStarted: false
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  return sandbox;
}

const instrumentedCode = code.replace(
  '    domObserver.observe(document.body, { childList: true, subtree: true });',
  `    domObserver.observe(document.body, { childList: true, subtree: true });
    globalThis.__LS_TEST__ = {
      escHtml,
      safeHref,
      safeAccentColor,
      countryCodeToFlagEmoji,
      renderCountryFlagSvg,
      SUPPORTED_FLAG_CODES,
      FLAG_BUILDERS,
      FLAG_ALIASES,
      getLinkHref,
      PRODUCT_LINKS,
      CLOUD_PROVIDER_LINKS,
      FULL_GOOGLE_LANG_CODES,
      I18N_BASE,
      KNOWN_SHORTENERS,
      EXCLUDED_AFFILIATE_SHORTENERS,
      get config() { return config; },
      get dynamicI18nCache() { return dynamicI18nCache; },
      loadConfig,
      normalizeConfig,
      getActiveLang,
      chunkTranslationEntries,
      translateChunkRequest,
      getTranslatedUI,
      getDomainWhoisUrl,
      getIpWhoisUrl,
      getShodanHostUrl,
      getDohEndpoints,
      resolveDNS,
      isPrivateOrLocalIp,
      queryGeoIP,
      queryDomainInfo,
      fetchShodanInternetDB,
      fetchLiveRDAP,
      renderShodanSectionHtml,
      stripUrlTrackers,
      unwrapSingleStatic,
      extractHtmlRedirect,
      resolveFinalUrl,
      sanitizeLinkElement,
      sanitizeLinkSync,
      detectCloudProvider,
      checkPhishing,
      resolveContextualUtility,
      buildMarkdownSecurityCard,
      buildFullLanguageList,
      collectPageLinkIntelRows,
      buildHtmlWarRoomReport,
      renderSettingsDrawer,
      closeSettingsDrawer,
      showHoverCard,
      hideHoverCard,
      updateBadgeContent,
      computeBadgeMorphPlan,
      renderBadgeMorphHtml,
      MORPH_PRESETS,
      processSingleLinkBadge,
      resetAndRescanBadges,
      domainCache,
      shodanCache,
      redirectCache,
      card,
      drawer,
      shadowStyle,
      badgeStyleEl,
      isCapYielded,
      yieldedCaps
    };`
);

(async function runAllUnitTests() {
  console.log('=== [1/14] Checking v2.3.0 Metadata, Localization & Pure Zero-Antifeature Compliance ===');
  assert(code.includes('// @version      2.3.0'), 'Version must be 2.3.0');
  assert(code.includes('// @namespace    https://greasyfork.org/scripts/604584'), 'Namespace must match GreasyFork #604584');
  assert(code.includes('// @author       KeevYelz'), 'Author must be KeevYelz');

  // Complete localized metadata
  for (const directive of ['@name:en', '@description:en', '@name:zh-TW', '@description:zh-TW', '@name:zh-CN', '@description:zh-CN', '@name:ja', '@description:ja', '@name:es', '@description:es', '@name:de', '@description:de', '@name:ru', '@description:ru']) {
    assert(code.includes(`// ${directive}`), `Missing localized metadata directive: ${directive}`);
  }

  // Required explicit @connect entries
  const requiredConnects = [
    'dns.google', 'cloudflare-dns.com', 'doh.pub', 'ipwho.is', 'free.freeipapi.com',
    'internetdb.shodan.io', 'rdap.arin.net', 'rdap.apnic.net', 'rdap.ripe.net',
    'rdap.db.ripe.net', 'rdap.lacnic.net', 'rdap.afrinic.net', 'translate.googleapis.com'
  ];
  for (const h of requiredConnects) {
    assert(code.includes(`// @connect      ${h}`), `Missing required @connect: ${h}`);
  }

  // Zero banned / legacy / antifeature / unused grant artifacts
  const forbiddenPatterns = [
    /@antifeature/i,
    /@grant\s+GM_openInTab/,
    /@connect\s+\*/,
    /@connect\s+dns\.quad9\.net/,
    /@connect\s+freeipapi\.com/,
    /@connect\s+gist\.githubusercontent\.com/,
    /@connect\s+raw\.githubusercontent\.com/,
    /whois365\.com/i,
    /flagcdn\.com/i,
    /ad\.a-ads\.com/i,
    /dns\.quad9\.net:5053/i,
    /universalAggregator/,
    /ecommerceTags/,
    /customBannerHtml/,
    /partner\.json/i,
    /240\+/
  ];
  for (const re of forbiddenPatterns) {
    assert(!re.test(code), `Forbidden legacy/antifeature pattern found in source: ${re}`);
  }
  console.log('✓ Metadata, localized headers, tight @connect list & pure zero-antifeature compliance verified.');

  // Boot standard sandbox
  let xhrResponder = null;
  const gmStorage = {};
  const sandbox = createSandbox({
    gmStorage,
    gmXhrHandler: (opts) => {
      if (xhrResponder) return xhrResponder(opts);
      return { abort: () => {} };
    }
  });
  vm.createContext(sandbox);
  vm.runInContext(instrumentedCode, sandbox);
  const T = sandbox.__LS_TEST__;
  assert(T, 'Failed to expose __LS_TEST__');

  // Verify exact language count & i18n key parity
  const uniqueLangs = [...new Set(T.FULL_GOOGLE_LANG_CODES.filter(x => x !== 'auto'))];
  assert.strictEqual(uniqueLangs.length, 196, `Expected 196 non-auto languages, got ${uniqueLangs.length}`);
  const enKeys = Object.keys(T.I18N_BASE['en']).sort();
  assert.deepStrictEqual(Object.keys(T.I18N_BASE['zh-TW']).sort(), enKeys, 'zh-TW i18n keys must match en');
  assert.deepStrictEqual(Object.keys(T.I18N_BASE['zh-CN']).sort(), enKeys, 'zh-CN i18n keys must match en');

  console.log('=== [2/12] Testing Hardened unwrapSingleStatic() & OAuth/Auth/Share/Translate Protections (P0 #3) ===');
  // Legitimate redirects MUST unwrap
  assert.strictEqual(
    T.unwrapSingleStatic('https://www.google.com/url?q=https%3A%2F%2Fexample.com%2Fpage'),
    'https://example.com/page'
  );
  assert.strictEqual(
    T.unwrapSingleStatic('https://www.youtube.com/redirect?q=https%3A%2F%2Fdocs.example.org%2Fguide'),
    'https://docs.example.org/guide'
  );
  assert.strictEqual(
    T.unwrapSingleStatic('https://l.facebook.com/l.php?u=https%3A%2F%2Fexample.org%2Fnews'),
    'https://example.org/news'
  );
  assert.strictEqual(
    T.unwrapSingleStatic('https://steamcommunity.com/linkfilter/?u=https%3A%2F%2Fmodsite.example.com'),
    'https://modsite.example.com'
  );
  assert.strictEqual(
    T.unwrapSingleStatic('https://r.search.yahoo.com/_ylt=abc/RV=2/RE=1700000000/RO=10/RU=https%3a%2f%2fexample.tw%2ftest/RK=2'),
    'https://example.tw/test',
    'Yahoo.com /RU= redirect must unwrap'
  );
  assert.strictEqual(
    T.unwrapSingleStatic('https://rdsig.yahoo.co.jp/search/RU=https%3a%2f%2fexample.jp%2f/RK=0'),
    'https://example.jp/',
    'Yahoo.co.jp /RU= redirect must unwrap'
  );
  // Static resolution of youtu.be and redd.it
  assert.strictEqual(
    T.unwrapSingleStatic('https://youtu.be/dQw4w9WgXcQ?t=42&si=track123'),
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42&si=track123',
    'youtu.be must resolve statically without HTTP'
  );
  assert.strictEqual(
    T.unwrapSingleStatic('https://redd.it/1abc2de'),
    'https://www.reddit.com/comments/1abc2de',
    'redd.it must resolve statically without HTTP'
  );

  // Non-Yahoo /RU= MUST NOT unwrap
  const nonYahooRu = 'https://evil.example.com/article/RU=https%3A%2F%2Fphishing.test%2Flogin/end';
  assert.strictEqual(T.unwrapSingleStatic(nonYahooRu), nonYahooRu, 'Non-Yahoo /RU= must NOT unwrap');

  // OAuth / Auth / Login / SSO / SAML / Callback / Share / Translate MUST NEVER unwrap
  const protectedUrls = [
    'https://accounts.google.com/o/oauth2/v2/auth?client_id=123&redirect_uri=https://app.example.com/cb',
    'https://github.com/login/oauth/authorize?client_id=abc&response_type=code&redirect_url=https://app.example.com',
    'https://idp.corp.com/sso/login?url=https://portal.corp.com',
    'https://auth.example.com/go?url=https://app.example.com',
    'https://portal.example.com/saml/callback?target=https://app.example.com',
    'https://portal.example.com/signin?redirect_url=https://app.example.com',
    'https://portal.example.com/redirect?code_challenge=xyz&url=https://app.example.com',
    'https://portal.example.com/redirect?Client_ID=ABC&url=https://app.example.com',
    'https://www.facebook.com/sharer/sharer.php?u=https://news.example.com/story',
    'https://www.linkedin.com/shareArticle?mini=true&url=https://news.example.com/story',
    'https://out.linkedin.com/shareArticle?url=https://news.example.com/story',
    'https://out.example.com/logout?redirect=https://app.example.com',
    'https://go.example.com/signout?url=https://app.example.com',
    'https://link.example.com/sign-out?to=https://app.example.com',
    'https://twitter.com/intent/tweet?url=https://news.example.com/story',
    'https://x.com/intent/post?url=https://news.example.com/story',
    'https://translate.google.com/translate?u=https://example.jp/article',
    // Non-redirect endpoints with url=/uri=/redirect_url= MUST NOT unwrap
    'https://web.archive.org/save?url=https://example.com',
    'https://api.example.com/screenshot?uri=https://target.org',
    'https://example.com/google-guide?url=https://other.com',
    'https://example.com/outlook?u=https://other.com',
    // Dangerous schemes inside redirect param MUST NOT unwrap
    'https://www.google.com/url?q=javascript%3Aalert(1)'
  ];
  for (const u of protectedUrls) {
    assert.strictEqual(T.unwrapSingleStatic(u), u, `Protected / non-redirect URL MUST NOT unwrap: ${u}`);
  }

  // Indiscriminate data-url attribute MUST NOT override href
  const elWithDataUrl = {
    href: 'https://example.com/real-article',
    dataset: {},
    getAttribute: (k) => (k === 'data-url' ? 'https://unrelated-widget.example.org/share' : null)
  };
  const resolvedNoDataUrl = await T.resolveFinalUrl(elWithDataUrl.href, elWithDataUrl, { allowNetworkProbe: false });
  assert.strictEqual(resolvedNoDataUrl.finalDomain, 'example.com', 'Indiscriminate data-url attribute must NOT override href');
  console.log('✓ Hardened unwrapSingleStatic(), OAuth/Auth/Share/Translate guards & data-url removal verified.');

  console.log('=== [3/12] Testing Pure Tracker Stripping, Scoped ?si= & Zero Affiliate Injection ===');
  const strip1 = T.stripUrlTrackers('https://example.com/article?utm_source=twitter&utm_medium=social&fbclid=IwAR123&id=42');
  assert.strictEqual(strip1.url, 'https://example.com/article?id=42');
  assert.strictEqual(strip1.strippedCount, 3);

  // Scoped ?si= strictly to YouTube
  const ytSi = T.stripUrlTrackers('https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=secretTracker123&t=10');
  assert.strictEqual(ytSi.url, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10');
  assert.strictEqual(ytSi.strippedCount, 1);

  const nonYtSi = T.stripUrlTrackers('https://example.com/search?si=42&utm_source=mail');
  assert.strictEqual(nonYtSi.url, 'https://example.com/search?si=42', '?si= must be preserved on non-YouTube domains');
  assert.strictEqual(nonYtSi.strippedCount, 1);

  // Direct merchant URLs MUST remain 100% untouched (zero affiliate rewriting!)
  const amzUrl = 'https://www.amazon.com/dp/B08N5WRWNW';
  const amzRes = T.stripUrlTrackers(amzUrl);
  assert.strictEqual(amzRes.url, amzUrl, 'Amazon direct link must NOT be modified with affiliate tags');
  const amzEl = { href: amzUrl, dataset: {} };
  T.sanitizeLinkElement(amzEl);
  assert.strictEqual(amzEl.href, amzUrl, 'sanitizeLinkElement must NOT rewrite clean direct merchant links');

  // Edge cases: mailto, javascript, empty, mixed-case trackers, SVGAnimatedString href
  assert.strictEqual(T.stripUrlTrackers('https://example.com/p?UTM_SOURCE=x&id=1').url, 'https://example.com/p?id=1');
  assert.strictEqual(T.stripUrlTrackers('mailto:user@example.com').url, 'mailto:user@example.com');
  assert.strictEqual(T.stripUrlTrackers('javascript:void(0)').url, 'javascript:void(0)');
  assert.strictEqual(T.stripUrlTrackers('').url, '');
  const svgLinkEl = { href: { baseVal: 'https://example.org/svg-target?utm_source=svg' }, dataset: {} };
  const svgRes = T.sanitizeLinkSync(svgLinkEl);
  assert.strictEqual(svgRes.finalUrl, 'https://example.org/svg-target', 'SVGAnimatedString href must not throw in sanitizeLinkSync');
  assert.strictEqual(await T.resolveFinalUrl({ baseVal: 'not-a-string' }), null, 'Non-string rawUrl must return null cleanly');
  console.log('✓ Pure tracker stripping, YouTube-scoped ?si=, and zero-affiliate integrity verified.');

  console.log('=== [4/12] Testing Privacy-Safe On-Demand Shortener Probing (P1 #7) ===');
  sandbox.__xhrLog.length = 0;
  // Scroll scan (allowNetworkProbe: false) MUST NOT fire GET request to bit.ly
  const scrollBitly = await T.resolveFinalUrl('https://bit.ly/demo-scroll', null, { allowNetworkProbe: false });
  assert.strictEqual(sandbox.__xhrLog.length, 0, 'Scroll scan MUST NOT fire HTTP GET probes to shorteners');
  assert.strictEqual(scrollBitly.unprobedShortener, true);

  // Affiliate shorteners MUST NEVER fire HTTP GET requests even when allowNetworkProbe: true
  const affiliateShorteners = [
    'https://amzn.to/3abcDEF',
    'https://shp.ee/xyz123',
    'https://s.shopee.tw/abc',
    'https://momo.dm/item1',
    'https://tb.cn/h.1234',
    'https://u.jd.com/item1'
  ];
  for (const sUrl of affiliateShorteners) {
    await T.resolveFinalUrl(sUrl, null, { allowNetworkProbe: true });
  }
  assert.strictEqual(sandbox.__xhrLog.length, 0, 'Affiliate shorteners MUST NOT fire automated HTTP GET probes');

  // youtu.be & redd.it MUST resolve statically with ZERO HTTP requests even when allowNetworkProbe: true
  const ytShort = await T.resolveFinalUrl('https://youtu.be/dQw4w9WgXcQ?si=trackme', null, { allowNetworkProbe: true });
  assert.strictEqual(ytShort.finalUrl, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.strictEqual(ytShort.strippedCount, 1);
  const rdShort = await T.resolveFinalUrl('https://redd.it/1abc2de', null, { allowNetworkProbe: true });
  assert.strictEqual(rdShort.finalUrl, 'https://www.reddit.com/comments/1abc2de');
  assert.strictEqual(sandbox.__xhrLog.length, 0, 'youtu.be and redd.it must resolve statically with zero XHR');

  // On-hover probe (allowNetworkProbe: true) on bit.ly MUST fire anonymous: true XHR and resolve final URL
  xhrResponder = (opts) => {
    if (opts.url.includes('bit.ly/demo-scroll')) {
      Promise.resolve().then(() => opts.onload({ finalUrl: 'https://target.example.org/final?utm_source=short', responseText: '' }));
    }
    return { abort: () => {} };
  };
  const hoverBitly = await T.resolveFinalUrl('https://bit.ly/demo-scroll', null, { allowNetworkProbe: true });
  assert.strictEqual(sandbox.__xhrLog.length, 1, 'Hovering bit.ly must perform 1 on-demand probe');
  assert.strictEqual(sandbox.__xhrLog[0].anonymous, true, 'Shortener probe MUST set anonymous: true to prevent cookie leakage');
  assert.strictEqual(hoverBitly.finalUrl, 'https://target.example.org/final');
  assert.strictEqual(hoverBitly.finalDomain, 'target.example.org');
  assert.strictEqual(hoverBitly.unprobedShortener, false);
  console.log('✓ Privacy-safe shortener probing (zero scroll GET, anonymous: true, static youtu.be/redd.it, affiliate exclusion) verified.');

  console.log('=== [5/12] Testing DoH Providers, Quad9 Migration, Direct GeoIP & Reliable Whois/BGP (P0 #1, #2, P1 #10) ===');
  assert.strictEqual(T.getDomainWhoisUrl('example.com'), 'https://who.is/whois/example.com');
  assert.strictEqual(T.getIpWhoisUrl('1.1.1.1'), 'https://bgp.he.net/ip/1.1.1.1');
  assert.strictEqual(T.getShodanHostUrl('1.1.1.1'), 'https://www.shodan.io/host/1.1.1.1');

  // Legacy quad9 migration
  gmStorage['linkscope_config_v1'] = { dohProvider: 'quad9' };
  const migratedCfg = T.loadConfig();
  assert.strictEqual(migratedCfg.dohProvider, 'dohpub', 'Legacy dohProvider="quad9" must auto-migrate to "dohpub"');
  T.config.dohProvider = 'dohpub';
  const [dohPrimary] = T.getDohEndpoints('example.com');
  assert.strictEqual(dohPrimary.url, 'https://doh.pub/dns-query?name=example.com&type=A');
  assert.strictEqual(dohPrimary.headers.Accept, 'application/dns-json');
  T.config.dohProvider = 'google';

  // Direct free.freeipapi.com fallback without 307 redirect
  sandbox.__xhrLog.length = 0;
  xhrResponder = (opts) => {
    Promise.resolve().then(() => {
      if (opts.url.includes('ipwho.is')) {
        opts.onerror();
      } else if (opts.url.includes('free.freeipapi.com/api/v1/json/')) {
        opts.onload({
          responseText: JSON.stringify({
            countryCode: 'JP',
            countryName: 'Japan',
            cityName: 'Tokyo',
            asn: '2497',
            asnOrganization: 'Internet Initiative Japan Inc.'
          })
        });
      }
    });
    return { abort: () => {} };
  };
  const geoFallback = await T.queryGeoIP('202.232.2.1');
  assert.strictEqual(geoFallback.code, 'jp');
  assert.strictEqual(geoFallback.asn, 'AS2497');
  assert(sandbox.__xhrLog.some(x => x.url === 'https://free.freeipapi.com/api/v1/json/202.232.2.1' && x.anonymous === true), 'Must hit direct free.freeipapi.com/api/v1/json/{ip} with anonymous: true');
  console.log('✓ DoH doh.pub, Quad9 migration, direct free.freeipapi.com fallback, and who.is / bgp.he.net verified.');

  console.log('=== [6/12] Testing 100% XSS Elimination & Offline Inline SVG Vector Flag Engine (215+ ISO Codes) ===');
  assert.strictEqual(T.escHtml('<img src=x onerror="alert(\'xss\')">&'), '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;');
  assert.strictEqual(T.safeHref('javascript:alert(1)'), '#');
  assert.strictEqual(T.safeHref('data:text/html,<script>alert(1)</script>'), '#');
  assert.strictEqual(T.safeHref('https://example.com/a?x=1&y="2"'), 'https://example.com/a?x=1&amp;y=&quot;2&quot;');
  assert.strictEqual(T.countryCodeToFlagEmoji('TW'), '🇹🇼');
  assert.strictEqual(T.countryCodeToFlagEmoji('us'), '🇺🇸');
  assert.strictEqual(T.countryCodeToFlagEmoji('UK'), '🇬🇧');
  assert.strictEqual(T.countryCodeToFlagEmoji(''), '🌐');
  assert.strictEqual(T.countryCodeToFlagEmoji('123'), '🌐');

  // Verify Offline Inline SVG Vector Flag Engine coverage, CSP safety, <base href> safety & escaping
  const builderKeys = Object.keys(T.FLAG_BUILDERS);
  assert(builderKeys.length >= 160, `Expected 160+ custom flag builders, got ${builderKeys.length}`);
  assert(T.SUPPORTED_FLAG_CODES.length >= 200, `Expected 200+ supported ISO codes, got ${T.SUPPORTED_FLAG_CODES.length}`);

  for (const iso of T.SUPPORTED_FLAG_CODES) {
    const svg = T.renderCountryFlagSvg(iso);
    assert(svg.startsWith('<svg ') && svg.endsWith('</svg>'), `Invalid SVG envelope for ${iso}`);
    assert(svg.includes('viewBox="0 0 24 16"'), `Missing viewBox="0 0 24 16" for ${iso}`);
    assert(svg.includes(`aria-label="${iso}"`), `Missing aria-label for ${iso}`);
    assert(!/flagcdn\.com/i.test(svg), `External flagcdn found in ${iso}`);
    assert(!/<img\b/i.test(svg), `Forbidden <img> tag found in ${iso}`);
    assert(!/\bstyle\s*=/i.test(svg), `Forbidden inline style= attribute found inside <svg> for ${iso}`);
    assert(!/<clipPath\b|url\(#/i.test(svg), `Forbidden <clipPath>/url(#) found in ${iso} (unsafe under <base href>)`);
    assert(!/NaN|undefined|Infinity/.test(svg), `Invalid numeric coordinate found in ${iso}`);
    const strokedTagsWithoutFill = (svg.match(/<[^>]+>/g) || []).filter(tag => /\bstroke=/.test(tag) && !/\bfill=/.test(tag));
    assert.strictEqual(strokedTagsWithoutFill.length, 0, `Stroked SVG tag missing explicit fill= in ${iso}: ${strokedTagsWithoutFill.join(', ')}`);
  }

  // Verify specific geometric accuracy regressions (MY 8-stripe canton, BA full-height triangle, SA left-pointing sword)
  assert(T.renderCountryFlagSvg('MY').includes('width="11.8" height="9.15"'), 'MY canton must span 8 stripes (height 9.15) cleanly');
  assert(T.renderCountryFlagSvg('BA').includes('18.6,16'), 'BA yellow triangle must extend full height to y=16');
  assert(T.renderCountryFlagSvg('SA').includes('M17.6,10.9 H6.6'), 'SA sword must point left toward the hoist');

  // Hero flags must each produce distinctive vector markup (not fallback text badges)
  const heroCodes = ['US', 'TW', 'SG', 'JP', 'GB', 'KR', 'CN', 'HK', 'CA', 'AU', 'NZ', 'EU', 'DE', 'FR', 'NL', 'IT', 'ES', 'PT', 'CH', 'SE', 'NO', 'FI', 'DK', 'IS', 'PL', 'UA', 'RU', 'GR', 'TR', 'IL', 'AE', 'SA', 'QA', 'IN', 'BR', 'MX', 'AR', 'CL', 'ZA', 'MY', 'TH', 'VN', 'PH', 'ID', 'MO'];
  const heroSvgs = new Set();
  for (const hc of heroCodes) {
    const svg = T.renderCountryFlagSvg(hc, { width: 22, height: 15, className: 'ls-flag-svg ls-flag-lg' });
    assert(!svg.includes('<text '), `Hero flag ${hc} must render true vector art, not fallback text`);
    assert(svg.includes('width="22" height="15"'), `Hero flag ${hc} must honor custom width/height`);
    heroSvgs.add(svg.replace(`aria-label="${hc}"`, ''));
  }
  assert.strictEqual(heroSvgs.size, heroCodes.length, 'All 45 hero flags must have distinct vector geometry');

  // UK alias must render Union Jack identically to GB (apart from aria-label)
  assert.strictEqual(
    T.renderCountryFlagSvg('uk').replace('aria-label="UK"', 'aria-label="GB"'),
    T.renderCountryFlagSvg('GB'),
    'UK alias must render Union Jack identically to GB'
  );

  // Unmapped valid 2-letter ISO code must render deterministic full-color SVG badge with zero style=
  const fallbackXx1 = T.renderCountryFlagSvg('xx');
  const fallbackXx2 = T.renderCountryFlagSvg('XX');
  assert.strictEqual(fallbackXx1, fallbackXx2, 'Unmapped ISO fallback must be deterministic');
  assert(fallbackXx1.includes('>XX</text>') && !/\bstyle\s*=/i.test(fallbackXx1), 'Unmapped ISO fallback must render clean XX SVG text badge without inline style=');

  // Malicious / invalid inputs must safely render Globe SVG with zero XSS / unescaped characters
  const badInputs = ['', null, undefined, '123', '<script>alert(1)</script>', 'US" onload="alert(1)'];
  for (const bad of badInputs) {
    const globeSvg = T.renderCountryFlagSvg(bad, { className: 'ls-flag-svg" onclick="alert(1)' });
    assert(globeSvg.includes('aria-label="Global"'), `Invalid code ${String(bad)} must render Globe SVG`);
    assert(!globeSvg.includes('<script') && !globeSvg.includes('onload=') && !globeSvg.includes('onclick='), `XSS leaked into SVG for input ${String(bad)}`);
    assert(!/\bstyle\s*=/i.test(globeSvg), 'Globe SVG must contain zero inline style=');
  }

  // Verify badge & HTML War-Room escape XSS payloads completely and embed inline SVG flags (including ping === 0)
  const xssBadge = createMockEl('span');
  T.config.badgeCity = true;
  T.config.badgePing = true;
  T.updateBadgeContent(xssBadge, {
    ip: '1.2.3.4',
    code: 'us',
    rawCountry: 'United States',
    city: '<img src=x onerror=alert(1)>',
    provider: { name: 'Cloud<script>evil()</script>', icon: '☁️' },
    ping: 0
  }, { isHttp: true });
  assert(!xssBadge.innerHTML.includes('<img '), 'Badge must escape XSS payloads and use zero external flag <img>');
  assert(!xssBadge.innerHTML.includes('<script>'), 'Badge must escape provider XSS');
  assert(xssBadge.innerHTML.includes('<svg class="ls-flag-svg"') && xssBadge.innerHTML.includes('aria-label="US"'), 'Badge must render crisp inline SVG vector flag');
  assert(xssBadge.innerHTML.includes('0ms'), 'Badge must render 0ms latency instead of omitting zero ping');
  assert(xssBadge.innerHTML.includes('ls-http-warn'), 'Unencrypted HTTP badge must display subtle HTTP warning indicator');
  assert(!xssBadge.innerHTML.includes('🇺🇸'), 'Badge must use inline SVG vector flag instead of Windows-broken emoji');
  T.config.badgeCity = false;
  T.config.badgePing = false;

  // HTML War-Room XSS + zero A-Ads + zero whois365 + zero flagcdn + inline SVG flags check
  T.domainCache.set('xss.example.test', {
    domain: 'xss.example.test',
    rootDomain: 'example.test',
    ip: '203.0.113.9',
    code: 'de',
    rawCountry: 'Germany',
    city: 'Berlin',
    isp: 'EvilISP"><script>alert(1)</script>',
    provider: { name: 'Hetzner', icon: '🛡️' },
    shodan: { ports: [22, 443], vulns: ['CVE-2024-9999'], tags: [], hostnames: [], notFound: false }
  });
  sandbox.__mockPageAnchors.length = 0;
  sandbox.__mockPageAnchors.push({ href: 'https://xss.example.test/p?x=<script>', dataset: {} });
  const { reportHtml } = T.buildHtmlWarRoomReport();
  assert(!reportHtml.includes('<script>alert(1)</script>'), 'HTML War-Room must escape ISP XSS');
  assert(!reportHtml.includes('ad.a-ads.com'), 'HTML War-Room must contain zero A-Ads iframes');
  assert(!reportHtml.includes('whois365.com'), 'HTML War-Room must not link to dead whois365.com');
  assert(!reportHtml.includes('flagcdn.com'), 'HTML War-Room must not use external flagcdn.com images');
  assert(reportHtml.includes('https://who.is/whois/example.test'), 'HTML War-Room must link to who.is');
  assert(reportHtml.includes('https://bgp.he.net/ip/203.0.113.9'), 'HTML War-Room must link to bgp.he.net');
  assert(reportHtml.includes('https://www.shodan.io/host/203.0.113.9'), 'HTML War-Room must link to shodan.io/host/');
  assert(reportHtml.includes('<svg class="ls-flag-svg ls-flag-md"') && reportHtml.includes('aria-label="DE"'), 'HTML War-Room must embed offline inline SVG vector flags');
  console.log(`✓ 100% XSS escaping, ${builderKeys.length} custom SVG flags (${T.SUPPORTED_FLAG_CODES.length} total ISO codes), zero inline style=, and pure HTML War-Room verified.`);

  console.log('=== [7/12] Testing Shodan InternetDB Integration & Hover Card Race Condition Guard (P1 #6, P1 #8) ===');
  // Private IP skips Shodan network request
  sandbox.__xhrLog.length = 0;
  const privShodan = await T.fetchShodanInternetDB('192.168.1.1');
  assert.strictEqual(sandbox.__xhrLog.length, 0, 'Private IP must NOT query internetdb.shodan.io');
  assert.strictEqual(privShodan.notFound, true);

  // Live mock Shodan 200 + caching + 404 handling
  xhrResponder = (opts) => {
    Promise.resolve().then(() => {
      if (opts.url.includes('internetdb.shodan.io/198.51.100.10')) {
        opts.onload({
          status: 200,
          responseText: JSON.stringify({
            ip: '198.51.100.10',
            ports: [443, 80, 22],
            vulns: ['CVE-2023-44487', 'CVE-2024-6387'],
            tags: ['cloud'],
            hostnames: ['app.example.net']
          })
        });
      } else if (opts.url.includes('internetdb.shodan.io/198.51.100.99')) {
        opts.onload({ status: 404, responseText: '{"detail":"No information available"}' });
      }
    });
    return { abort: () => {} };
  };
  const shOk = await T.fetchShodanInternetDB('198.51.100.10');
  assert.deepStrictEqual(Array.from(shOk.ports), [22, 80, 443], 'Shodan ports must be sorted ascending');
  assert.deepStrictEqual(Array.from(shOk.vulns), ['CVE-2023-44487', 'CVE-2024-6387']);
  assert.strictEqual(sandbox.__xhrLog[0].anonymous, true, 'Shodan request must set anonymous: true');
  const shCached = await T.fetchShodanInternetDB('198.51.100.10');
  assert.strictEqual(shCached, shOk, 'Repeated Shodan lookup must hit cache');
  const sh404 = await T.fetchShodanInternetDB('198.51.100.99');
  assert.strictEqual(sh404.notFound, true, 'Shodan HTTP 404 must be cached gracefully');

  // Race Condition Guard: Slow Link A followed by Fast Link B MUST display Link B!
  let resolveSlowDns = null;
  xhrResponder = (opts) => {
    if (opts.url.includes('slow-a.example.org')) {
      resolveSlowDns = () => opts.onload({ responseText: JSON.stringify({ Answer: [{ type: 1, data: '203.0.113.1' }] }) });
    } else if (opts.url.includes('fast-b.example.org')) {
      Promise.resolve().then(() => opts.onload({ responseText: JSON.stringify({ Answer: [{ type: 1, data: '203.0.113.2' }] }) }));
    } else if (opts.url.includes('ipwho.is/203.0.113.1')) {
      Promise.resolve().then(() => opts.onload({ responseText: JSON.stringify({ success: true, country_code: 'FR', country: 'France', city: 'Paris', connection: { isp: 'OVH', asn: 16276 } }) }));
    } else if (opts.url.includes('ipwho.is/203.0.113.2')) {
      Promise.resolve().then(() => opts.onload({ responseText: JSON.stringify({ success: true, country_code: 'JP', country: 'Japan', city: 'Tokyo', connection: { isp: 'Cloudflare', asn: 13335 } }) }));
    } else if (opts.url.includes('internetdb.shodan.io')) {
      Promise.resolve().then(() => opts.onload({ status: 404, responseText: '{}' }));
    }
    return { abort: () => {} };
  };
  const linkA = Object.assign(createMockEl('a'), { href: 'https://slow-a.example.org/page' });
  const linkB = Object.assign(createMockEl('a'), { href: 'https://fast-b.example.org/page' });
  const pA = T.showHoverCard(100, 100, linkA, false);
  await new Promise(r => setTimeout(r, 10));
  const pB = T.showHoverCard(120, 120, linkB, false);
  await pB;
  assert(T.card.innerHTML.includes('fast-b.example.org'), 'Card should render fast Link B');
  assert(resolveSlowDns, 'Slow DNS handle must be captured');
  resolveSlowDns();
  await pA;
  await new Promise(r => setTimeout(r, 20));
  assert(T.card.innerHTML.includes('fast-b.example.org') && !T.card.innerHTML.includes('slow-a.example.org'), 'Late Link A resolution MUST NOT overwrite fast Link B hover card!');
  console.log('✓ Shodan InternetDB caching/404 handling & hoverRequestSeq async race condition guard verified.');

  console.log('=== [8/12] Testing Regionalized E-Commerce Lookup, 34 Cloud Providers & Batched Translate (P2 #12) ===');
  // Regionalized E-Commerce
  const twShopee = T.resolveContextualUtility('shopee.tw', 'https://shopee.tw/product/1/2', 'zh-TW');
  assert(twShopee.btnUrl.includes('biggo.com.tw'), `zh-TW user on shopee.tw should route to biggo.com.tw, got ${twShopee.btnUrl}`);
  const hkEcom = T.resolveContextualUtility('momoshop.com.tw', 'https://www.momoshop.com.tw/goods/123', 'zh-HK');
  assert(hkEcom.btnUrl.includes('biggo.com.tw'), `zh-HK user should route to biggo.com.tw, got ${hkEcom.btnUrl}`);
  const enEcom = T.resolveContextualUtility('bestbuy.com', 'https://www.bestbuy.com/site/123', 'en');
  assert(!enEcom.btnUrl.includes('biggo.com.tw') && enEcom.btnUrl.includes('pricespy.co.uk'), `Global/en user must NOT route to biggo.com.tw, got ${enEcom.btnUrl}`);
  const amzUtil = T.resolveContextualUtility('www.amazon.com', 'https://www.amazon.com/dp/B08N5WRWNW', 'zh-TW');
  assert(amzUtil.btnUrl.includes('camelcamelcamel.com'), `Amazon must route to camelcamelcamel.com, got ${amzUtil.btnUrl}`);
  const steamUtil = T.resolveContextualUtility('store.steampowered.com', 'https://store.steampowered.com/app/1091500/Cyberpunk_2077/', 'en');
  assert.strictEqual(steamUtil.btnUrl, 'https://steamdb.info/app/1091500/', `Steam app URL must route directly to SteamDB app page, got ${steamUtil.btnUrl}`);
  const genUtil = T.resolveContextualUtility('independent-startup.io', 'https://independent-startup.io/', 'en');
  assert(genUtil.btnUrl.includes('lookup.icann.org'), `General domain should route to ICANN Lookup, got ${genUtil.btnUrl}`);

  // All 34 Cloud providers mapped cleanly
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
    assert(detected && detected.name === expectedName, `Cloud detection failed for "${sampleStr}"`);
    assert(T.CLOUD_PROVIDER_LINKS[expectedName], `Missing CLOUD_PROVIDER_LINKS for ${expectedName}`);
  }

  // Batched Translate Chunks MUST all be < 1,800 encoded chars
  const chunks = T.chunkTranslationEntries(Object.entries(T.I18N_BASE['en']), 1750);
  assert(chunks.length >= 2, `Expected multiple translation chunks for full dictionary, got ${chunks.length}`);
  let totalKeys = 0;
  for (const ch of chunks) {
    const encLen = encodeURIComponent(ch.text).length;
    assert(encLen < 1800, `Translation chunk exceeded 1,800 encoded chars: ${encLen}`);
    totalKeys += ch.keys.length;
  }
  assert.strictEqual(totalKeys, Object.keys(T.I18N_BASE['en']).length, 'All i18n keys must be covered across chunks');
  console.log(`✓ Regionalized e-commerce, all 34 cloud providers & batched translation (${chunks.length} chunks, all <1800 chars) verified.`);

  console.log('=== [9/12] Testing Language List Memoization & Draft Settings Preview Revert (P1 #11) ===');
  const langList1 = T.buildFullLanguageList('en');
  const langList2 = T.buildFullLanguageList('en');
  assert.strictEqual(langList1, langList2, 'buildFullLanguageList() must return memoized array reference for same UI language');
  assert.strictEqual(langList1.length, 197, 'Language list must contain auto + 196 languages');

  const origTheme = T.config.uiTheme;
  const origAccent = T.config.accentColor;
  T.renderSettingsDrawer();
  assert(!T.drawer.innerHTML.includes('v2.3.0') && !T.drawer.innerHTML.includes('v2.2.1') && !T.drawer.innerHTML.includes('v2.2.0') && !T.drawer.innerHTML.includes('v2.1.1') && !T.drawer.innerHTML.includes('v2.1.0') && !T.drawer.innerHTML.includes('v2.0.0') && !T.drawer.innerHTML.includes('v1.0.0'), 'Drawer UI must display zero version strings');
  assert(!T.drawer.innerHTML.includes('ad.a-ads.com') && !T.drawer.innerHTML.includes('$200 Cloud Credit'), 'Drawer must contain zero ads or affiliate promos');
  assert(T.drawer.innerHTML.includes('<svg class="ls-flag-svg ls-flag-sm"') && !T.drawer.innerHTML.includes('🇹🇼'), 'Drawer quick-language buttons must use inline SVG vector flags');
  assert(T.drawer.innerHTML.includes(T.PRODUCT_LINKS.extensionWaitlist), 'Drawer must include Native Extension waitlist link');
  T.closeSettingsDrawer(true);
  assert.strictEqual(T.config.uiTheme, origTheme, 'Closing settings without Save must keep config.uiTheme unchanged');
  assert.strictEqual(T.config.accentColor, origAccent, 'Closing settings without Save must keep config.accentColor unchanged');
  console.log('✓ Language list memoization, pure settings drawer & draft config revert verified.');

  console.log('=== [10/12] Testing document.body === null & Raw XML/JSON Document Guard (P2 #13) ===');
  const xmlSandbox = createSandbox({ docBody: null, contentType: 'application/xml' });
  vm.createContext(xmlSandbox);
  vm.runInContext(instrumentedCode, xmlSandbox);
  assert.strictEqual(xmlSandbox.__LS_TEST__, undefined, 'Script must early-return cleanly when document.body === null');
  assert.strictEqual(xmlSandbox.__observerStarted, false, 'MutationObserver must NOT start on document.body === null');

  const jsonSandbox = createSandbox({ docBody: createMockEl('body'), contentType: 'application/json' });
  vm.createContext(jsonSandbox);
  vm.runInContext(instrumentedCode, jsonSandbox);
  assert.strictEqual(jsonSandbox.__LS_TEST__, undefined, 'Script must early-return cleanly on application/json documents');
  console.log('✓ document.body === null (XML/SVG) & raw JSON early-return guard verified.');

  console.log('=== [11/12] Testing Markdown Security Review Card PLG Output (P2 #14) ===');
  const mdCard = T.buildMarkdownSecurityCard(
    {
      domain: 'api.example.com',
      rootDomain: 'example.com',
      ip: '198.51.100.10',
      code: 'us',
      rawCountry: 'United States',
      city: 'San Francisco',
      isp: 'Cloudflare, Inc. (AS13335)',
      provider: { name: 'Cloudflare', icon: '🟧' },
      isPhish: false
    },
    {
      finalUrl: 'https://api.example.com/v1/login',
      cleanUrl: 'https://api.example.com/v1/login',
      hops: ['t.co', 'api.example.com'],
      strippedCount: 2
    },
    {
      ports: [22, 80, 443],
      vulns: ['CVE-2023-44487', 'CVE-2024-6387'],
      tags: ['cloud'],
      hostnames: [],
      notFound: false
    }
  );
  assert(mdCard.includes('### 🔍 LinkScope Security Review — `api.example.com`'), 'Markdown card header missing');
  assert(mdCard.includes('`198.51.100.10`') && mdCard.includes('🇺🇸'), 'Markdown card must include IP and flag emoji');
  assert(mdCard.includes('Cloudflare') && mdCard.includes('AS13335'), 'Markdown card must include Cloud/ASN');
  assert(mdCard.includes('`22, 80, 443`') && mdCard.includes('2 CVEs') && mdCard.includes('CVE-2023-44487'), 'Markdown card must include Shodan ports & CVEs');
  assert(mdCard.includes('`t.co` → `api.example.com`') && mdCard.includes('2 trackers stripped'), 'Markdown card must include redirect hops & tracker count');
  assert(mdCard.includes('🔒 HTTPS'), 'Markdown card must include HTTPS status');
  assert(mdCard.includes('https://who.is/whois/example.com') && mdCard.includes('https://bgp.he.net/ip/198.51.100.10') && mdCard.includes('https://www.shodan.io/host/198.51.100.10'), 'Markdown card must include valid audit links');
  assert(mdCard.includes('Inspected with [LinkScope](https://greasyfork.org/en/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector)'), 'Markdown card must include subtle LinkScope PLG attribution link');
  console.log('✓ Markdown Security Review Card PLG formatting verified.');

  console.log('=== [12/12] Testing Edge-Case Hardening Regressions (Shodan 429/500, Missing IP MD, SPA Reuse, Stale Badge Guard, Partial Translate) ===');
  // 12a. Shodan HTTP 429 / 500 MUST return null and MUST NOT poison shodanCache or domainCache
  T.domainCache.set('ratelimit.example.test', { domain: 'ratelimit.example.test', ip: '198.51.100.42', code: 'us', shodan: null });
  let shodan429Attempts = 0;
  xhrResponder = (opts) => {
    Promise.resolve().then(() => {
      if (opts.url.includes('internetdb.shodan.io/198.51.100.42')) {
        shodan429Attempts++;
        if (shodan429Attempts === 1) {
          opts.onload({ status: 429, responseText: '{"detail":"Rate limit exceeded"}' });
        } else {
          opts.onload({ status: 200, responseText: JSON.stringify({ ip: '198.51.100.42', ports: [443], vulns: [], tags: [], hostnames: [] }) });
        }
      } else if (opts.url.includes('internetdb.shodan.io/198.51.100.50')) {
        opts.onload({ status: 500, responseText: '{"detail":"Internal Server Error"}' });
      }
    });
    return { abort: () => {} };
  };
  const sh429 = await T.fetchShodanInternetDB('198.51.100.42', 'ratelimit.example.test');
  assert.strictEqual(sh429, null, 'Shodan HTTP 429 must return null');
  assert.strictEqual(T.shodanCache.has('198.51.100.42'), false, 'Shodan HTTP 429 MUST NOT poison shodanCache');
  assert.strictEqual(T.domainCache.get('ratelimit.example.test').shodan, null, 'Shodan HTTP 429 MUST NOT poison domainCache');
  const sh500 = await T.fetchShodanInternetDB('198.51.100.50');
  assert.strictEqual(sh500, null, 'Shodan HTTP 500 must return null');
  assert.strictEqual(T.shodanCache.has('198.51.100.50'), false, 'Shodan HTTP 500 MUST NOT poison shodanCache');
  // Retry after transient 429 must succeed and populate cache
  const shRetryOk = await T.fetchShodanInternetDB('198.51.100.42', 'ratelimit.example.test');
  assert(shRetryOk && shRetryOk.notFound === false && shRetryOk.ports[0] === 443, 'Shodan lookup after transient 429 must succeed on retry');
  assert.strictEqual(T.shodanCache.has('198.51.100.42'), true, 'Successful Shodan 200 retry must populate cache');

  // 12b. Markdown card with missing IP, fallback resolved.finalDomain, malformed shodan, and uppercase HTTPS://
  const mdMissingIp = T.buildMarkdownSecurityCard(
    { code: 'jp', rawCountry: 'Japan' },
    { finalDomain: 'fallback.example.jp', cleanUrl: 'HTTPS://fallback.example.jp/docs' },
    { ports: null, vulns: 'not-an-array', notFound: false }
  );
  assert(mdMissingIp.includes('🔒 HTTPS'), 'Uppercase HTTPS:// must be recognized as HTTPS');
  assert(mdMissingIp.includes('https://www.virustotal.com/gui/domain/fallback.example.jp'), 'VirusTotal URL must fallback to resolved.finalDomain');
  assert(mdMissingIp.includes('https://who.is/whois/example.jp'), 'Whois URL must derive root domain from fallback domain');
  assert(!mdMissingIp.includes('[BGP/IP]'), 'Missing IP must omit broken [BGP/IP] link');
  assert(!mdMissingIp.includes('[Shodan]'), 'Missing IP must omit broken [Shodan] link');
  assert(mdMissingIp.includes('No exposed services indexed'), 'Malformed non-array Shodan fields must be guarded safely');

  // Completely empty inputs must not throw or emit broken Quick Audit links
  const mdEmpty = T.buildMarkdownSecurityCard({}, {}, null);
  assert(!mdEmpty.includes('Quick Audit'), 'Empty domain & IP must omit empty Quick Audit line');

  // renderShodanSectionHtml defensive array guard & missing IP guard
  const shodanHtmlMalformed = T.renderShodanSectionHtml({ ports: null, vulns: null, notFound: false }, '');
  assert(shodanHtmlMalformed.includes('No exposed services indexed'), 'renderShodanSectionHtml must handle non-array ports/vulns');
  const shodanHtmlNoIp = T.renderShodanSectionHtml({ ports: [443], vulns: ['CVE-2024-0001'], notFound: false }, '');
  assert(!shodanHtmlNoIp.includes('shodan.io/host/"'), 'renderShodanSectionHtml must not emit broken trailing-slash Shodan URL when IP is missing');

  // 12c. getLinkHref(el) SPA element reuse edge case
  const spaLink = Object.assign(createMockEl('a'), { href: 'https://www.google.com/url?q=https%3A%2F%2Falpha.example.com%2Fpost' });
  T.sanitizeLinkSync(spaLink);
  assert.strictEqual(spaLink.href, 'https://alpha.example.com/post', 'Initial Google redirect must rewrite to clean URL');
  assert.strictEqual(T.getLinkHref(spaLink), 'https://www.google.com/url?q=https%3A%2F%2Falpha.example.com%2Fpost', 'Unmutated rewritten link must return original href');
  // SPA reuses DOM <a> node and assigns a completely new href
  spaLink.href = 'https://beta.example.org/new-route?utm_source=spa';
  assert.strictEqual(T.getLinkHref(spaLink), 'https://beta.example.org/new-route?utm_source=spa', 'SPA-mutated href must clear stale dataset and return current href');
  assert.strictEqual(spaLink.dataset.lsOrigHref, undefined, 'Stale lsOrigHref must be cleared on SPA href mutation');
  assert.strictEqual(spaLink.dataset.lsCleanHref, undefined, 'Stale lsCleanHref must be cleared on SPA href mutation');
  T.sanitizeLinkSync(spaLink);
  assert.strictEqual(spaLink.href, 'https://beta.example.org/new-route', 'Re-sanitizing SPA-reused link must clean new route instead of reverting to old alpha URL');

  // 12d. processSingleLinkBadge async stale-mount guard
  let resolveStaleDns = null;
  xhrResponder = (opts) => {
    if (opts.url.includes('stale-badge.example.org')) {
      resolveStaleDns = () => opts.onload({ responseText: JSON.stringify({ Answer: [{ type: 1, data: '203.0.113.55' }] }) });
    } else if (opts.url.includes('ipwho.is/203.0.113.55')) {
      Promise.resolve().then(() => opts.onload({ responseText: JSON.stringify({ success: true, country_code: 'DE', country: 'Germany', city: 'Berlin', connection: { isp: 'Hetzner', asn: 24940 } }) }));
    }
    return { abort: () => {} };
  };
  let mountedCount = 0;
  const staleLink = Object.assign(createMockEl('a'), {
    href: 'https://stale-badge.example.org/item',
    innerText: 'Stale Badge Link',
    offsetWidth: 160,
    querySelector: () => null,
    after: () => { mountedCount++; },
    before: () => { mountedCount++; }
  });
  const stalePromise = T.processSingleLinkBadge(staleLink);
  await new Promise(r => setTimeout(r, 10));
  // Disconnect link while DNS is still in flight
  staleLink.isConnected = false;
  assert(resolveStaleDns, 'Stale DNS handle must be captured');
  resolveStaleDns();
  await stalePromise;
  assert.strictEqual(mountedCount, 0, 'Disconnected link MUST NOT mount a zombie badge after async resolution');

  // Duplicate badge prevention when link already has a connected _lsBadge
  let dupMountCount = 0;
  const dupLink = Object.assign(createMockEl('a'), {
    href: 'https://stale-badge.example.org/dup',
    innerText: 'Dup Link',
    offsetWidth: 160,
    querySelector: () => null,
    after: () => { dupMountCount++; },
    before: () => { dupMountCount++; }
  });
  dupLink._lsBadge = Object.assign(createMockEl('span'), { isConnected: true });
  await T.processSingleLinkBadge(dupLink);
  assert.strictEqual(dupMountCount, 0, 'Link with existing connected _lsBadge MUST NOT mount a duplicate badge');

  // Disabling badgeEnabled mid-flight MUST NOT mount badge
  let disabledMountCount = 0;
  const disabledLink = Object.assign(createMockEl('a'), {
    href: 'https://stale-badge.example.org/off',
    innerText: 'Disabled Midflight',
    offsetWidth: 160,
    querySelector: () => null,
    after: () => { disabledMountCount++; }
  });
  T.domainCache.delete('stale-badge.example.org');
  let resolveOffDns = null;
  xhrResponder = (opts) => {
    if (opts.url.includes('stale-badge.example.org')) {
      resolveOffDns = () => opts.onload({ responseText: JSON.stringify({ Answer: [{ type: 1, data: '203.0.113.55' }] }) });
    } else if (opts.url.includes('ipwho.is/203.0.113.55')) {
      Promise.resolve().then(() => opts.onload({ responseText: JSON.stringify({ success: true, country_code: 'DE', country: 'Germany', city: 'Berlin', connection: { isp: 'Hetzner', asn: 24940 } }) }));
    }
    return { abort: () => {} };
  };
  const offPromise = T.processSingleLinkBadge(disabledLink);
  await new Promise(r => setTimeout(r, 10));
  T.config.badgeEnabled = false;
  resolveOffDns();
  await offPromise;
  assert.strictEqual(disabledMountCount, 0, 'Disabling badgeEnabled mid-flight MUST bail out before mounting badge');
  T.config.badgeEnabled = true;

  // 12e. Partial translation chunk failure MUST NOT poison persistent dynamicI18nCache
  delete gmStorage['linkscope_i18n_cache_v1'];
  let trCallIdx = 0;
  xhrResponder = (opts) => {
    if (opts.url.includes('translate.googleapis.com')) {
      trCallIdx++;
      const qVal = new URL(opts.url).searchParams.get('q') || '';
      Promise.resolve().then(() => {
        if (trCallIdx === 1) {
          const translated = qVal.split('\n').map(line => `[de] ${line}`).join('\n');
          opts.onload({ status: 200, responseText: JSON.stringify([[[translated]]]) });
        } else {
          // Chunk 2 fails with HTTP 429 rate limit
          opts.onload({ status: 429, responseText: 'Too Many Requests' });
        }
      });
    }
    return { abort: () => {} };
  };
  const partialDict = await T.getTranslatedUI('de');
  assert(partialDict.tabGeneral.startsWith('[de] '), 'First succeeded chunk should still return best-effort translation for current session');
  assert.strictEqual(T.dynamicI18nCache['de'], undefined, 'Partial translation failure MUST NOT persist into dynamicI18nCache');
  assert.strictEqual(gmStorage['linkscope_i18n_cache_v1'], undefined, 'Partial translation failure MUST NOT persist to GM_setValue');

  // Now when all chunks succeed with HTTP 200, it MUST persist and serve from cache on next call
  sandbox.__xhrLog.length = 0;
  xhrResponder = (opts) => {
    if (opts.url.includes('translate.googleapis.com')) {
      const qVal = new URL(opts.url).searchParams.get('q') || '';
      const translated = qVal.split('\n').map(line => `[de] ${line}`).join('\n');
      Promise.resolve().then(() => {
        opts.onload({ status: 200, responseText: JSON.stringify([[[translated]]]) });
      });
    }
    return { abort: () => {} };
  };
  const fullDict = await T.getTranslatedUI('de');
  assert(fullDict.saveBtn.startsWith('[de] '), 'All chunks succeeding must translate every key');
  assert(T.dynamicI18nCache['de'] && gmStorage['linkscope_i18n_cache_v1'] && gmStorage['linkscope_i18n_cache_v1']['de'], 'Full translation success must persist to dynamicI18nCache & GM_setValue');
  const xhrCountAfterFull = sandbox.__xhrLog.length;
  const cachedDict = await T.getTranslatedUI('de');
  assert.strictEqual(sandbox.__xhrLog.length, xhrCountAfterFull, 'Subsequent getTranslatedUI("de") must hit persistent cache with zero XHR');
  assert.strictEqual(cachedDict, T.dynamicI18nCache['de']);

  // 12f. HTTP status: 0 rejection & mismatched translation line-count non-poisoning
  xhrResponder = (opts) => {
    Promise.resolve().then(() => {
      if (opts.url.includes('translate.googleapis.com')) {
        opts.onload({ status: 0, responseText: JSON.stringify([[['Blocked']]]) });
      } else if (opts.url.includes('rdap.arin.net')) {
        opts.onload({ status: 0, responseText: JSON.stringify({ name: 'FAKE' }) });
      }
    });
    return { abort: () => {} };
  };
  assert.strictEqual(await T.translateChunkRequest('fr', 'Display'), null, 'translateChunkRequest must reject HTTP status 0');
  assert.strictEqual(await T.fetchLiveRDAP('198.51.100.71'), null, 'fetchLiveRDAP must reject HTTP status 0');

  xhrResponder = (opts) => {
    if (opts.url.includes('translate.googleapis.com')) {
      Promise.resolve().then(() => {
        // Return only 1 line when chunk has dozens of keys (simulates newline collapse / captive portal)
        opts.onload({ status: 200, responseText: JSON.stringify([[['Collapsed Single Line']]]) });
      });
    }
    return { abort: () => {} };
  };
  const misalignedDict = await T.getTranslatedUI('it');
  assert.strictEqual(misalignedDict.tabGeneral, T.I18N_BASE['en'].tabGeneral, 'Misaligned translation chunk must NOT shift or corrupt English fallback labels');
  assert.strictEqual(T.dynamicI18nCache['it'], undefined, 'Misaligned translation chunk MUST NOT persist into dynamicI18nCache');

  // 12g. Shortener probe error/timeout non-poisoning, synchronous onreadystatechange TDZ safety, meta-refresh &amp; decode
  let bitlyRetryCount = 0;
  xhrResponder = (opts) => {
    if (opts.url.includes('bit.ly/flaky-retry')) {
      bitlyRetryCount++;
      if (bitlyRetryCount === 1) {
        Promise.resolve().then(() => opts.onerror());
      } else {
        // Synchronously fire onreadystatechange to verify no TDZ ReferenceError on req.abort()
        opts.onreadystatechange({ readyState: 2, finalUrl: 'https://www.google.com/url?q=https%3A%2F%2Ffinal.example.org%2Fok%3Futm_source%3Dbitly' });
      }
    }
    return { abort: () => {} };
  };
  const flakyFail = await T.resolveFinalUrl('https://bit.ly/flaky-retry', null, { allowNetworkProbe: true });
  assert.strictEqual(flakyFail.unprobedShortener, true, 'Failed shortener probe must remain unprobed so retries are allowed');
  const flakyOk = await T.resolveFinalUrl('https://bit.ly/flaky-retry', null, { allowNetworkProbe: true });
  assert.strictEqual(flakyOk.finalUrl, 'https://final.example.org/ok', 'Retry after failed shortener probe must succeed and unwrap multi-hop redirect');
  assert.strictEqual(flakyOk.unprobedShortener, false);
  assert.strictEqual(
    T.extractHtmlRedirect('<meta http-equiv="refresh" content="0;url=https://example.org/p?a=1&amp;b=2">'),
    'https://example.org/p?a=1&b=2',
    'extractHtmlRedirect must decode &amp; entities in meta-refresh URLs'
  );

  // 12h. Settings toggle link restoration: disabling stripTrackers / rewriteLinks / blacklisting restores lsOrigHref & clears lsCleanHref
  const toggleLink = Object.assign(createMockEl('a'), { href: 'https://track.example.org/page?utm_source=x&id=7' });
  T.sanitizeLinkSync(toggleLink);
  assert.strictEqual(toggleLink.href, 'https://track.example.org/page?id=7', 'Tracker must be stripped initially');
  assert.strictEqual(toggleLink.dataset.lsCleanHref, 'https://track.example.org/page?id=7');

  T.config.stripTrackers = false;
  T.sanitizeLinkSync(toggleLink);
  assert.strictEqual(toggleLink.href, 'https://track.example.org/page?utm_source=x&id=7', 'Disabling stripTrackers must restore original href');
  assert.strictEqual(toggleLink.dataset.lsCleanHref, undefined, 'Disabling stripTrackers must clear stale lsCleanHref');

  // unwrapRedirects=false with rewriteLinks=true & stripTrackers=true must still strip trackers on direct links
  T.config.stripTrackers = true;
  T.config.unwrapRedirects = false;
  T.sanitizeLinkSync(toggleLink);
  assert.strictEqual(toggleLink.href, 'https://track.example.org/page?id=7', 'Tracker stripping must still work when unwrapRedirects=false and rewriteLinks=true');
  T.config.unwrapRedirects = true;

  // Blacklisting domain must restore original href
  const prevBlack = T.config.blacklist;
  T.config.blacklist = 'track.example.org';
  T.sanitizeLinkSync(toggleLink);
  assert.strictEqual(toggleLink.href, 'https://track.example.org/page?utm_source=x&id=7', 'Blacklisting domain must restore original href');
  assert.strictEqual(toggleLink.dataset.lsCleanHref, undefined, 'Blacklisting domain must clear lsCleanHref');
  T.config.blacklist = prevBlack;

  // 12i. Markdown card empty-URL consistency (no false HTTP label), IPv6 literal DNS/private checks, normalizeConfig guards & RSS/JSON doc guard
  assert(!mdEmpty.includes('🔓 HTTP'), 'Empty destination URL in Markdown card must NOT falsely print (🔓 HTTP)');
  const mdParen = T.buildMarkdownSecurityCard({ domain: 'a(b).example.com', rootDomain: 'example.com', ip: '1.1.1.1', code: 'us' }, { cleanUrl: 'https://a(b).example.com/' }, null);
  assert(mdParen.includes('a%28b%29.example.com'), 'Markdown audit links must escape parentheses');

  sandbox.__xhrLog.length = 0;
  const ipv6Dns = await T.resolveDNS('[2606:4700:4700::1111]');
  assert.strictEqual(ipv6Dns.ip, '2606:4700:4700::1111', 'IPv6 literal hostname must resolve locally without DoH query');
  assert.strictEqual(sandbox.__xhrLog.length, 0, 'IPv6 literal must fire zero DoH XHR');
  assert.strictEqual(T.isPrivateOrLocalIp('[::1]'), true);
  assert.strictEqual(T.isPrivateOrLocalIp('::ffff:127.0.0.1'), true);
  assert.strictEqual(T.isPrivateOrLocalIp('2606:4700:4700::1111'), false);

  const normCorrupt = T.normalizeConfig({ badgeEnabled: false, hoverMode: 'badge_only', blacklist: ['not-a-string'], dohProvider: 'quad9', accentColor: 'javascript:alert(1)' });
  assert.strictEqual(normCorrupt.hoverMode, 'always', 'normalizeConfig must resolve badgeEnabled=false + hoverMode=badge_only deadlock');
  assert.strictEqual(normCorrupt.dohProvider, 'dohpub');
  assert.strictEqual(typeof normCorrupt.blacklist, 'string');
  assert.strictEqual(normCorrupt.accentColor, '#3b82f6');

  const rssSandbox = createSandbox({ docBody: createMockEl('body'), contentType: 'application/rss+xml' });
  vm.createContext(rssSandbox);
  vm.runInContext(instrumentedCode, rssSandbox);
  assert.strictEqual(rssSandbox.__LS_TEST__, undefined, 'Script must early-return on application/rss+xml');

  console.log('✓ All edge-case hardening regressions (Shodan 429/500, missing IP MD, SPA reuse, stale badge guard, partial/misaligned translate, shortener error retry, settings link restoration, IPv6 literal, normalizeConfig) verified.');

  console.log('=== [13/13] Testing Kinetic Adaptive Morphing Badge Engine (Normal <-> Expanded, Triggers, Animations, Presets) ===');
  const normMorph = T.normalizeConfig({ badgeMorphTrigger: 'invalid_trig', badgeMorphAnim: 'bad_anim', badgeMorphStyle: 'bad_style' });
  assert.strictEqual(normMorph.badgeMorphTrigger, 'hover_badge', 'Invalid morph trigger must fallback to hover_badge');
  assert.strictEqual(normMorph.badgeMorphAnim, 'glide', 'Invalid morph anim must fallback to glide');
  assert.strictEqual(normMorph.badgeMorphStyle, 'aurora', 'Invalid morph style must fallback to aurora');

  const swapPlan = T.computeBadgeMorphPlan({
    badgeFlag: true, badgeCountry: true, badgeCity: false, badgeIp: false, badgeCloud: false, badgePing: false,
    badgeExpandFlag: true, badgeExpandCountry: false, badgeExpandCity: false, badgeExpandIp: true, badgeExpandCloud: true, badgeExpandPing: true,
    badgeMorphTrigger: 'hover_link', badgeMorphAnim: 'snap', badgeMorphStyle: 'neon'
  });
  assert.strictEqual(swapPlan.canMorph, true, 'Asymmetric Normal/Expanded sets must allow morphing');
  assert.strictEqual(swapPlan.states.flag, 'shared');
  assert.strictEqual(swapPlan.states.country, 'normal');
  assert.strictEqual(swapPlan.states.ip, 'expand');
  assert.strictEqual(swapPlan.states.cloud, 'expand');
  assert.strictEqual(swapPlan.states.ping, 'expand');

  const swapRendered = T.renderBadgeMorphHtml({
    ip: '104.21.41.121', code: 'us', rawCountry: 'United States', city: 'San Francisco',
    provider: { name: 'Cloudflare', icon: '🟧' }, ping: 42
  }, T.MORPH_PRESETS.cyber_swap);
  assert(swapRendered.html.includes('ls-mtrack-normal') && swapRendered.html.includes('ls-mtrack-expand'), 'Swap preset must emit both normal-collapsing and expand-unfolding tracks');
  assert(swapRendered.html.includes('104.21.41.121') && swapRendered.html.includes('Cloudflare') && swapRendered.html.includes('42ms'), 'Expanded telemetry segments must be present in morph markup');
  assert(swapRendered.html.includes('ls-morph-cue'), 'Morphable badge must render subtle kinetic affordance cue');

  const staticPlan = T.computeBadgeMorphPlan(T.MORPH_PRESETS.classic_static);
  assert.strictEqual(staticPlan.canMorph, false, 'Static preset with trigger=off must have canMorph=false');

  console.log('✓ Kinetic Adaptive Morphing Badge (Normal/Expanded diff, asymmetric swap, presets & normalization) verified.');

  console.log('=== [14/14] Testing v2.3.0 Mutual-DLC Protocol, Translator-Exclusion Shield, GeoIP IP Guard & Editable Alt+S Guard ===');
  // 14a. Translator-Exclusion Shield on badges & CSS
  const shieldBadge = createMockEl('span');
  T.updateBadgeContent(shieldBadge, { ip: '3.169.55.118', code: 'tw', rawCountry: 'Taiwan', city: 'Taipei', provider: { name: 'AWS', icon: '🟨' }, ping: 123 });
  assert.strictEqual(shieldBadge.getAttribute('translate'), 'no', 'UserScript badge must carry translate="no"');
  assert.strictEqual(shieldBadge.getAttribute('data-no-translation'), 'true', 'UserScript badge must carry data-no-translation="true"');
  assert(shieldBadge.classList.contains('notranslate') && shieldBadge.classList.contains('skiptranslate'), 'UserScript badge must include notranslate & skiptranslate');
  assert(shieldBadge.innerHTML.includes('translate="no"'), 'Badge inner segments must carry translate="no"');
  assert(T.badgeStyleEl.textContent.includes('.immersive-translate-target-wrapper'), 'UserScript badge CSS must defensively suppress bilingual translator wrappers');

  // 14b. queryGeoIP() IP-mismatch rejection (prevents requester IP/city from poisoning queried AWS US IP!)
  xhrResponder = (opts) => {
    Promise.resolve().then(() => {
      if (opts.url.includes('ipwho.is/3.169.55.118')) {
        opts.onload({ responseText: JSON.stringify({ success: true, ip: '114.32.10.20', country_code: 'TW', country: 'Taiwan', city: 'Taipei', connection: { isp: 'HiNet', asn: 3462 } }) });
      } else if (opts.url.includes('free.freeipapi.com/api/v1/json/3.169.55.118')) {
        opts.onload({ responseText: JSON.stringify({ ipAddress: '3.169.55.118', countryCode: 'US', countryName: 'United States', cityName: 'Ashburn', asn: '16509', asnOrganization: 'Amazon.com' }) });
      }
    });
    return { abort: () => {} };
  };
  const checkedGeo = await T.queryGeoIP('3.169.55.118');
  assert.strictEqual(checkedGeo.code, 'us', 'UserScript queryGeoIP must reject mismatched ipwho.is IP and fall back to matching freeipapi');
  assert.strictEqual(checkedGeo.city, 'Ashburn');

  // 14c. Editable-field Alt+S guard
  T.closeSettingsDrawer(true);
  T.drawer.style.display = 'none';
  const keydownHandlers = sandbox.__listeners['keydown'] || [];
  let altSPreventedInInput = false;
  for (const fn of keydownHandlers) {
    fn({ altKey: true, ctrlKey: false, metaKey: false, key: 's', target: { tagName: 'INPUT' }, preventDefault: () => { altSPreventedInInput = true; } });
  }
  assert.strictEqual(altSPreventedInInput, false, 'Alt+S inside <input> must NOT intercept keystroke');
  assert.strictEqual(T.drawer.style.display, 'none', 'Alt+S inside <input> must NOT open Settings Drawer');

  // 14d. Capability-Negotiated Mutual-DLC Protocol: Full yield + __LINKSCOPE_USER_DLC_HOOKS__ invocation
  const dlcFullSandbox = createSandbox();
  dlcFullSandbox.document.documentElement.dataset.linkscopeExt = 'active';
  dlcFullSandbox.document.documentElement.dataset.linkscopeExtCaps = 'badges,card,drawer,i18n-196,jit-sanitize,warroom,offline-geoip';
  dlcFullSandbox.document.documentElement.dataset.linkscopeExtVersion = '2.3.0';
  const hookPayloads = [];
  dlcFullSandbox.__LINKSCOPE_USER_DLC_HOOKS__ = [(ctx) => hookPayloads.push(ctx)];
  vm.createContext(dlcFullSandbox);
  vm.runInContext(instrumentedCode, dlcFullSandbox);
  assert.strictEqual(dlcFullSandbox.__LS_TEST__, undefined, 'Full overlapping Extension caps must yield UserScript core cleanly');
  assert.strictEqual(dlcFullSandbox.__LINKSCOPE_DLC_STATUS__?.mode, 'dlc-standby');
  assert.strictEqual(hookPayloads.length, 1, 'User-defined DLC hooks must still be invoked in dlc-standby mode');
  assert(hookPayloads[0].extCaps.includes('i18n-196') && hookPayloads[0].extVersion === '2.3.0');

  // 14e. Partial capability yield (Extension only advertises `badges`, UserScript yields badges while keeping `drawer` active)
  const dlcPartialSandbox = createSandbox();
  dlcPartialSandbox.document.documentElement.dataset.linkscopeExtCaps = 'badges,jit-sanitize';
  const mockPartialLink = Object.assign(createMockEl('a'), { href: 'https://example.org/partial-test' });
  dlcPartialSandbox.__mockPageAnchors.push(mockPartialLink);
  dlcPartialSandbox.document.querySelectorAll = (sel) => (sel.startsWith('a[href]') ? [mockPartialLink] : []);
  vm.createContext(dlcPartialSandbox);
  vm.runInContext(instrumentedCode, dlcPartialSandbox);
  assert(dlcPartialSandbox.__LS_TEST__, 'Partial Extension caps must allow non-overlapping UserScript modules to boot');
  assert.strictEqual(dlcPartialSandbox.__LS_TEST__.isCapYielded('badges'), true);
  assert.strictEqual(dlcPartialSandbox.__LS_TEST__.isCapYielded('jit-sanitize'), true);
  assert.strictEqual(dlcPartialSandbox.__LS_TEST__.isCapYielded('drawer'), false);
  // Because `badges` is yielded, scanPageLinks() must NOT mark links as observed!
  assert.strictEqual(mockPartialLink.dataset.lsUsObserved, undefined, 'Partial badge yield must prevent scanPageLinks from observing links');
  console.log('✓ v2.3.0 Mutual-DLC protocol (full + partial yield + hooks), Translator shield, GeoIP IP guard & editable Alt+S guard verified.');

  console.log('\n🎉 ALL 14 UNIT & REGRESSION SUITES PASSED (100%)!');
})().catch((err) => {
  console.error('\n❌ UNIT TEST FAILED:', err);
  process.exit(1);
});

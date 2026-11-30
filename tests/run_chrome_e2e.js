const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { execFileSync } = require('child_process');
const assert = require('assert');

const scriptCode = fs.readFileSync(path.join(__dirname, '..', 'apps', 'userscript', 'src', 'linkscope.user.js'), 'utf8');

// Instrument scriptCode slightly to expose internals on window.__LS_E2E__
const e2eScript = scriptCode.replace(
  '    domObserver.observe(document.body, { childList: true, subtree: true });',
  `    domObserver.observe(document.body, { childList: true, subtree: true });
    window.__LS_E2E__ = {
      get config() { return config; },
      get isTransitLocked() { return isTransitLocked; },
      processSingleLinkBadge,
      resetAndRescanBadges,
      showHoverCard,
      hideHoverCard,
      openSettingsDrawer,
      renderSettingsDrawer,
      closeSettingsDrawer,
      collectPageLinkIntelRows,
      buildHtmlWarRoomReport,
      shadow,
      shadowStyle,
      badgeStyleEl,
      syncShadowStyles,
      syncBadgeCssVariables,
      refreshAllBadgesInPlace,
      openMorphOverlay,
      closeMorphOverlay,
      morphOverlayPill,
      MORPH_PRESETS,
      card,
      drawer
    };`
);

const htmlContent = `<!DOCTYPE html>
<html lang="zh-TW">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'none';" />
  <base href="https://base-test.example.org/nested/" />
  <title>LinkScope v2.1.1 E2E Chromium Harness</title>
  <style>
    /* Aggressive host-page SVG & typography reset to prove .ls-badge / .ls-flag-svg !important isolation */
    svg {
      width: 300px;
      height: 300px;
      max-width: none;
      overflow: visible;
      stroke: #ef4444;
      stroke-width: 3px;
      fill: #22c55e;
      filter: grayscale(1) blur(1px);
      opacity: 0.25;
      background: #fde047;
      border: 4px solid #ec4899;
      transform: rotate(25deg);
    }
    #lnk-heading-h3 {
      text-transform: uppercase;
      font-style: italic;
      text-shadow: 2px 2px 2px red;
    }
  </style>
</head>
<body style="background:#0f172a; color:#f8fafc; padding:40px;">
  <h1>LinkScope v2.1.1 Chromium E2E Verification</h1>
  <div id="links-container">
    <p><a id="lnk-amazon" href="https://www.amazon.com/dp/B08N5WRWNW"><span id="lnk-amazon-inner">Amazon Echo Dot</span></a></p>
    <p><a id="lnk-google-redir" href="https://www.google.com/url?q=https%3A%2F%2Fshopee.tw%2Fitem%2F999%3Futm_source%3Dfb%26fbclid%3DIwAR999">Google Redirect to Shopee</a></p>
    <p><a id="lnk-oauth" href="https://github.com/login/oauth/authorize?client_id=abc123&redirect_url=https%3A%2F%2Fapp.example.com%2Fcb">GitHub OAuth Flow</a></p>
    <p><a id="lnk-yt-si" href="https://youtu.be/dQw4w9WgXcQ?t=12&si=ytTracker99">YouTube Short Link</a></p>
    <p><a id="lnk-non-yt-si" href="https://docs.example.org/search?si=page2&utm_campaign=test">Non-YT SI Param</a></p>
    <div><a id="lnk-heading" href="https://cloudflare.com/"><h3 id="lnk-heading-h3" style="overflow:hidden; -webkit-line-clamp:2;">Cloudflare Heading Link</h3></a></div>
    <p><a id="lnk-phish" href="https://xn--pple-43d.com/id">Suspicious Punycode Domain</a></p>
    <p><a id="lnk-xss" href="https://xss-host.example.net/test">XSS Payload Host</a></p>
    <p><a id="lnk-slow" href="https://slow-race.example.net/a">Slow Race Link</a></p>
    <p><a id="lnk-fast" href="https://fast-race.example.net/b">Fast Race Link</a></p>
    <p><a id="lnk-slow-short" href="https://bit.ly/e2e-slow-short">Slow Shortener Link</a></p>
    <div id="narrow-wrap-box" style="width:205px; border:1px dashed #475569; padding:4px; line-height:1.9;">
      Narrow wrap test <a id="lnk-narrow" href="https://cloudflare.com/narrow-edge">Edge Link</a>
    </div>
  </div>
  <pre id="e2e-results">PENDING</pre>

  <script>
    const __gmStore = { 'linkscope_config_v1': { lang: 'zh-TW' } };
    const __clipboard = [];
    const __cspViolations = [];
    document.addEventListener('securitypolicyviolation', (ev) => {
      __cspViolations.push({ directive: ev.violatedDirective, uri: ev.blockedURI });
    });
    window.__LS_XSS_FIRED = false;
    window.__LS_SLOW_RESOLVER = null;
    window.__LS_SHORT_RESOLVER = null;

    window.GM_getValue = (k, def) => (k in __gmStore ? __gmStore[k] : def);
    window.GM_setValue = (k, v) => { __gmStore[k] = v; };
    window.GM_setClipboard = (s) => { __clipboard.push(s); };
    window.GM_registerMenuCommand = () => {};
    window.GM_xmlhttpRequest = (opts) => {
      if (opts.url.includes('slow-race.example.net')) {
        window.__LS_SLOW_RESOLVER = () => opts.onload({
          responseText: JSON.stringify({ Answer: [{ type: 1, data: '198.51.100.77' }] })
        });
        return { abort: () => {} };
      }
      if (opts.url.includes('bit.ly/e2e-slow-short')) {
        window.__LS_SHORT_RESOLVER = () => opts.onload({
          finalUrl: 'https://final-short.example.org/done',
          responseText: ''
        });
        return { abort: () => {} };
      }
      Promise.resolve().then(() => {
        if (opts.url.includes('dns.google') || opts.url.includes('cloudflare-dns.com') || opts.url.includes('doh.pub')) {
          let ip = '104.16.132.229';
          if (opts.url.includes('xss-host.example.net')) ip = '198.51.100.66';
          else if (opts.url.includes('fast-race.example.net')) ip = '198.51.100.88';
          opts.onload({
            responseText: JSON.stringify({
              Answer: [
                { type: 5, data: 'cdn.cloudflare.net.' },
                { type: 1, data: ip }
              ]
            })
          });
        } else if (opts.url.includes('ipwho.is')) {
          if (opts.url.includes('198.51.100.66')) {
            opts.onload({
              responseText: JSON.stringify({
                success: true,
                country_code: 'US',
                country: 'United States',
                city: '<img src=x onerror="window.__LS_XSS_FIRED=true">',
                connection: { isp: 'Evil"><img src=x onerror="window.__LS_XSS_FIRED=true">', asn: 64512 }
              })
            });
          } else if (opts.url.includes('198.51.100.77')) {
            opts.onload({
              responseText: JSON.stringify({
                success: true, country_code: 'FR', country: 'France', city: 'Paris',
                connection: { isp: 'OVH SAS', asn: 16276 }
              })
            });
          } else {
            opts.onload({
              responseText: JSON.stringify({
                success: true, country_code: 'US', country: 'United States', city: 'San Francisco',
                connection: { isp: 'Cloudflare, Inc.', asn: 13335 }
              })
            });
          }
        } else if (opts.url.includes('internetdb.shodan.io')) {
          if (opts.url.includes('198.51.100.66')) {
            opts.onload({
              status: 200,
              responseText: JSON.stringify({
                ip: '198.51.100.66',
                ports: [22, 80, 443],
                vulns: ['CVE-2024-0001"><img src=x onerror="window.__LS_XSS_FIRED=true">'],
                tags: ['cloud'],
                hostnames: []
              })
            });
          } else {
            opts.onload({
              status: 200,
              responseText: JSON.stringify({
                ip: '104.16.132.229',
                ports: [22, 80, 443],
                vulns: ['CVE-2023-44487', 'CVE-2024-6387'],
                tags: ['cdn'],
                hostnames: ['edge.cloudflare.net']
              })
            });
          }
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
        const lnkAmazonInner = document.getElementById('lnk-amazon-inner');
        const lnkRedir = document.getElementById('lnk-google-redir');
        const lnkOauth = document.getElementById('lnk-oauth');
        const lnkYtSi = document.getElementById('lnk-yt-si');
        const lnkNonYtSi = document.getElementById('lnk-non-yt-si');
        const lnkHeading = document.getElementById('lnk-heading');
        const lnkHeadingH3 = document.getElementById('lnk-heading-h3');
        const lnkPhish = document.getElementById('lnk-phish');
        const lnkXss = document.getElementById('lnk-xss');
        const lnkSlow = document.getElementById('lnk-slow');
        const lnkFast = document.getElementById('lnk-fast');
        const lnkSlowShort = document.getElementById('lnk-slow-short');
        const lnkNarrow = document.getElementById('lnk-narrow');

        for (const el of [lnkAmazon, lnkRedir, lnkOauth, lnkYtSi, lnkNonYtSi, lnkHeading, lnkPhish, lnkXss, lnkNarrow]) {
          await E.processSingleLinkBadge(el);
        }
        await new Promise(r => setTimeout(r, 80));

        // 1. Trigger Hover Card on unwrapped Shopee link (not pinned, to test mouseout transit guard!)
        await E.showHoverCard(200, 200, lnkRedir, false);
        await new Promise(r => setTimeout(r, 60));

        const shopeeCardHtml = E.card.innerHTML;
        const shodanRowText = (E.card.querySelector('#ls-shodan-row') || {}).textContent || '';
        const cardFlagSvgEl = E.card.querySelector('svg.ls-flag-svg.ls-flag-lg');
        const cardFlagRect = cardFlagSvgEl ? cardFlagSvgEl.getBoundingClientRect() : { width: 0, height: 0 };
        const standardButtonsNoOverflow = Array.from(E.card.querySelectorAll('.ls-btn')).every(b => b.scrollWidth <= b.clientWidth + 1);

        // Also test Compact (310px) density button layout for zero horizontal overflow
        E.config.cardDensity = 'compact';
        E.syncShadowStyles(E.config);
        await E.showHoverCard(200, 200, lnkRedir, false);
        await new Promise(r => setTimeout(r, 40));
        const compactButtonsNoOverflow = Array.from(E.card.querySelectorAll('.ls-btn')).every(b => b.scrollWidth <= b.clientWidth + 1);
        E.config.cardDensity = 'standard';
        E.syncShadowStyles(E.config);
        await E.showHoverCard(200, 200, lnkRedir, false);
        await new Promise(r => setTimeout(r, 40));

        // Click Copy Markdown Security Review Card button
        const copyMdBtn = E.card.querySelector('#ls-copy-md');
        if (copyMdBtn) copyMdBtn.click();
        const copiedMarkdown = __clipboard[__clipboard.length - 1] || '';

        // 2. Test P0 #4 mouseout transit fix: moving from <a> to its child <span> and to its .ls-badge
        await E.showHoverCard(150, 150, lnkAmazon, false);
        await new Promise(r => setTimeout(r, 40));
        lnkAmazon.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: lnkAmazonInner }));
        const transitAfterInner = E.isTransitLocked;
        lnkAmazon.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: lnkAmazon._lsBadge }));
        const transitAfterBadge = E.isTransitLocked;
        const cardStillVisibleAfterTransit = E.card.style.display === 'block';

        // 3. Test P0 #5 XSS injection in real Chromium Shadow DOM
        await E.showHoverCard(180, 180, lnkXss, false);
        await new Promise(r => setTimeout(r, 60));
        const xssCardHasImgTag = /<img\\s/i.test(E.card.innerHTML);

        // 4. Test P1 #8 Async Hover Card Race Condition in real Chromium
        const slowPromise = E.showHoverCard(100, 100, lnkSlow, false);
        await new Promise(r => setTimeout(r, 20));
        await E.showHoverCard(110, 110, lnkFast, false);
        await new Promise(r => setTimeout(r, 40));
        if (window.__LS_SLOW_RESOLVER) window.__LS_SLOW_RESOLVER();
        await slowPromise;
        await new Promise(r => setTimeout(r, 60));
        const raceCardShowsFastOnly = E.card.innerHTML.includes('fast-race.example.net') && !E.card.innerHTML.includes('slow-race.example.net');

        // 5. Test P1 #11 Settings Drawer draftConfig live preview revert on Close without Save + Drawer SVG flags
        const themeBefore = E.config.uiTheme;
        const accentBefore = E.config.accentColor;
        E.openSettingsDrawer();
        // Switch to appearance tab briefly to inspect Live Badge Preview bounding box
        E.drawer.querySelector('.ls-tab-btn[data-tab="appearance"]').click();
        const drawerPreviewFlagEl = E.drawer.querySelector('#ls-sandbox-badge svg.ls-flag-svg');
        const drawerPreviewFlagRect = drawerPreviewFlagEl ? drawerPreviewFlagEl.getBoundingClientRect() : { width: 0, height: 0 };
        // Switch to lang tab to inspect Quick-Lang & Lang Region Preview SVG flags
        E.drawer.querySelector('.ls-tab-btn[data-tab="lang"]').click();
        const drawerQlFlagEl = E.drawer.querySelector('.ls-ql-btn[data-lang="zh-TW"] svg.ls-flag-svg.ls-flag-sm');
        const drawerQlFlagRect = drawerQlFlagEl ? drawerQlFlagEl.getBoundingClientRect() : { width: 0, height: 0 };
        const drawerLangPrevFlags = E.drawer.querySelectorAll('#ls-lang-preview svg.ls-flag-svg').length;
        const themeSel = E.drawer.querySelector('#cfg-ui-theme');
        const accentInp = E.drawer.querySelector('#cfg-accent-custom');
        themeSel.value = 'cyber';
        themeSel.dispatchEvent(new Event('change'));
        accentInp.value = '#ec4899';
        accentInp.dispatchEvent(new Event('input'));
        const configUnmutatedDuringPreview = E.config.uiTheme === themeBefore && E.config.accentColor === accentBefore;
        const previewAppliedToShadow = E.shadowStyle.textContent.includes('#ec4899');
        E.drawer.querySelector('#ls-close-drawer').click();
        const revertedAfterClose = E.config.uiTheme === themeBefore && E.config.accentColor === accentBefore && !E.shadowStyle.textContent.includes('#ec4899');

        const { reportHtml } = E.buildHtmlWarRoomReport();

        const preResetBadgeCount = document.querySelectorAll('.ls-badge').length;
        const preResetZeroFlagcdnImgs = document.querySelectorAll('img[src*="flagcdn"]').length === 0 && !shopeeCardHtml.includes('flagcdn.com');
        const badgeFlagSvgEl = lnkAmazon._lsBadge ? lnkAmazon._lsBadge.querySelector('svg.ls-flag-svg') : null;
        const badgeFlagRect = badgeFlagSvgEl ? badgeFlagSvgEl.getBoundingClientRect() : { width: 0, height: 0 };
        const badgeFlagCS = badgeFlagSvgEl ? window.getComputedStyle(badgeFlagSvgEl) : null;
        const headingBadgeCS = lnkHeading._lsBadge ? window.getComputedStyle(lnkHeading._lsBadge) : null;
        const flagShieldedFromHostCss = Boolean(
          badgeFlagCS &&
          badgeFlagCS.stroke === 'none' &&
          badgeFlagCS.filter === 'none' &&
          badgeFlagCS.opacity === '1' &&
          badgeFlagCS.borderTopWidth === '0px' &&
          badgeFlagCS.transform === 'none' &&
          headingBadgeCS &&
          headingBadgeCS.fontStyle === 'normal' &&
          headingBadgeCS.textTransform === 'none' &&
          headingBadgeCS.textShadow === 'none'
        );
        const allFlagSvgsZeroInlineStyle = Array.from(document.querySelectorAll('svg.ls-flag-svg'))
          .concat(Array.from(E.shadow.querySelectorAll('svg.ls-flag-svg')))
          .every(svg => !svg.hasAttribute('style') && !svg.querySelector('[style]') && !svg.querySelector('clipPath'));
        const preResetBadgeHasVectorFlag = Boolean(
          badgeFlagSvgEl &&
          Math.abs(badgeFlagRect.width - 16) <= 0.6 &&
          Math.abs(badgeFlagRect.height - 11) <= 0.6 &&
          badgeFlagSvgEl.getAttribute('aria-label') === 'US'
        );
        const preSpaRedirHref = lnkRedir.href;
        const preResetHeadingBadgeInsideH3 = Boolean(lnkHeading._lsBadge && lnkHeadingH3.contains(lnkHeading._lsBadge));
        const preResetPhishFlagged = lnkPhish._lsBadge ? lnkPhish._lsBadge.classList.contains('ls-phishing') : false;
        const preResetBadgeNoTranslate = Boolean(lnkAmazon._lsBadge && lnkAmazon._lsBadge.getAttribute('translate') === 'no' && lnkAmazon._lsBadge.classList.contains('notranslate') && lnkAmazon._lsBadge.getAttribute('data-no-translation') === 'true');

        // 5b. Test Zero-Reflow Detached Overlay Morphing Badge at Narrow Line-Wrap Boundary (normal + cyber_swap)
        const narrowBadge = lnkNarrow._lsBadge;
        lnkNarrow.scrollIntoView({ block: 'center' });
        await new Promise(r => setTimeout(r, 30));
        const rectBeforeNormal = narrowBadge.getBoundingClientRect();
        narrowBadge.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
        let normalOscillations = 0;
        let lastOverlayVis = false;
        let maxRestingDeltaNormal = 0;
        let widthMorphedNormal = 0;
        for (let i = 0; i < 12; i++) {
          await new Promise(r => setTimeout(r, 42));
          const curRest = narrowBadge.getBoundingClientRect();
          const delta = Math.max(
            Math.abs(curRest.x - rectBeforeNormal.x),
            Math.abs(curRest.y - rectBeforeNormal.y),
            Math.abs(curRest.width - rectBeforeNormal.width),
            Math.abs(curRest.height - rectBeforeNormal.height)
          );
          if (delta > maxRestingDeltaNormal) maxRestingDeltaNormal = delta;
          const vis = E.morphOverlayPill.style.display !== 'none' && E.morphOverlayPill.classList.contains('ls-morphed');
          if (i > 1 && vis !== lastOverlayVis) normalOscillations++;
          lastOverlayVis = vis;
          if (vis) widthMorphedNormal = Math.max(widthMorphedNormal, E.morphOverlayPill.getBoundingClientRect().width);
        }
        const overlayCoversRestingNormal = widthMorphedNormal >= rectBeforeNormal.width - 0.5;
        E.closeMorphOverlay(true);

        // Also test cyber_swap shrink-swap preset at narrow wrap boundary (min-width >= resting width, 0px resting shift, 0 oscillations)
        const savedMorphCfg = {
          badgeFlag: E.config.badgeFlag, badgeCountry: E.config.badgeCountry, badgeCity: E.config.badgeCity,
          badgeIp: E.config.badgeIp, badgeCloud: E.config.badgeCloud, badgePing: E.config.badgePing,
          badgeExpandFlag: E.config.badgeExpandFlag, badgeExpandCountry: E.config.badgeExpandCountry, badgeExpandCity: E.config.badgeExpandCity,
          badgeExpandIp: E.config.badgeExpandIp, badgeExpandCloud: E.config.badgeExpandCloud, badgeExpandPing: E.config.badgeExpandPing,
          badgeMorphTrigger: E.config.badgeMorphTrigger, badgeMorphAnim: E.config.badgeMorphAnim, badgeMorphStyle: E.config.badgeMorphStyle
        };
        Object.assign(E.config, E.MORPH_PRESETS.cyber_swap, { badgeMorphTrigger: 'hover_badge' });
        E.refreshAllBadgesInPlace();
        await new Promise(r => setTimeout(r, 40));
        const rectBeforeSwap = narrowBadge.getBoundingClientRect();
        narrowBadge.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
        let swapOscillations = 0;
        let lastSwapVis = false;
        let maxRestingDeltaSwap = 0;
        let widthMorphedSwap = 0;
        for (let i = 0; i < 12; i++) {
          await new Promise(r => setTimeout(r, 42));
          const curRest = narrowBadge.getBoundingClientRect();
          const delta = Math.max(
            Math.abs(curRest.x - rectBeforeSwap.x),
            Math.abs(curRest.y - rectBeforeSwap.y),
            Math.abs(curRest.width - rectBeforeSwap.width),
            Math.abs(curRest.height - rectBeforeSwap.height)
          );
          if (delta > maxRestingDeltaSwap) maxRestingDeltaSwap = delta;
          const vis = E.morphOverlayPill.style.display !== 'none' && E.morphOverlayPill.classList.contains('ls-morphed');
          if (i > 1 && vis !== lastSwapVis) swapOscillations++;
          lastSwapVis = vis;
          if (vis) widthMorphedSwap = Math.max(widthMorphedSwap, E.morphOverlayPill.getBoundingClientRect().width);
        }
        const swapOverlayCoversResting = widthMorphedSwap >= rectBeforeSwap.width - 0.5;
        E.closeMorphOverlay(true);
        Object.assign(E.config, savedMorphCfg);
        E.refreshAllBadgesInPlace();

        const widthNormal = rectBeforeNormal.width;
        const widthMorphed = widthMorphedNormal;
        const morphExpandedWidthCleanly = widthNormal > 0 && widthMorphed > widthNormal + 35 && overlayCoversRestingNormal && maxRestingDeltaNormal <= 0.1 && normalOscillations === 0 && maxRestingDeltaSwap <= 0.1 && swapOscillations === 0 && swapOverlayCoversResting;

        // 6. Test SPA href reuse on a rewritten redirect link + mousedown must NOT revert to stale URL
        lnkRedir.href = 'https://spa-next.example.org/item?utm_source=nav';
        lnkRedir.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        const spaReuseCleanedHref = lnkRedir.href;

        // 7. Test pre-display mouseout aborts slow shortener showHoverCard (no zombie card pops up)
        E.hideHoverCard();
        const zombiePromise = E.showHoverCard(200, 200, lnkSlowShort, false);
        await new Promise(r => setTimeout(r, 15));
        lnkSlowShort.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
        if (window.__LS_SHORT_RESOLVER) window.__LS_SHORT_RESOLVER();
        await zombiePromise;
        await new Promise(r => setTimeout(r, 30));
        const noZombieCardOnEarlyMouseout = E.card.style.display === 'none';

        // 8. Test pinning Badge A at (80, 80) then switching pinned card to Badge B at (420, 380) repositions card
        await E.showHoverCard(80, 80, lnkAmazon, true);
        const pinnedPosALeft = E.card.style.left;
        const pinnedPosATop = E.card.style.top;
        await E.showHoverCard(420, 380, lnkHeading, true);
        const pinnedSwitchRepositioned = (E.card.style.left !== pinnedPosALeft || E.card.style.top !== pinnedPosATop) && E.card.innerHTML.includes('cloudflare.com');
        E.hideHoverCard();

        // 9. Test disabling stripTrackers + resetAndRescanBadges restores original href & clears lsCleanHref
        const preRestoreNonYtHref = lnkNonYtSi.href;
        const preRestoreYtHref = lnkYtSi.href;
        E.config.stripTrackers = false;
        E.config.badgeEnabled = false;
        E.resetAndRescanBadges();
        lnkNonYtSi.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        const stripOffRestoredHref = lnkNonYtSi.href;
        const resetClearedBadgesAndRefs = document.querySelectorAll('.ls-badge').length === 0 && !lnkAmazon._lsBadge && !lnkRedir._lsBadge;
        E.config.stripTrackers = true;
        E.config.badgeEnabled = true;

        const report = {
          shadowHostExists: Boolean(document.getElementById('linkscope-host')),
          badgeCount: preResetBadgeCount,
          zeroFlagcdnImgs: preResetZeroFlagcdnImgs,
          zeroCspViolations: __cspViolations.length === 0,
          cspViolations: __cspViolations,
          badgeHasVectorFlag: preResetBadgeHasVectorFlag,
          badgeFlagBox: { w: Math.round(badgeFlagRect.width * 10) / 10, h: Math.round(badgeFlagRect.height * 10) / 10 },
          flagShieldedFromHostCss,
          cardHasVectorFlag: Math.abs(cardFlagRect.width - 22) <= 0.6 && Math.abs(cardFlagRect.height - 15) <= 0.6,
          cardButtonsZeroOverflow: standardButtonsNoOverflow && compactButtonsNoOverflow,
          drawerHasVectorFlags: Math.abs(drawerPreviewFlagRect.width - 16) <= 0.6 && Math.abs(drawerQlFlagRect.width - 15) <= 0.6 && drawerLangPrevFlags === 3,
          allFlagSvgsZeroInlineStyle,
          amazonHrefPureUntouched: lnkAmazon.href,
          redirHrefPureUnwrapped: preSpaRedirHref,
          spaReuseCleanedHref,
          noZombieCardOnEarlyMouseout,
          pinnedSwitchRepositioned,
          stripOffRestoredHref,
          resetClearedBadgesAndRefs,
          oauthHrefPreserved: lnkOauth.href,
          ytShortUnwrappedAndSiStripped: preRestoreYtHref,
          nonYtSiPreserved: preRestoreNonYtHref,
          headingStylesPreserved: preResetHeadingBadgeInsideH3 && lnkHeadingH3.style.overflow === 'hidden' && lnkHeadingH3.style.webkitLineClamp === '2',
          phishBadgeFlagged: preResetPhishFlagged,
          morphExpandedWidthCleanly,
          morphWidths: { normal: Math.round(widthNormal), morphed: Math.round(widthMorphed), swapNormal: Math.round(rectBeforeSwap.width), swapMorphed: Math.round(widthMorphedSwap), maxRestingDeltaNormal, maxRestingDeltaSwap, normalOscillations, swapOscillations },
          cardHasWhoisOrg: shopeeCardHtml.includes('https://who.is/whois/shopee.tw'),
          cardHasBgpHeNet: shopeeCardHtml.includes('https://bgp.he.net/ip/104.16.132.229'),
          cardHasShodanHostBtn: shopeeCardHtml.includes('https://www.shodan.io/host/104.16.132.229'),
          cardZeroWhois365: !shopeeCardHtml.includes('whois365.com'),
          cardShodanPortsAndCves: shodanRowText.includes('22') && shodanRowText.includes('80') && shodanRowText.includes('443') && shodanRowText.includes('2 CVEs'),
          markdownCopiedValid: copiedMarkdown.includes('### 🔍 LinkScope Security Review') && copiedMarkdown.includes('🇺🇸') && copiedMarkdown.includes('22, 80, 443') && copiedMarkdown.includes('CVE-2023-44487') && copiedMarkdown.includes('Inspected with [LinkScope]'),
          transitLockedStayedFalse: transitAfterInner === false && transitAfterBadge === false && cardStillVisibleAfterTransit === true,
          xssBlockedCompletely: window.__LS_XSS_FIRED === false && xssCardHasImgTag === false,
          raceCardShowsFastOnly,
          drawerDraftPreviewCleanRevert: configUnmutatedDuringPreview && previewAppliedToShadow && revertedAfterClose,
          drawerPureNoAdsNoVersion: !E.drawer.innerHTML.includes('ad.a-ads.com') && !E.drawer.innerHTML.includes('v2.3.0') && !E.drawer.innerHTML.includes('v2.2.1') && !E.drawer.innerHTML.includes('v2.2.0') && !E.drawer.innerHTML.includes('v2.1.1') && !E.drawer.innerHTML.includes('v2.1.0') && !E.drawer.innerHTML.includes('v2.0.0') && E.drawer.innerHTML.includes('#native-mv3-extension') && E.drawer.innerHTML.includes('原生擴充套件'),
          badgeHasNoTranslateShield: preResetBadgeNoTranslate,
          warRoomPureAndEscaped: !reportHtml.includes('ad.a-ads.com') && !reportHtml.includes('whois365.com') && !reportHtml.includes('flagcdn.com') && !reportHtml.includes('<img src=x onerror') && reportHtml.includes('<svg class="ls-flag-svg ls-flag-md"')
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
console.log('=== Launching Real Headless Chrome v2.1.1 E2E DOM & Shadow-DOM Test (Strict CSP + Host SVG Reset) ===');
const fileUrl = pathToFileURL(htmlPath).href;
const domDump = execFileSync(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--virtual-time-budget=4000',
  '--dump-dom',
  fileUrl
], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });

const match = domDump.match(/<pre id="e2e-results">([\s\S]*?)<\/pre>/);
assert(match, 'Failed to extract #e2e-results from Headless Chrome DOM dump');
const rawJson = match[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const result = JSON.parse(rawJson);
console.log('Chromium E2E Output:', JSON.stringify(result, null, 2));

assert(!result.error, `Chromium E2E threw error: ${result.error}\n${result.stack || ''}`);
assert.strictEqual(result.shadowHostExists, true, 'Shadow DOM host #linkscope-host must exist');
assert(result.badgeCount >= 8, `Expected at least 8 inline badges, got ${result.badgeCount}`);
assert.strictEqual(result.zeroFlagcdnImgs, true, 'Must render ZERO external flagcdn.com <img> tags');
assert.strictEqual(result.zeroCspViolations, true, `Must trigger ZERO CSP violations under strict img-src 'none' policy, got: ${JSON.stringify(result.cspViolations)}`);
assert.strictEqual(result.badgeHasVectorFlag, true, `Inline badge SVG flag must render at exact 16x11 even under host svg { width: 300px; height: 300px }, got ${JSON.stringify(result.badgeFlagBox)}`);
assert.strictEqual(result.flagShieldedFromHostCss, true, 'Inline badge & SVG flag must block hostile host stroke/fill/filter/opacity/border/transform and heading typography resets');
assert.strictEqual(result.cardHasVectorFlag, true, 'Hover card header SVG flag must render at exact 22x15');
assert.strictEqual(result.cardButtonsZeroOverflow, true, 'Hover card OSINT & primary buttons must have zero horizontal overflow on both standard (355px) and compact (310px) densities');
assert.strictEqual(result.drawerHasVectorFlags, true, 'Settings drawer live preview (16x11), quick-lang buttons (15x10), and lang preview (3 flags) must render inline SVG flags');
assert.strictEqual(result.allFlagSvgsZeroInlineStyle, true, 'All inline SVG flags must contain zero inline style= attributes and zero <clipPath>');
assert.strictEqual(result.amazonHrefPureUntouched, 'https://www.amazon.com/dp/B08N5WRWNW', 'Amazon direct link must remain 100% pure (zero affiliate injection)');
assert.strictEqual(result.redirHrefPureUnwrapped, 'https://shopee.tw/item/999', 'Google redirect to Shopee must unwrap & strip trackers with zero affiliate injection');
assert.strictEqual(result.spaReuseCleanedHref, 'https://spa-next.example.org/item', 'SPA-mutated link on mousedown must sanitize the new URL instead of reverting to stale clean href');
assert.strictEqual(result.noZombieCardOnEarlyMouseout, true, 'Leaving a slow shortener link before card renders must abort showHoverCard and leave no zombie card');
assert.strictEqual(result.pinnedSwitchRepositioned, true, 'Switching a pinned hover card to a second link must reposition the card near the new link');
assert.strictEqual(result.stripOffRestoredHref, 'https://docs.example.org/search?si=page2&utm_campaign=test', 'Disabling stripTrackers + resetAndRescanBadges must restore original href and clear lsCleanHref');
assert.strictEqual(result.resetClearedBadgesAndRefs, true, 'resetAndRescanBadges must remove badges and clear stale _lsBadge refs on anchors');
assert.strictEqual(result.oauthHrefPreserved, 'https://github.com/login/oauth/authorize?client_id=abc123&redirect_url=https%3A%2F%2Fapp.example.com%2Fcb', 'GitHub OAuth authorize URL must NOT be unwrapped or altered');
assert.strictEqual(result.ytShortUnwrappedAndSiStripped, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12', 'youtu.be link must resolve statically and strip ?si=');
assert.strictEqual(result.nonYtSiPreserved, 'https://docs.example.org/search?si=page2', 'Non-YouTube ?si= param must be preserved while utm_campaign is stripped');
assert.strictEqual(result.headingStylesPreserved, true, 'Host heading overflow and webkitLineClamp must NOT be mutated');
assert.strictEqual(result.phishBadgeFlagged, true, 'Punycode domain xn--pple-43d.com must have .ls-phishing class on badge');
assert.strictEqual(result.morphExpandedWidthCleanly, true, `Kinetic Morphing Badge must smoothly expand width on morph, got ${JSON.stringify(result.morphWidths)}`);
assert.strictEqual(result.cardHasWhoisOrg, true, 'Hover card must link Domain Whois to who.is/whois/');
assert.strictEqual(result.cardHasBgpHeNet, true, 'Hover card must link IP Whois to bgp.he.net/ip/');
assert.strictEqual(result.cardHasShodanHostBtn, true, 'Hover card Shodan button must link to human-readable shodan.io/host/');
assert.strictEqual(result.cardZeroWhois365, true, 'Hover card must contain ZERO whois365.com links');
assert.strictEqual(result.cardShodanPortsAndCves, true, 'Hover card must render live Shodan open ports (22, 80, 443) and CVE badge (2 CVEs)');
assert.strictEqual(result.markdownCopiedValid, true, 'Copy Markdown button must copy structured Markdown Security Review Card with Shodan ports/CVEs & LinkScope link');
assert.strictEqual(result.transitLockedStayedFalse, true, 'Moving mouse across child span / .ls-badge must NOT set isTransitLocked or dismiss hover card');
assert.strictEqual(result.xssBlockedCompletely, true, 'XSS payloads in GeoIP/Shodan responses must NOT execute or render raw <img> tags');
assert.strictEqual(result.raceCardShowsFastOnly, true, 'Slow Link A resolution arriving late must NOT overwrite fast Link B hover card');
assert.strictEqual(result.drawerDraftPreviewCleanRevert, true, 'Settings live preview must stage in draftConfig and revert cleanly on close without Save');
assert.strictEqual(result.drawerPureNoAdsNoVersion, true, 'Settings drawer must have zero A-Ads, zero version strings, and include Native Extension waitlist link');
assert.strictEqual(result.badgeHasNoTranslateShield, true, 'UserScript inline badges must carry translate="no", notranslate, and data-no-translation="true"');
assert.strictEqual(result.warRoomPureAndEscaped, true, 'Exported HTML War-Room must be 100% pure, XSS-escaped, and free of A-Ads / whois365 / flagcdn');

console.log('\n🚀 REAL CHROMIUM HEADLESS v2.3.0 E2E VERIFICATION PASSED (100%)!');

#!/usr/bin/env node
/**
 * @linkscope/core Exhaustive Unit & Edge-Case Test Suite
 */
import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { fileURLToPath } from 'url';
import {
    escHtml, safeHref, safeAccentColor, escMdInline, countryCodeToFlagEmoji,
    getRootDomain, isSameSiteDomain, isPrivateOrLocalIp, isValidIpv4, ipv4ToUint32, uint32ToIpv4,
    checkPhishing, computeLinkRisk,
    FLAG_BUILDERS, SUPPORTED_FLAG_CODES, renderCountryFlagSvg,
    CLOUD_PROVIDER_LINKS, ASN_CLOUD_MAP, detectCloudProvider,
    unwrapSingleStatic, stripUrlTrackers, resolveUrlStatic, resolveFinalUrl, extractHtmlRedirect,
    getDohEndpoints, resolveDNS, fetchShodanInternetDB, fetchLiveRDAP, resolveContextualUtility,
    createConcurrencyQueue,
    encodeLsgpV1, OfflineGeoIPDatabase,
    computeBadgeMorphPlan, renderMorphBadgeHtml, hasBadgeMorphDelta, buildMorphBadgeCss, MORPH_PRESETS,
    normalizeExtensionConfig, getResolvedThemePalette, formatCountryName,
    buildMarkdownSecurityCard, buildCsvReport, buildPageMarkdownDigest, buildHtmlWarRoomReport
} from '../packages/core/src/index.js';
import { EXT_I18N, SUPPORTED_EXT_LANGS, createTranslator, resolveExtLang, resolveDisplayLocale } from '../apps/extension/src/i18n.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

async function main() {
    console.log('=== [Core 1/8] Security, XSS Escaping, IPv4 Math & Risk Scoring ===');
    assert.strictEqual(escHtml('<script>"\'&</script>'), '&lt;script&gt;&quot;&#39;&amp;&lt;/script&gt;');
    assert.strictEqual(safeHref('javascript:alert(1)'), '#');
    assert.strictEqual(safeHref('data:text/html,hi'), '#');
    assert.strictEqual(safeHref('https://example.com/?a=1&b="2"'), 'https://example.com/?a=1&amp;b=&quot;2&quot;');
    assert.strictEqual(safeAccentColor('#10b981'), '#10b981');
    assert.strictEqual(safeAccentColor('expression(evil())'), '#3b82f6');
    assert.strictEqual(countryCodeToFlagEmoji('UK'), '🇬🇧');
    assert.strictEqual(countryCodeToFlagEmoji('tw'), '🇹🇼');
    assert.strictEqual(countryCodeToFlagEmoji(''), '🌐');

    assert.strictEqual(isValidIpv4('104.21.41.121'), true);
    assert.strictEqual(isValidIpv4('256.0.0.1'), false);
    assert.strictEqual(isValidIpv4('not-an-ip'), false);
    assert.strictEqual(uint32ToIpv4(ipv4ToUint32('168.95.1.1')), '168.95.1.1');
    assert.strictEqual(uint32ToIpv4(ipv4ToUint32('0.0.0.0')), '0.0.0.0');
    assert.strictEqual(uint32ToIpv4(ipv4ToUint32('255.255.255.255')), '255.255.255.255');
    assert.strictEqual(isPrivateOrLocalIp('10.0.0.1'), true);
    assert.strictEqual(isPrivateOrLocalIp('192.168.1.5'), true);
    assert.strictEqual(isPrivateOrLocalIp('172.16.0.1'), true);
    assert.strictEqual(isPrivateOrLocalIp('100.64.0.1'), true);
    assert.strictEqual(isPrivateOrLocalIp('1.1.1.1'), false);
    assert.strictEqual(getRootDomain('sub.example.co.jp'), 'example.co.jp');
    assert.strictEqual(isSameSiteDomain('docs.google.com.tw', 'www.google.com'), true);

    const critRisk = computeLinkRisk({
        domain: 'xn--pple-43d.zip',
        url: 'http://xn--pple-43d.zip/login',
        isPhish: true,
        shodan: { ports: [22, 3389, 80], vulns: ['CVE-2024-0001', 'CVE-2024-0002'] },
        isRedirect: true,
        hopsCount: 3,
        strippedCount: 4
    });
    assert.strictEqual(critRisk.level, 'critical');
    assert(critRisk.score >= 85 && critRisk.score <= 100);
    const safeRisk = computeLinkRisk({ domain: 'cloudflare.com', url: 'https://cloudflare.com/', isPhish: false, shodan: { ports: [80, 443], vulns: [] } });
    assert.strictEqual(safeRisk.level, 'safe');
    assert.strictEqual(safeRisk.score, 0);
    console.log('✓ Security, IPv4 codecs & Risk Scoring passed.');

    console.log('=== [Core 2/8] 216+ Offline Inline SVG Vector Flags (251 ISO Regions) ===');
    assert(Object.keys(FLAG_BUILDERS).length >= 216, `Expected >=216 custom flags, got ${Object.keys(FLAG_BUILDERS).length}`);
    assert(SUPPORTED_FLAG_CODES.length >= 250, `Expected >=250 ISO codes, got ${SUPPORTED_FLAG_CODES.length}`);
    for (const iso of SUPPORTED_FLAG_CODES) {
        const svg = renderCountryFlagSvg(iso);
        assert(svg.startsWith('<svg ') && svg.endsWith('</svg>'));
        assert(!/\bstyle\s*=/i.test(svg), `Inline style= leaked in ${iso}`);
        assert(!/<clipPath\b|url\(#/i.test(svg), `clipPath leaked in ${iso}`);
        assert(!/<img\b|flagcdn/i.test(svg), `External img leaked in ${iso}`);
    }
    assert(!renderCountryFlagSvg('<script>').includes('<script>'));
    console.log(`✓ All ${Object.keys(FLAG_BUILDERS).length} custom flags (${SUPPORTED_FLAG_CODES.length} ISO codes) verified.`);

    console.log('=== [Core 3/8] 34+ Cloud/CDN Fingerprints + Direct Offline ASN Mapping ===');
    assert(Object.keys(CLOUD_PROVIDER_LINKS).length >= 34);
    assert.strictEqual(detectCloudProvider('', '', '', '', 13335)?.name, 'Cloudflare');
    assert.strictEqual(detectCloudProvider('', '', '', '', 16509)?.name, 'AWS');
    assert.strictEqual(detectCloudProvider('', '', '', '', 15169)?.name, 'Google Cloud');
    assert.strictEqual(detectCloudProvider('', '', '', '', 3462)?.name, 'HiNet');
    assert.strictEqual(detectCloudProvider('', '', '', '', 24940)?.name, 'Hetzner');
    assert.strictEqual(detectCloudProvider('Vercel Edge Network')?.name, 'Vercel');
    assert.strictEqual(detectCloudProvider('Supabase Inc.')?.name, 'Supabase');
    assert(Object.keys(ASN_CLOUD_MAP).length >= 35);
    console.log('✓ Cloud/CDN & instant ASN fingerprinting passed.');

    console.log('=== [Core 4/8] OAuth/SSO/Share-Safe Redirect Unwrapping & Tracker Stripping ===');
    assert.strictEqual(
        unwrapSingleStatic('https://www.google.com/url?q=https%3A%2F%2Fexample.org%2Fpage'),
        'https://example.org/page'
    );
    assert.strictEqual(
        unwrapSingleStatic('https://youtu.be/dQw4w9WgXcQ?t=42&si=abc'),
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42&si=abc'
    );
    const oauthUrl = 'https://github.com/login/oauth/authorize?client_id=123&redirect_url=https://app.test/cb';
    assert.strictEqual(unwrapSingleStatic(oauthUrl), oauthUrl);
    const shareUrl = 'https://www.facebook.com/sharer/sharer.php?u=https://news.example.com/';
    assert.strictEqual(unwrapSingleStatic(shareUrl), shareUrl);

    assert.strictEqual(stripUrlTrackers('https://www.youtube.com/watch?v=123&si=secret&t=5').url, 'https://www.youtube.com/watch?v=123&t=5');
    assert.strictEqual(stripUrlTrackers('https://example.com/search?si=page2&utm_source=x').url, 'https://example.com/search?si=page2');
    assert.strictEqual(extractHtmlRedirect('<meta http-equiv="refresh" content="0;url=https://dest.test/?a=1&amp;b=2">'), 'https://dest.test/?a=1&b=2');

    const staticBitly = resolveUrlStatic('https://bit.ly/demo-core');
    assert.strictEqual(staticBitly.unprobedShortener, true);
    const probedBitly = await resolveFinalUrl('https://bit.ly/demo-core', {
        allowNetworkProbe: true,
        probeUrl: async () => ({ finalUrl: 'https://final.example.org/doc?utm_medium=social', html: '' })
    });
    assert.strictEqual(probedBitly.finalUrl, 'https://final.example.org/doc');
    assert.strictEqual(probedBitly.unprobedShortener, false);
    console.log('✓ Redirect unwrapping, OAuth guard & tracker stripping passed.');

    console.log('=== [Core 5/8] Pluggable DoH, Shodan InternetDB & RDAP Modules ===');
    assert(getDohEndpoints('example.com', 'dohpub')[0].url.includes('doh.pub'));
    const dnsOk = await resolveDNS('example.com', {
        httpFetch: async () => ({ status: 200, text: JSON.stringify({ Answer: [{ type: 5, data: 'edge.cdn.net.' }, { type: 1, data: '93.184.216.34' }] }) })
    });
    assert.strictEqual(dnsOk.ip, '93.184.216.34');
    assert.strictEqual(dnsOk.cname, 'edge.cdn.net');

    const shOk = await fetchShodanInternetDB('93.184.216.34', {
        httpFetch: async () => ({ status: 200, text: JSON.stringify({ ports: [443, 22, 80], vulns: ['CVE-2024-1234'] }) })
    });
    assert.deepStrictEqual(shOk.ports, [22, 80, 443]);
    assert.deepStrictEqual(shOk.vulns, ['CVE-2024-1234']);
    const sh429 = await fetchShodanInternetDB('93.184.216.34', { httpFetch: async () => ({ status: 429, text: '{}' }) });
    assert.strictEqual(sh429, null, 'HTTP 429 must return null');

    const rdapOk = await fetchLiveRDAP('1.1.1.1', {
        httpFetch: async () => ({ status: 200, text: JSON.stringify({ name: 'APNIC-LABS', startAddress: '1.1.1.0', endAddress: '1.1.1.255', events: [{ eventAction: 'registration', eventDate: '2011-08-11T00:00:00Z' }] }) })
    });
    assert.strictEqual(rdapOk.netName, 'APNIC-LABS');
    assert.strictEqual(resolveContextualUtility('shopee.tw', 'https://shopee.tw/p/1', 'zh-TW').btnUrl.includes('biggo.com.tw'), true);
    console.log('✓ Pluggable DoH, Shodan InternetDB, RDAP & contextual utility passed.');

    console.log('=== [Core 6/8] LSGP v1 Binary GeoIP Encoder/Decoder Round-Trip (Including Sub-/24 Edge Cases) ===');
    const mockRanges = [
        { start: ipv4ToUint32('1.1.1.0'), end: ipv4ToUint32('1.1.1.255'), asn: 13335, country: 'US', org: 'Cloudflare, Inc.' },
        { start: ipv4ToUint32('1.1.2.0'), end: ipv4ToUint32('1.1.3.255'), asn: 13335, country: 'US', org: 'Cloudflare, Inc.' }, // adjacent same ASN+CC -> merges!
        { start: ipv4ToUint32('8.8.8.0'), end: ipv4ToUint32('8.8.8.255'), asn: 15169, country: 'US', org: 'Google LLC' },
        { start: ipv4ToUint32('198.51.100.16'), end: ipv4ToUint32('198.51.100.31'), asn: 64500, country: 'JP', org: 'Sub24 Lab' } // sub-/24 exact range!
    ];
    const encoded = encodeLsgpV1(mockRanges);
    const db = new OfflineGeoIPDatabase(encoded.bytes);
    assert.strictEqual(db.aligned24Count, 2, 'Adjacent identical /24 ranges must merge');
    assert.strictEqual(db.exactSubCount, 1, 'Sub-/24 prefix must live in exact exception table');
    assert.strictEqual(db.lookup('1.1.1.1')?.provider?.name, 'Cloudflare');
    assert.strictEqual(db.lookup('1.1.3.255')?.asnNum, 13335);
    assert.strictEqual(db.lookup('8.8.8.8')?.provider?.name, 'Google Cloud');
    assert.strictEqual(db.lookup('198.51.100.20')?.countryCode, 'JP');
    assert.strictEqual(db.lookup('198.51.100.32'), null, 'Boundary outside sub-/24 must return null');
    assert.strictEqual(db.lookup('192.168.1.1'), null, 'Private IP must return null');
    console.log('✓ LSGP v1 binary round-trip (/24 merging + sub-/24 exact boundaries) passed.');

    console.log('=== [Core 7/8] Kinetic Adaptive Morphing Badge Engine (All Presets + Zero-Orphan Separator Proof) ===');
    const sampleInfo = {
        code: 'us', rawCountry: 'United States', city: 'San Francisco',
        ip: '104.21.41.121', provider: { name: 'Cloudflare', icon: '🟧' }, ping: 22,
        shodan: { ports: [443], vulns: ['CVE-2024-9999'] }
    };
    for (const [name, preset] of Object.entries(MORPH_PRESETS)) {
        const plan = computeBadgeMorphPlan(preset);
        const html = renderMorphBadgeHtml(sampleInfo, preset, { isHttp: true });
        assert(html.includes('ls-flag-svg'), `Preset ${name} must include inline SVG flag`);
        assert(html.includes('ls-cve-dot'), `Preset ${name} must show CVE micro-dot`);
        const css = buildMorphBadgeCss(preset, { darkPage: true, shadowScoped: true });
        assert(css.includes('.ls-mtrack-expand'), `Preset ${name} CSS must contain morph grid tracks`);
    }
    // Exhaustive check over representative Normal x Expanded bitmasks for ZERO leading/double separators
    for (let nMask = 1; nMask < 64; nMask += 5) {
        for (let eMask = 1; eMask < 64; eMask += 7) {
            const cfg = {
                badgeFlag: Boolean(nMask & 1), badgeCountry: Boolean(nMask & 2), badgeCity: Boolean(nMask & 4),
                badgeIp: Boolean(nMask & 8), badgeCloud: Boolean(nMask & 16), badgePing: Boolean(nMask & 32),
                badgeExpandFlag: Boolean(eMask & 1), badgeExpandCountry: Boolean(eMask & 2), badgeExpandCity: Boolean(eMask & 4),
                badgeExpandIp: Boolean(eMask & 8), badgeExpandCloud: Boolean(eMask & 16), badgeExpandPing: Boolean(eMask & 32),
                badgeMorphTrigger: 'hover_badge'
            };
            const html = renderMorphBadgeHtml(sampleInfo, cfg);
            // Must never render consecutive separators
            assert(!html.includes('ls-sep">·</span><span class="ls-sep">·</span>'), `Double separator for masks ${nMask}/${eMask}`);
            assert(!html.includes('ls-badge-text"><span class="ls-sep">'), `Leading separator in text wrap for masks ${nMask}/${eMask}`);
        }
    }
    // Locale-aware city-state deduplication (zh-TW '新加坡' + rawCity 'Singapore' must not duplicate)
    const sgZhHtml = renderMorphBadgeHtml(
        { code: 'sg', rawCountry: 'Singapore', city: 'Singapore', ip: '151.101.1.69' },
        { ...MORPH_PRESETS.country_telemetry },
        { formatCountry: () => '新加坡' }
    );
    assert(sgZhHtml.includes('新加坡') && !sgZhHtml.includes('ls-seg-city'), 'City-state Singapore must deduplicate even in zh-TW locale');

    // Flag-disabled spacing & phantom morph-cue suppression regressions
    const noFlagHtml = renderMorphBadgeHtml(sampleInfo, {
        badgeFlag: false, badgeCountry: true, badgeCity: false, badgeIp: false, badgeCloud: false, badgePing: false,
        badgeExpandFlag: false, badgeExpandCountry: true, badgeExpandCity: false, badgeExpandIp: true, badgeExpandCloud: false, badgeExpandPing: false,
        badgeMorphTrigger: 'hover_badge'
    });
    assert(noFlagHtml.includes('ls-badge-text-no-gap'), 'Flagless badge must use ls-badge-text-no-gap');
    const phantomCueHtml = renderMorphBadgeHtml(
        { code: 'us', rawCountry: 'United States', city: '-', ip: '1.1.1.1' },
        {
            badgeFlag: true, badgeCountry: true, badgeCity: false, badgeIp: false, badgeCloud: false, badgePing: false,
            badgeExpandFlag: true, badgeExpandCountry: true, badgeExpandCity: true, badgeExpandIp: false, badgeExpandCloud: false, badgeExpandPing: false,
            badgeMorphTrigger: 'hover_badge'
        }
    );
    assert(!phantomCueHtml.includes('ls-morph-cue'), 'Empty expand delta (missing city) must not render phantom morph cue');

    // Truncated / malformed LSGP binary buffer rejection
    assert.throws(() => new OfflineGeoIPDatabase(new Uint8Array(10)), /too small/);
    const badBuf = new Uint8Array(32);
    new DataView(badBuf.buffer).setUint32(0, 0x5047534C, true);
    new DataView(badBuf.buffer).setUint16(4, 1, true);
    new DataView(badBuf.buffer).setUint16(20, 50, true); // claims 50 countries (100 bytes) in 32-byte buffer
    assert.throws(() => new OfflineGeoIPDatabase(badBuf), /Unexpected EOF/);
    console.log('✓ Kinetic Morphing Badge engine (presets + zero-orphan separator + edge-case invariants) passed.');

    console.log('=== [Core 8/8] Reports (Markdown Card, Page Briefing, CSV & HTML War-Room) + Themes ===');
    const md = buildMarkdownSecurityCard(sampleInfo, { finalUrl: 'https://cloudflare.com', cleanUrl: 'https://cloudflare.com', hops: ['t.co', 'cloudflare.com'], strippedCount: 1 }, sampleInfo.shodan);
    assert(md.includes('### 🔍 LinkScope Security Review') && md.includes('CVE-2024-9999') && md.includes('🇺🇸'));
    const items = [{
        rawUrl: 'https://t.co/abc', finalUrl: 'https://cloudflare.com', cleanUrl: 'https://cloudflare.com',
        finalDom: 'cloudflare.com', rootDom: 'cloudflare.com', ip: '104.21.41.121', code: 'US',
        country: 'United States', city: 'San Francisco', isp: '=HYPERLINK("http://evil.test","click")', provider: 'Cloudflare',
        ports: [80, 443], vulns: ['CVE-2024-9999'], isHttps: true, isRedirect: true, strippedCount: 1
    }, {
        rawUrl: 'https://example.org/', finalUrl: 'https://example.org/', cleanUrl: 'https://example.org/',
        finalDom: 'example.org', rootDom: 'example.org', ip: '93.184.216.34', code: 'US',
        country: 'United States', city: '-', isp: '-', provider: '',
        ports: [], vulns: [], isHttps: true, isRedirect: false, strippedCount: 0
    }];
    const csv = buildCsvReport(items);
    assert(csv.startsWith('\uFEFF') && csv.includes('cloudflare.com') && csv.includes('CVE-2024-9999'));
    assert(csv.includes('"\'=HYPERLINK(""http://evil.test"",""click"")"'), 'CSV formula injection must be neutralized with leading apostrophe');
    assert(csv.includes('","-",'), 'Standalone dash placeholder in CSV must remain intact');
    const digest = buildPageMarkdownDigest(items, 'news.ycombinator.com');
    assert(digest.includes('LinkScope Intelligence Briefing') && digest.includes('| `cloudflare.com` |'));
    const htmlWr = buildHtmlWarRoomReport(items, { currentHost: 'news.ycombinator.com' });
    assert(htmlWr.includes('<svg class="ls-flag-svg ls-flag-md"') && !htmlWr.includes('flagcdn.com'));
    assert.strictEqual(getResolvedThemePalette(normalizeExtensionConfig({ uiTheme: 'cyber' })).scheme, 'dark');
    assert(formatCountryName('TW', 'Taiwan', { lang: 'zh-TW', nameFormat: 'bilingual' }).includes('Taiwan'));
    console.log('✓ Reports & Themes passed.');

    console.log('=== [Core 9/9] Phase 2.5 Hardening: Zero-Reflow Resting Mode, Concurrency Queue, 10-Lang i18n & Locale Preservation ===');
    // 1. Resting-only badge HTML has zero expandable tracks (mathematically 0px reflow)
    const restingHtml = renderMorphBadgeHtml(sampleInfo, MORPH_PRESETS.country_telemetry, { renderState: 'resting' });
    assert(!restingHtml.includes('ls-mtrack-expand') && !restingHtml.includes('ls-mtrack-normal'), 'Resting badge must contain zero morph tracks');
    assert(restingHtml.includes('ls-morph-cue'), 'Resting badge with morph delta must retain subtle morph cue');
    assert.strictEqual(hasBadgeMorphDelta(sampleInfo, MORPH_PRESETS.country_telemetry), true);
    assert.strictEqual(hasBadgeMorphDelta(sampleInfo, MORPH_PRESETS.classic_static), false);
    const prismCss = buildMorphBadgeCss({ ...MORPH_PRESETS.country_telemetry, badgeMorphStyle: 'prism' });
    assert(!prismCss.includes('border-left: 3px'), 'Prism style must not shift border-left width by 2px');
    assert(prismCss.includes('inset 3px 0 0'), 'Prism style must use zero-reflow inset box-shadow');

    // 2. DoH Concurrency Queue (MAX_CONCURRENT = 6) stress & error-recovery proof
    const q = createConcurrencyQueue(6);
    let inFlight = 0;
    let peakInFlight = 0;
    const jobs = Array.from({ length: 24 }, (_, idx) => q.enqueue(async () => {
        inFlight++;
        if (inFlight > peakInFlight) peakInFlight = inFlight;
        await new Promise(r => setTimeout(r, 8));
        inFlight--;
        if (idx === 5) throw new Error('simulated transient DoH timeout');
        return idx * 2;
    }).catch(err => ({ err: err.message })));
    const jobResults = await Promise.all(jobs);
    assert(peakInFlight <= 6 && peakInFlight >= 2, `Expected peak concurrency in [2..6], got ${peakInFlight}`);
    assert.strictEqual(jobResults[5].err, 'simulated transient DoH timeout');
    assert.strictEqual(jobResults[23], 46, 'Queue must continue draining cleanly after transient error');
    assert.strictEqual(q.stats().active, 0);

    // 3. Extension 10-language UI dictionaries + real browser Intl.DisplayNames locale preservation
    const expectedLangs = ['en', 'zh-TW', 'zh-CN', 'ja', 'ko', 'de', 'fr', 'es', 'pt-BR', 'ru'];
    const enKeys = Object.keys(EXT_I18N.en);
    assert.strictEqual(SUPPORTED_EXT_LANGS.length, 11, 'Expected Auto + 10 built-in UI languages');
    for (const lc of expectedLangs) {
        assert(EXT_I18N[lc], `Missing built-in dictionary for ${lc}`);
        for (const k of enKeys) {
            assert(typeof EXT_I18N[lc][k] === 'string' && EXT_I18N[lc][k].length > 0, `Missing i18n key "${k}" in "${lc}"`);
        }
        const localeDir = lc.replace('-', '_');
        const msgFile = path.join(ROOT, 'apps', 'extension', '_locales', localeDir, 'messages.json');
        assert(fs.existsSync(msgFile), `Missing _locales/${localeDir}/messages.json`);
        const parsedMsgs = JSON.parse(fs.readFileSync(msgFile, 'utf8'));
        assert(parsedMsgs.extName?.message && parsedMsgs.ctxInspectWarRoom?.message, `Incomplete _locales/${localeDir}/messages.json`);
    }
    const jaAuto = createTranslator('auto', 'ja-JP');
    assert.strictEqual(jaAuto.lang, 'ja');
    assert.strictEqual(jaAuto.locale, 'ja-JP');
    assert.strictEqual(formatCountryName('US', 'United States', { lang: jaAuto.locale }), 'アメリカ合衆国');
    const deAuto = createTranslator('auto', 'de-DE');
    assert.strictEqual(deAuto.lang, 'de');
    assert.strictEqual(deAuto.locale, 'de-DE');
    assert.strictEqual(formatCountryName('US', 'United States', { lang: deAuto.locale }), 'Vereinigte Staaten');
    // Unlisted browser locale (e.g. Italian) falls back to EN UI but PRESERVES Italian country names via Intl.DisplayNames!
    const itAuto = createTranslator('auto', 'it-IT');
    assert.strictEqual(itAuto.lang, 'en');
    assert.strictEqual(itAuto.locale, 'it-IT');
    assert.strictEqual(formatCountryName('US', 'United States', { lang: itAuto.locale }), 'Stati Uniti');
    assert.strictEqual(resolveExtLang('zh-Hant-HK'), 'zh-TW');
    assert.strictEqual(resolveDisplayLocale('auto', 'vi-VN'), 'vi-VN');

    // 4. Numeric zero preservation & config key whitelisting / theme sanitization
    const zeroCfg = normalizeExtensionConfig({ hoverDelay: 0, badgeRadius: 0, uiTheme: 'evil-injection', badgeTheme: 'bad', unknownJunkKey: 'shouldStrip' });
    assert.strictEqual(zeroCfg.hoverDelay, 0, 'hoverDelay: 0 must not snap back to 160ms');
    assert.strictEqual(zeroCfg.badgeRadius, 0, 'badgeRadius: 0 must not snap back to 6px');
    assert.strictEqual(zeroCfg.uiTheme, 'auto', 'Invalid uiTheme must sanitize to auto');
    assert.strictEqual(zeroCfg.badgeTheme, 'auto', 'Invalid badgeTheme must sanitize to auto');
    assert.strictEqual(Object.prototype.hasOwnProperty.call(zeroCfg, 'unknownJunkKey'), false, 'Unknown imported config keys must be stripped');
    const zeroRadiusCss = buildMorphBadgeCss(zeroCfg);
    assert(zeroRadiusCss.includes('border-radius: 0px'), 'buildMorphBadgeCss must preserve 0px border-radius');
    console.log('✓ Zero-reflow resting mode, concurrency queue, 10-language i18n, locale preservation & config sanitization passed.');

    console.log('\n🎉 ALL 9 @linkscope/core UNIT SUITES PASSED (100%)!');
}

main().catch(err => {
    console.error('❌ CORE TEST FAILED:', err);
    process.exit(1);
});

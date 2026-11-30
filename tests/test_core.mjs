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
    getDohEndpoints, resolveDNS, queryOnlineGeoIP, mergeOfflineAndOnlineGeo, fetchShodanInternetDB, fetchLiveRDAP, resolveContextualUtility,
    createConcurrencyQueue,
    encodeLsgpV1, OfflineGeoIPDatabase,
    computeBadgeMorphPlan, renderMorphBadgeHtml, hasBadgeMorphDelta, buildMorphBadgeCss, MORPH_PRESETS,
    normalizeExtensionConfig, getResolvedThemePalette, formatCountryName,
    buildMarkdownSecurityCard, buildCsvReport, buildPageMarkdownDigest, buildHtmlWarRoomReport
} from '../packages/core/src/index.js';
import {
    EXT_I18N_EN, FULL_GOOGLE_LANG_CODES, QUICK_LANGS, SUPPORTED_EXT_LANGS, RTL_LANGS,
    isRtlLang, canonicalizeLangCode, detectSmartAutoLang, resolveExtLang, resolveDisplayLocale,
    computeI18nSourceHash, buildFullLanguageList, createTranslator,
    loadI18nPackFromGzip, resolveDictFromPack
} from '../apps/extension/src/i18n.js';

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

    console.log('=== [Core 9/10] Phase 2.6: Zero-Reflow Resting Mode, Concurrency Queue, 196+ Compressed Offline i18n Pack & RTL ===');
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

    // 3. 196+ Language Compressed Offline Pack (`assets/i18n/packs.json.gz`), Dead-Key Purge, Smart Auto-Detect & RTL
    const packGzPath = path.join(ROOT, 'apps', 'extension', 'assets', 'i18n', 'packs.json.gz');
    assert(fs.existsSync(packGzPath), 'Missing compiled 196+ language pack apps/extension/assets/i18n/packs.json.gz');
    const packGzBytes = fs.readFileSync(packGzPath);
    assert(packGzBytes.length > 200_000 && packGzBytes.length < 700_000, `Expected compact packs.json.gz (200-700 KB), got ${(packGzBytes.length / 1024).toFixed(1)} KB`);
    const pack = await loadI18nPackFromGzip(packGzBytes);
    const packLangKeys = Object.keys(pack.langs);
    assert(packLangKeys.length >= 194, `Expected >=194 canonical packs in packs.json.gz, got ${packLangKeys.length}`);
    const nonAutoCodes = FULL_GOOGLE_LANG_CODES.filter(c => c !== 'auto');
    assert(nonAutoCodes.length >= 196, `Expected >=196 Google lang codes, got ${nonAutoCodes.length}`);
    assert.strictEqual(QUICK_LANGS.length, 7, 'Expected 7 quick-select language chips');
    assert(SUPPORTED_EXT_LANGS.length >= 11);

    // Dead keys stripped from EXT_I18N_EN
    for (const deadKey of ['chkShodan', 'appName', 'tagline', 'offlineDbReady']) {
        assert.strictEqual(Object.prototype.hasOwnProperty.call(EXT_I18N_EN, deadKey), false, `Dead i18n key "${deadKey}" must stay removed`);
    }

    // Verify all 196+ codes resolve cleanly from packs.json.gz with complete keys
    for (const code of nonAutoCodes) {
        const res = resolveDictFromPack(pack, code);
        assert(res.dict && typeof res.dict.studioTitle === 'string' && res.dict.studioTitle.length > 0, `Missing translation for ${code}`);
    }
    const enKeys = Object.keys(EXT_I18N_EN);
    const spotlightLangs = ['en', 'zh-TW', 'zh-CN', 'ja', 'ko', 'de', 'fr', 'es', 'pt-BR', 'ru', 'ar', 'he', 'is', 'vi', 'hi'];
    for (const lc of spotlightLangs) {
        const { dict, matchedCode } = resolveDictFromPack(pack, lc);
        assert.strictEqual(matchedCode, lc, `Expected exact pack match for ${lc}, got ${matchedCode}`);
        for (const k of enKeys) {
            assert(typeof dict[k] === 'string' && dict[k].length > 0, `Missing i18n key "${k}" in "${lc}"`);
        }
    }
    assert(resolveDictFromPack(pack, 'zh-TW').dict.studioTitle.includes('LinkScope'), 'zh-TW studioTitle must preserve LinkScope brand');
    assert(resolveDictFromPack(pack, 'zh-CN').dict.studioTitle.includes('LinkScope'), 'zh-CN studioTitle must preserve LinkScope brand');
    assert.strictEqual(resolveDictFromPack(pack, 'iw').matchedCode, 'he', 'Legacy alias iw must map to he');
    assert.strictEqual(resolveDictFromPack(pack, 'jw').matchedCode, 'jv', 'Legacy alias jw must map to jv');
    assert.strictEqual(resolveDictFromPack(pack, 'zh-HK').matchedCode, 'zh-TW', 'zh-HK must map to zh-TW');

    // Verify all 10 Chrome/Firefox _locales/*/messages.json include v2.3.0 context menus & commands
    for (const lc of ['en', 'zh-TW', 'zh-CN', 'ja', 'ko', 'de', 'fr', 'es', 'pt-BR', 'ru']) {
        const localeDir = lc.replace('-', '_');
        const msgFile = path.join(ROOT, 'apps', 'extension', '_locales', localeDir, 'messages.json');
        assert(fs.existsSync(msgFile), `Missing _locales/${localeDir}/messages.json`);
        const parsedMsgs = JSON.parse(fs.readFileSync(msgFile, 'utf8'));
        for (const reqKey of ['extName', 'ctxInspectWarRoom', 'ctxOpenStudio', 'ctxExportHtml', 'ctxClearCache', 'cmdToggleStudio']) {
            assert(parsedMsgs[reqKey]?.message, `Missing _locales/${localeDir}/messages.json key "${reqKey}"`);
        }
    }

    // RTL detection, smart auto-detect, Intl.DisplayNames preservation, and unlisted custom BCP-47 tag fallback
    for (const rtlTag of ['ar', 'ar-EG', 'he', 'iw', 'fa', 'ur', 'yi', 'ps', 'sd', 'ug', 'ckb']) {
        assert.strictEqual(isRtlLang(rtlTag), true, `Expected ${rtlTag} to be RTL`);
    }
    for (const ltrTag of ['en', 'zh-TW', 'ja', 'de', 'fr', 'ru', '']) {
        assert.strictEqual(isRtlLang(ltrTag), false, `Expected ${ltrTag} to be LTR`);
    }
    assert.strictEqual(detectSmartAutoLang(['en-US', 'zh-TW'], 'en'), 'zh-TW');
    assert.strictEqual(detectSmartAutoLang(['en-US'], 'zh-Hant'), 'zh-TW');
    assert.strictEqual(detectSmartAutoLang(['de-DE'], 'en'), 'de-DE');

    const jaPack = resolveDictFromPack(pack, 'ja-JP');
    const jaAuto = createTranslator('auto', 'ja-JP', jaPack.dict);
    assert.strictEqual(jaAuto.lang, 'ja');
    assert.strictEqual(jaAuto.locale, 'ja-JP');
    assert.strictEqual(jaAuto.rtl, false);
    assert.strictEqual(formatCountryName('US', 'United States', { lang: jaAuto.locale }), 'アメリカ合衆国');

    const arPack = resolveDictFromPack(pack, 'ar-EG');
    const arCustom = createTranslator('auto', 'en-US', arPack.dict, { customLangInput: 'ar-EG' });
    assert.strictEqual(arCustom.lang, 'ar');
    assert.strictEqual(arCustom.locale, 'ar-EG');
    assert.strictEqual(arCustom.rtl, true);
    assert(arCustom.t('saveApplyBtn') !== EXT_I18N_EN.saveApplyBtn, 'Arabic pack must translate saveApplyBtn');
    assert.strictEqual(arCustom.t('btnImportCfg'), 'استيراد JSON', 'Arabic btnImportCfg must preserve JSON acronym consistently');
    assert.strictEqual(arCustom.t('importApplyBtn'), 'تطبيق JSON', 'Arabic importApplyBtn must preserve JSON acronym consistently');
    assert(arCustom.t('toastCopiedMdBrief').includes('Markdown'), 'Arabic toastCopiedMdBrief must preserve Markdown (not price discount)');
    assert(arCustom.t('customLangPlaceholder').includes('is'), 'Arabic customLangPlaceholder must preserve ISO code "is"');
    assert.strictEqual(arCustom.t('shodanPortsLabel'), 'المنافذ المفتوحة', 'Arabic shodanPortsLabel must translate cleanly as Open Ports');
    assert(arCustom.t('chkStripTrackers').includes('إزالة'), 'Arabic chkStripTrackers must translate Strip as remove (not ribbon)');
    assert(!arCustom.t('animGlide').includes('الربيع'), 'Arabic animGlide must not translate Spring as season');
    assert.strictEqual(isRtlLang('dv'), true, 'Dhivehi (dv) must be detected as RTL');
    assert.strictEqual(isRtlLang('nqo'), true, "N'Ko (nqo) must be detected as RTL");
    for (const code of ['he', 'fa', 'ja', 'ko', 'de', 'fr', 'es', 'ru', 'pt-BR']) {
        const d = resolveDictFromPack(pack, code).dict;
        assert(d.customLangPlaceholder.includes('zh-HK') && /\bis\b/.test(d.customLangPlaceholder),
            `${code} customLangPlaceholder must preserve ISO codes zh-HK and is, got "${d.customLangPlaceholder}"`);
    }
    assert.strictEqual(resolveDictFromPack(pack, 'he').dict.waybackBtn, 'Wayback');
    assert.strictEqual(resolveDictFromPack(pack, 'fa').dict.waybackBtn, 'Wayback');
    assert.strictEqual(resolveDictFromPack(pack, 'ur').dict.waybackBtn, 'Wayback');

    // Unlisted custom BCP-47 tag (e.g. Swiss German `gsw-CH`) falls back cleanly to EN UI while preserving locale for Intl.DisplayNames
    const gswPack = resolveDictFromPack(pack, 'gsw-CH');
    assert.strictEqual(gswPack.matchedCode, 'en');
    assert.strictEqual(gswPack.exactMatch, false);
    const gswTr = createTranslator('auto', 'en-US', gswPack.dict, { customLangInput: 'gsw-CH' });
    assert.strictEqual(gswTr.locale, 'gsw-CH');
    assert.strictEqual(gswTr.rtl, false);
    assert.strictEqual(resolveExtLang('zh-Hant-HK'), 'zh-TW');
    assert.strictEqual(resolveDisplayLocale('auto', 'vi-VN'), 'vi-VN');
    assert(/^[0-9a-f]{8}$/.test(computeI18nSourceHash()), 'computeI18nSourceHash must return 8-char hex');
    assert(buildFullLanguageList('en').length >= 197, 'buildFullLanguageList must return Auto + >=196 languages');

    // 4. Numeric zero preservation & config key whitelisting / theme + relay sanitization
    const zeroCfg = normalizeExtensionConfig({
        hoverDelay: 0, badgeRadius: 0, uiTheme: 'evil-injection', badgeTheme: 'bad',
        triggerStyle: 'invalid-style', i18nRelayUrl: 'http://insecure.example/tr',
        customLangInput: 'ar-EG', unknownJunkKey: 'shouldStrip'
    });
    assert.strictEqual(zeroCfg.hoverDelay, 0, 'hoverDelay: 0 must not snap back to 160ms');
    assert.strictEqual(zeroCfg.badgeRadius, 0, 'badgeRadius: 0 must not snap back to 6px');
    assert.strictEqual(zeroCfg.uiTheme, 'auto', 'Invalid uiTheme must sanitize to auto');
    assert.strictEqual(zeroCfg.badgeTheme, 'auto', 'Invalid badgeTheme must sanitize to auto');
    assert.strictEqual(zeroCfg.triggerStyle, 'dock', 'Invalid triggerStyle must sanitize to dock');
    assert.strictEqual(zeroCfg.i18nRelayUrl, '', 'Non-HTTPS i18nRelayUrl must be rejected');
    assert.strictEqual(zeroCfg.customLangInput, 'ar-EG', 'Valid customLangInput must be preserved');
    assert.strictEqual(Object.prototype.hasOwnProperty.call(zeroCfg, 'unknownJunkKey'), false, 'Unknown imported config keys must be stripped');
    const validRelayCfg = normalizeExtensionConfig({ triggerStyle: 'pill', i18nRelayUrl: 'https://relay.example.dev/translate', i18nRelayUrl2: 'x', lang: '<img src=x>', customLangInput: 'zh_HK' });
    assert.strictEqual(validRelayCfg.triggerStyle, 'pill');
    assert.strictEqual(validRelayCfg.i18nRelayUrl, 'https://relay.example.dev/translate');
    assert.strictEqual(validRelayCfg.lang, 'auto', 'Invalid HTML-injection lang must sanitize to auto');
    assert.strictEqual(validRelayCfg.customLangInput, 'zh-HK', 'Underscore customLangInput zh_HK must normalize to zh-HK');
    const zeroRadiusCss = buildMorphBadgeCss(zeroCfg);
    assert(zeroRadiusCss.includes('border-radius: 0px'), 'buildMorphBadgeCss must preserve 0px border-radius');
    assert(zeroRadiusCss.includes('direction: ltr') && zeroRadiusCss.includes('unicode-bidi: isolate'), 'Inline badge CSS must isolate LTR direction on RTL pages');
    console.log(`✓ Zero-reflow resting mode, concurrency queue, ${packLangKeys.length}-lang packs.json.gz, RTL & config sanitization passed.`);

    console.log('=== [Core 10/10] Regression Tests: Country/City PoP Reconciliation, Translator-Exclusion Shield, Google Ping & detectPhishing ===');
    // 1. User Screenshot Bug #1: AWS CloudFront 3.169.55.118 (Offline US RIR vs Physical TW Taipei PoP)
    const mergedCfPoP = mergeOfflineAndOnlineGeo({
        ip: '3.169.55.118',
        offlineHit: { code: 'us', isp: 'AMAZON-02 - Amazon.com, Inc.', asn: 'AS16509' },
        online: { ip: '3.169.55.118', code: 'tw', rawCountry: 'Taiwan', city: 'Taipei', isp: 'Amazon.com, Inc.', asn: 'AS16509', source: 'online:ipwho' }
    });
    assert.strictEqual(mergedCfPoP.code, 'tw', 'Physical PoP GeoIP must reconcile code to TW so US flag is NEVER paired with Taipei');
    assert.strictEqual(mergedCfPoP.rawCountry, 'Taiwan');
    assert.strictEqual(mergedCfPoP.city, 'Taipei');
    assert.strictEqual(mergedCfPoP.geoSource, 'offline:lsgp+city');

    // Reject mismatched online.ip (e.g. proxy returning requester IP instead of queried IP)
    const rejectedMismatch = mergeOfflineAndOnlineGeo({
        ip: '3.169.55.118',
        offlineHit: { code: 'us', isp: 'AMAZON-02', asn: 'AS16509' },
        online: { ip: '114.32.10.20', code: 'tw', rawCountry: 'Taiwan', city: 'Taipei', source: 'online:ipwho' }
    });
    assert.strictEqual(rejectedMismatch.code, 'us', 'Mismatched online.ip must be ignored');
    assert.strictEqual(rejectedMismatch.city, '-', 'Mismatched online.ip must NEVER attach requester city Taipei');

    // Never inherit stale city across differing countries
    const noStaleCrossCountry = mergeOfflineAndOnlineGeo({
        ip: '3.169.55.118',
        offlineHit: { code: 'tw', isp: 'HiNet', asn: 'AS3462' },
        existing: { ip: '3.169.55.118', code: 'us', rawCountry: 'United States', city: 'Ashburn' }
    });
    assert.strictEqual(noStaleCrossCountry.code, 'tw');
    assert.strictEqual(noStaleCrossCountry.city, '-', 'Must not inherit US city Ashburn onto TW offline hit');

    // Preserve already-reconciled physical PoP (+city) when online lookup is skipped/null (never regress to RIR US!)
    const preserveReconciledPop = mergeOfflineAndOnlineGeo({
        ip: '3.169.55.118',
        offlineHit: { code: 'us', isp: 'AMAZON-02', asn: 'AS16509' },
        online: null,
        existing: { ip: '3.169.55.118', code: 'tw', rawCountry: 'Taiwan', city: 'Taipei', geoSource: 'offline:lsgp+city' }
    });
    assert.strictEqual(preserveReconciledPop.code, 'tw', 'Already-reconciled physical PoP must not regress to RIR country');
    assert.strictEqual(preserveReconciledPop.city, 'Taipei');

    // Non-physical RDAP fallback must NOT mislabel offlineHit as offline:lsgp+city, AND must preserve an already-reconciled +city PoP!
    const rdapNonPhysical = mergeOfflineAndOnlineGeo({
        ip: '3.169.55.118',
        offlineHit: { code: 'us', isp: 'AMAZON-02', asn: 'AS16509' },
        online: { ip: '3.169.55.118', code: 'us', rawCountry: 'US', city: '-', source: 'online:rdap' }
    });
    assert.strictEqual(rdapNonPhysical.geoSource, 'offline:lsgp', 'RDAP fallback without physical city must keep geoSource=offline:lsgp');
    const rdapPreserveExistingPop = mergeOfflineAndOnlineGeo({
        ip: '3.169.55.118',
        offlineHit: { code: 'us', isp: 'AMAZON-02', asn: 'AS16509' },
        online: { ip: '3.169.55.118', code: 'us', rawCountry: 'US', city: '-', source: 'online:rdap' },
        existing: { ip: '3.169.55.118', code: 'tw', rawCountry: 'Taiwan', city: 'Taipei', geoSource: 'offline:lsgp+city' }
    });
    assert.strictEqual(rdapPreserveExistingPop.code, 'tw');
    assert.strictEqual(rdapPreserveExistingPop.geoSource, 'offline:lsgp+city', 'RDAP fallback must NOT downgrade existing reconciled +city geoSource');

    // queryOnlineGeoIP() must reject mismatched data.ip from ipwho.is, fall back cleanly to freeipapi & normalize "Unknown" city
    const onlineValidated = await queryOnlineGeoIP('3.169.55.118', {
        httpFetch: async (url) => {
            if (url.includes('ipwho.is')) {
                return { status: 200, text: JSON.stringify({ success: true, ip: '114.32.10.20', country_code: 'TW', country: 'Taiwan', city: 'Taipei' }) };
            }
            if (url.includes('free.freeipapi.com')) {
                return { status: 200, text: JSON.stringify({ ipAddress: '3.169.55.118', countryCode: 'US', countryName: 'United States', cityName: 'Ashburn', asn: '16509', asnOrganization: 'Amazon.com' }) };
            }
            return { status: 404, text: '{}' };
        }
    });
    assert.strictEqual(onlineValidated?.source, 'online:freeipapi', 'queryOnlineGeoIP must reject mismatched ipwho.is IP and fall back to freeipapi');
    assert.strictEqual(onlineValidated?.code, 'us');
    assert.strictEqual(onlineValidated?.city, 'Ashburn');

    const normalizedUnknownCity = await queryOnlineGeoIP('1.1.1.1', {
        httpFetch: async () => ({ status: 200, text: JSON.stringify({ success: true, ip: '1.1.1.1', country_code: 'AU', country: 'Australia', city: 'Unknown' }) })
    });
    assert.strictEqual(normalizedUnknownCity?.city, '-', 'Placeholder city "Unknown" must normalize to "-"');

    // 2. User Screenshot Bug #2: Translator-Exclusion Shield (prevents "123ms 123毫秒" bilingual translator corruption)
    const shieldHtml = renderMorphBadgeHtml(sampleInfo, MORPH_PRESETS.country_telemetry, { isHttp: true, encryptTip: 'Unencrypted HTTP link' });
    assert(shieldHtml.includes('translate="no"'), 'Badge markup must carry translate="no"');
    assert(shieldHtml.includes('notranslate'), 'Badge markup must carry class="notranslate"');
    assert(shieldHtml.includes('title="Unencrypted HTTP link"'), 'HTTP warning pill must include encryptTip title attribute');
    const shieldCss = buildMorphBadgeCss(MORPH_PRESETS.country_telemetry);
    assert(shieldCss.includes('.immersive-translate-target-wrapper'), 'Badge CSS must defensively hide injected bilingual translator wrappers');
    assert(shieldCss.includes('[data-immersive-translate-translation-element-mark]'), 'Badge CSS must hide marked bilingual translator nodes');
    assert(shieldCss.includes('[class*="kiss-translator"]'), 'Badge CSS must hide Kiss Translator wrappers');

    // 3. computeLinkRisk() must honor detectPhishing: false
    const phishDisabledRisk = computeLinkRisk({ domain: 'xn--pple-43d.com', url: 'https://xn--pple-43d.com/', detectPhishing: false });
    assert.strictEqual(phishDisabledRisk.score, 0, 'computeLinkRisk must score 0 when detectPhishing: false');
    assert.strictEqual(phishDisabledRisk.level, 'safe');
    const phishEnabledRisk = computeLinkRisk({ domain: 'xn--pple-43d.com', url: 'https://xn--pple-43d.com/', detectPhishing: true });
    assert(phishEnabledRisk.score >= 55, 'computeLinkRisk must flag punycode when detectPhishing: true');

    // 4. Google `ping` attribute hop extraction (real SERP link: destination in href, click-tracker in ping="/url?...")
    const pingRes = resolveUrlStatic('https://docs.example.org/guide?utm_source=google&id=9', {
        pingAttr: '/url?sa=t&source=web&url=https%3A%2F%2Fdocs.example.org%2Fguide',
        pageHost: 'www.google.com'
    });
    assert.strictEqual(pingRes.finalUrl, 'https://docs.example.org/guide?id=9', 'Google ping link must clean destination URL & strip utm_source');
    assert.strictEqual(pingRes.isRedirect, true);
    assert.deepStrictEqual(pingRes.hops, ['www.google.com', 'docs.example.org'], 'Google ping hop must prepend www.google.com before destination');
    assert.strictEqual(pingRes.strippedCount, 1);
    console.log('✓ Screenshot bug regressions (GeoIP PoP reconciliation + Translator shield), detectPhishing & Google ping passed.');

    console.log('\n🎉 ALL 10 @linkscope/core UNIT SUITES PASSED (100%)!');
}

main().catch(err => {
    console.error('❌ CORE TEST FAILED:', err);
    process.exit(1);
});

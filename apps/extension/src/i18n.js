// LinkScope MV3 Extension — Lean 196+ Language Localization Runtime & Catalog
// Compiled 194-language offline pack lives in `assets/i18n/packs.json.gz` (lazy-loaded once in Background SW).
// Keeps content.bundle.js ultra-lightweight while supporting all 196+ languages, RTL, Intl.DisplayNames & custom BCP-47 tags.

export const FULL_GOOGLE_LANG_CODES = Object.freeze([
    'auto', 'zh-TW', 'zh-CN', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'ru', 'pt', 'pt-BR', 'it', 'ar', 'vi', 'th', 'hi', 'nl', 'pl', 'uk', 'tr',
    'af', 'ak', 'am', 'as', 'ay', 'az', 'be', 'bg', 'bho', 'bm', 'bn', 'bs', 'ca', 'ceb', 'ckb', 'co', 'cs', 'cy', 'da', 'doi',
    'dv', 'ee', 'el', 'eo', 'et', 'eu', 'fa', 'fi', 'fy', 'ga', 'gd', 'gl', 'gn', 'gom', 'gu', 'ha', 'haw', 'he', 'hmn', 'hr',
    'ht', 'hu', 'hy', 'id', 'ig', 'ilo', 'is', 'iw', 'jv', 'jw', 'ka', 'kk', 'km', 'kn', 'kri', 'ku', 'ky', 'la', 'lb', 'lg',
    'ln', 'lo', 'lt', 'lus', 'lv', 'mai', 'mg', 'mi', 'mk', 'ml', 'mn', 'mni-Mtei', 'mr', 'ms', 'mt', 'my', 'ne', 'no', 'nso', 'ny',
    'om', 'or', 'pa', 'ps', 'qu', 'ro', 'rw', 'sa', 'sd', 'si', 'sk', 'sl', 'sm', 'sn', 'so', 'sq', 'sr', 'st', 'su', 'sv',
    'sw', 'ta', 'te', 'tg', 'ti', 'tk', 'tl', 'ts', 'tt', 'ug', 'ur', 'uz', 'xh', 'yi', 'yo', 'zu',
    'ab', 'ace', 'ach', 'aa', 'ban', 'bcl', 'bem', 'bjn', 'ch', 'crh', 'din', 'dzo', 'fj', 'fon', 'fur', 'gaa', 'hil', 'hrx', 'iu',
    'kbd', 'kea', 'kg', 'kha', 'kmb', 'kr', 'lmo', 'luo', 'mad', 'mak', 'mfe', 'min', 'mos', 'new', 'nqo', 'nr', 'nus', 'oc',
    'pag', 'pam', 'pap', 'raj', 'rom', 'rn', 'rup', 'sc', 'scn', 'sg', 'shn', 'ss', 'sus', 'szl', 'tet', 'tiv', 'tpi', 'tum',
    'ty', 'udm', 'vec', 'war', 'wo', 'zap'
]);

export const QUICK_LANGS = Object.freeze([
    { code: 'auto', flag: '', label: 'Auto' },
    { code: 'zh-TW', flag: 'TW', label: '繁體中文' },
    { code: 'zh-CN', flag: 'CN', label: '简体中文' },
    { code: 'en', flag: 'US', label: 'English' },
    { code: 'ja', flag: 'JP', label: '日本語' },
    { code: 'ko', flag: 'KR', label: '한국어' },
    { code: 'es', flag: 'ES', label: 'Español' }
]);

export const SUPPORTED_EXT_LANGS = Object.freeze([
    { code: 'auto', label: 'Auto (Browser)' },
    { code: 'en', label: 'English' },
    { code: 'zh-TW', label: '繁體中文' },
    { code: 'zh-CN', label: '简体中文' },
    { code: 'ja', label: '日本語' },
    { code: 'ko', label: '한국어' },
    { code: 'de', label: 'Deutsch' },
    { code: 'fr', label: 'Français' },
    { code: 'es', label: 'Español' },
    { code: 'pt-BR', label: 'Português (BR)' },
    { code: 'ru', label: 'Русский' },
    { code: 'ar', label: 'العربية' }
]);

export const RTL_LANGS = new Set(['ar', 'he', 'iw', 'fa', 'ur', 'yi', 'ps', 'sd', 'ug', 'ckb', 'dv', 'nqo']);

export const LANG_ALIAS_MAP = Object.freeze({
    'iw': 'he',
    'jw': 'jv',
    'zh': 'zh-CN',
    'zh-sg': 'zh-CN',
    'zh-hans': 'zh-CN',
    'zh-cn': 'zh-CN',
    'zh-tw': 'zh-TW',
    'zh-hk': 'zh-TW',
    'zh-mo': 'zh-TW',
    'zh-hant': 'zh-TW',
    'pt-br': 'pt-BR',
    'mni-mtei': 'mni-Mtei'
});

export const EXT_I18N_EN = Object.freeze({
    activeTabFallback: 'Active Tab',
    openWarRoom: 'Open War-Room Side Panel',
    openInPageStudio: 'In-Page Studio',
    studioTitle: 'LinkScope Studio',
    rescanPage: 'Rescan',
    toggleSiteExclude: 'Exclude This Site',
    siteExcluded: 'Site Excluded (Click to Re-enable)',
    statLinks: 'Links',
    statCountries: 'Countries',
    statCloud: 'Cloud/CDN',
    statRisks: 'Risk Alerts',
    // 4 Tabs
    tabMorph: 'Display',
    tabStyle: 'Themes',
    tabSecurity: 'Security',
    tabLangData: 'Lang & Data',
    // Onboarding Tip
    onboardTitle: 'Quick Start — 3 LinkScope Superpowers',
    onboardTip1: 'Zero-Reflow Morph Badges: Hover any flag pill to expand IP, City, Cloud & Ping with 0px shift.',
    onboardTip2: 'In-Page Studio: Press Alt+S or click the edge-docked tab on any webpage to customize live.',
    onboardTip3: 'Live War-Room: Open the Side Panel for threat posture, topology map & HTML/CSV/MD exports.',
    onboardDismiss: 'Got it',
    // Display / Morph Studio
    morphPresetLabel: 'Kinetic Morph Preset',
    presetStealthFull: 'Stealth Flag → Full',
    presetCountryTelemetry: 'Country → Full',
    presetCyberSwap: 'Country ⇄ IP & Cloud',
    presetClassicStatic: 'Classic Static',
    normalModeFields: 'Normal Mode (Resting)',
    expandedModeFields: 'Expanded Mode (Morphed)',
    morphTriggerLabel: 'Morph Trigger Condition',
    trigHoverBadge: 'Hover on Badge (Recommended)',
    trigHoverLink: 'Hover on Link or Badge',
    trigAltHover: 'Hold Alt + Hover',
    trigClickToggle: 'Click Badge to Toggle',
    trigAlwaysExpanded: 'Always Expanded',
    trigOff: 'Disabled (Normal Only)',
    morphAnimLabel: 'Transition Motion',
    animGlide: 'Spring Glide (260ms)',
    animSnap: 'Elastic Snap (185ms)',
    animCinematic: 'Cinematic Unfold (380ms)',
    animInstant: 'Instant (0ms)',
    morphStyleLabel: 'Morph Aesthetic',
    styleAurora: 'Aurora Glass Glow',
    stylePrism: 'Prism Accent Rail',
    styleNeon: 'Cyber Neon Halo',
    styleMinimal: 'Minimal Hairline',
    liveMorphPreview: 'Live Zero-Reflow Morph Preview',
    hoverToTestMorph: 'Hover pill or click toggle — 0px layout shift',
    previewToggleBtn: 'Test Morph',
    fldFlag: 'Flag',
    fldCountry: 'Country',
    fldCity: 'City',
    fldIp: 'IP',
    fldCloud: 'Cloud',
    fldPing: 'Ping',
    badgePosLabel: 'Badge Position',
    optPosAfter: 'After Link (Default)',
    optPosBefore: 'Before Link',
    hoverCardSection: 'Hover Intelligence Card',
    hoverModeLabel: 'Hover Card Trigger',
    optHoverAlways: 'Hover Link or Badge',
    optHoverBadge: 'Hover/Click Badge Only',
    optHoverAlt: 'Hold Alt + Hover',
    optHoverDisabled: 'Disabled',
    hoverDelayLabel: 'Hover Delay',
    cardDensityLabel: 'Card Density',
    optDensityCompact: 'Compact (310px)',
    optDensityStandard: 'Standard (360px)',
    optDensityWide: 'Wide (410px)',
    cardModulesLabel: 'Hover Card Modules',
    modHops: 'Redirect Chain',
    modCname: 'CNAME',
    modIsp: 'ISP / ASN',
    modShodan: 'Shodan CVEs',
    modActions: 'OSINT Actions',
    modTips: 'Utility Bar',
    // Themes & Style
    uiThemeLabel: 'UI Theme',
    optThemeAuto: 'Auto (Follow Page/System)',
    optThemeObsidian: 'Obsidian Dark',
    optThemeFrosted: 'Frosted Light',
    optThemeCyber: 'Cyber Neon',
    optThemeMinimal: 'Minimal Monochrome',
    badgeThemeLabel: 'Inline Badge Surface',
    optBadgeAuto: 'Auto-Adapt',
    optBadgeDark: 'Dark Slate',
    optBadgeLight: 'Light Crisp',
    optBadgeGlass: 'Frosted Glass',
    accentLabel: 'Accent Color',
    fontSizeLabel: 'Font Size',
    radiusLabel: 'Border Radius',
    opacityLabel: 'Badge Opacity',
    triggerStyleLabel: 'Floating Studio Trigger',
    optTrigDock: 'Edge-Docked Tab (Default)',
    optTrigPill: 'Draggable Pill Button',
    optTrigDot: 'Minimal Draggable Dot',
    optTrigHidden: 'Hidden (Alt+S / Toolbar)',
    // Security & Redirects
    chkBadgeEnable: 'Show inline Shadow DOM badges',
    chkUnwrap: 'Unwrap redirects (OAuth/Login/Share safe)',
    chkProbeShorteners: 'Probe opaque shorteners on hover (bit.ly / t.co)',
    chkStripTrackers: 'Strip tracking parameters (utm/fbclid/gclid)',
    chkRewrite: 'Rewrite page links to clean URLs',
    chkFilterVisual: 'Visual purity filter (skip navbars & icons)',
    chkExternal: 'External links only (eTLD+1)',
    chkPhish: 'Flag Punycode homograph phishing',
    chkEnrichCity: 'Smart Hybrid online City enrichment (24h cache)',
    dohLabel: 'DNS-over-HTTPS Engine',
    blacklistLabel: 'Excluded Domains (one per line)',
    blacklistPlaceholder: 'e.g. facebook.com\nintranet.corp',
    btnExcludeCurrent: 'Exclude Current Site',
    btnEnableCurrent: 'Re-enable Current Site',
    // Language & Data
    langLabel: 'Interface Language (196+ Languages)',
    langSearchPlaceholder: 'Search 196+ languages or ISO code (e.g. ja, ar, is)...',
    customLangLabel: 'Custom ISO / BCP-47 Tag',
    customLangPlaceholder: 'e.g. zh-HK, pt-BR, ar-EG, sa, is...',
    i18nRelayLabel: 'Optional Custom Translation Relay (HTTPS)',
    i18nRelayPlaceholder: 'https://your-relay.workers.dev/translate',
    nameFormatLabel: 'Country Name Format',
    optFmtLocal: 'Localized Native Name',
    optFmtBilingual: 'Localized + English',
    optFmtEn: 'English Only',
    optFmtCode: 'ISO Code (US / TW / JP)',
    localePreviewLabel: 'Country Name Preview',
    dataMgmtLabel: 'Cache & Configuration',
    cacheStatsLabel: 'Cached Domains',
    offlineDbLabel: 'Offline BGP DB',
    btnClearCache: 'Clear Cache',
    btnExportCfg: 'Export JSON',
    btnImportCfg: 'Import JSON',
    btnResetCfg: 'Reset Defaults',
    btnExportHtml: 'Export HTML War-Room',
    btnExportCsv: 'Export CSV',
    saveApplyBtn: 'Save & Apply',
    importModalTitle: 'Paste LinkScope JSON Configuration',
    importModalPlaceholder: 'Paste exported JSON configuration here...',
    importApplyBtn: 'Apply JSON',
    importCancelBtn: 'Cancel',
    importFileBtn: 'Load JSON File',
    toastSettingsSaved: 'Settings saved & applied',
    toastCacheCleared: 'Domain & Shodan cache cleared',
    toastConfigExported: 'Configuration exported',
    toastConfigCopied: 'Configuration exported & copied',
    toastConfigImported: 'Configuration imported',
    toastConfigInvalid: 'Invalid configuration JSON',
    toastConfigReset: 'Default settings restored',
    // Hover card strings
    loading: 'Resolving endpoint & 0ms offline GeoIP...',
    unknown: 'Unknown',
    resolveFailed: 'Unable to resolve IP for',
    targetDomain: 'Destination',
    cnameAlias: 'CNAME',
    ip: 'Server IP',
    isp: 'ISP / ASN',
    city: 'Location',
    ping: 'Latency',
    riskScore: 'Risk Score',
    noRisks: 'No risks detected',
    offlineLocalTag: '0ms Local',
    offlineLocalTitle: 'Resolved from local <2MB LSGP binary DB',
    trackersRemoved: 'Trackers stripped',
    phishingAlert: '⚠️ Suspected Punycode Homograph Phishing Domain',
    redirectUnwrapped: 'Unwrapped',
    pinTip: 'Pin / Unpin card (Esc to close)',
    whoisDomainBtn: 'Whois',
    whoisIpBtn: 'BGP / IP',
    vtBtn: 'VirusTotal',
    shodanBtn: 'Shodan',
    waybackBtn: 'Wayback',
    rdapBtn: '⚡ Live RDAP',
    rdapQuerying: 'Querying RIR RDAP Registry...',
    rdapUnavailable: 'RDAP details unavailable',
    rdapNetName: 'NetName',
    rdapIpRange: 'IP Range',
    rdapUpdated: 'Updated',
    directBtn: '🚀 Direct Open',
    warRoomBtn: '🛡️ War-Room',
    warRoomPinToast: 'Domain pinned — click LinkScope icon to open War-Room',
    copyClean: 'Copy URL',
    copyIp: 'Copy IP',
    copyMarkdown: 'Copy MD Card',
    cleanUrlCopied: 'Clean URL copied',
    ipCopied: 'Server IP copied: ',
    markdownCopied: 'Markdown Security Card copied',
    shodanPortsLabel: 'Open Ports',
    shodanScanning: 'Querying Shodan InternetDB via Service Worker...',
    shodanNone: 'No exposed services indexed',
    shodanUnavailable: 'Shodan intel unavailable',
    shodanZeroCves: '0 known CVEs',
    encryptTip: 'Unencrypted HTTP link (plaintext)',
    cloudTip: 'Open official cloud/CDN homepage',
    icannLookupBtn: 'ICANN',
    priceHistoryBtn: 'Prices',
    gameDealBtn: 'SteamDB',
    sslAuditBtn: 'SSL Audit',
    urlscanBtn: 'URLScan',
    barEcom: 'Price History: Inspect product trends ↗',
    barGaming: 'Game Intel: Check SteamDB / Deal history ↗',
    barSecurity: 'Security Audit: Deep TLS & URLScan check ↗',
    barAudit: 'Domain Lookup: Official ICANN WHOIS ↗',
    // Side panel War-Room strings
    warRoomTitle: 'Link Intelligence War-Room',
    waitingActivePage: 'Waiting for active webpage...',
    noActivePage: 'No active webpage',
    threatPosture: 'Page Threat Posture',
    postureHealthy: 'Healthy · Zero critical risks',
    postureHighRisk: 'high-risk endpoint(s) flagged',
    postureHttp: 'unencrypted HTTP link(s)',
    pillCleaned: 'Cleaned',
    pillCritical: 'Critical',
    countryDistTitle: 'Destination Countries',
    resetFilterBtn: 'Reset',
    topologyTitle: 'Infrastructure Topology Map',
    topoEmpty: 'No external links mapped yet',
    topoNodesUnit: 'nodes',
    topoDomainsUnit: 'domains',
    countriesEmpty: 'No resolved countries yet',
    unresolvedIp: 'Unresolved',
    filterAll: 'All',
    filterRisk: 'High Risk',
    filterHttp: 'HTTP',
    filterRedirect: 'Redirects',
    filterCloud: 'Cloud/CDN',
    searchPlaceholder: 'Filter domains, IPs, ASNs, countries, CVEs...',
    exportHtml: 'HTML War-Room',
    exportCsv: 'CSV',
    exportMd: 'Markdown',
    noLinksYet: 'Navigate or scroll a webpage to populate real-time link telemetry.',
    scanShodanBtn: 'Scan Shodan',
    liveRdapBtn: 'Live RDAP',
    toastRescanning: 'Rescanning active tab...',
    toastExportedHtml: 'Exported HTML War-Room',
    toastExportedCsv: 'Exported CSV',
    toastCopiedMdBrief: 'Copied Markdown Briefing',
    toastDownloadedMdBrief: 'Downloaded Markdown Briefing',
    toastShodanResult: 'Shodan scan complete',
    resourcesTab: 'Recommended Infrastructure & Security Tools (Partner Links)',
    partnerDisclosure: 'Transparent Disclosure: Some links below are partner links that support independent open-source development. Zero ads are ever injected into webpages.'
});

export function isRtlLang(langTag) {
    if (!langTag || typeof langTag !== 'string') return false;
    const base = langTag.trim().toLowerCase().split(/[-_]/)[0];
    return RTL_LANGS.has(base);
}

export function canonicalizeLangCode(rawTag) {
    if (!rawTag || typeof rawTag !== 'string') return 'en';
    const trimmed = rawTag.trim().replace(/_/g, '-');
    if (!trimmed || trimmed.toLowerCase() === 'auto') return 'en';
    const low = trimmed.toLowerCase();
    if (LANG_ALIAS_MAP[low]) return LANG_ALIAS_MAP[low];
    if (low.includes('zh-tw') || low.includes('zh-hk') || low.includes('zh-mo') || low.includes('zh-hant')) return 'zh-TW';
    if (low.startsWith('zh')) return 'zh-CN';
    if (low.startsWith('pt-br')) return 'pt-BR';
    const exactMatch = FULL_GOOGLE_LANG_CODES.find(c => c.toLowerCase() === low);
    if (exactMatch && exactMatch !== 'auto') return exactMatch;
    const base = low.split('-')[0];
    if (LANG_ALIAS_MAP[base]) return LANG_ALIAS_MAP[base];
    const baseMatch = FULL_GOOGLE_LANG_CODES.find(c => c.toLowerCase() === base);
    if (baseMatch && baseMatch !== 'auto') return baseMatch;
    return trimmed;
}

export function detectSmartAutoLang(navOverride = null, docLangOverride = null) {
    let langs = [];
    if (Array.isArray(navOverride) && navOverride.length) {
        langs = navOverride.map(String).filter(Boolean);
    } else if (typeof navOverride === 'string' && navOverride.trim()) {
        langs = [navOverride.trim()];
    } else if (typeof navigator !== 'undefined') {
        if (Array.isArray(navigator.languages) && navigator.languages.length) {
            langs = navigator.languages.map(String).filter(Boolean);
        } else if (navigator.language) {
            langs = [String(navigator.language)];
        }
    }
    for (const l of langs) {
        const lower = l.toLowerCase();
        if (lower.includes('zh-tw') || lower.includes('zh-hk') || lower.includes('zh-mo') || lower.includes('zh-hant')) return 'zh-TW';
        if (lower.includes('zh-cn') || lower.includes('zh-sg') || lower.includes('zh-hans') || lower === 'zh') return 'zh-CN';
    }
    const rawDocLang = typeof docLangOverride === 'string'
        ? docLangOverride
        : (typeof document !== 'undefined' && document.documentElement ? (document.documentElement.lang || '') : '');
    const docLow = rawDocLang.toLowerCase();
    if (docLow.includes('zh-tw') || docLow.includes('zh-hk') || docLow.includes('zh-mo') || docLow.includes('zh-hant')) return 'zh-TW';
    if (docLow.includes('zh-cn') || docLow.includes('zh-sg') || docLow.includes('zh-hans')) return 'zh-CN';
    return langs[0] || rawDocLang || 'en';
}

export function resolveDisplayLocale(configuredLang = 'auto', navOverride = null, customLangInput = '', docLangOverride = null) {
    if (customLangInput && typeof customLangInput === 'string' && customLangInput.trim()) {
        return customLangInput.trim();
    }
    if (configuredLang && configuredLang !== 'auto') {
        return String(configuredLang).trim() || 'en';
    }
    return detectSmartAutoLang(navOverride, docLangOverride) || 'en';
}

export function resolveExtLang(configuredLang = 'auto', navOverride = null, customLangInput = '', docLangOverride = null) {
    const raw = resolveDisplayLocale(configuredLang, navOverride, customLangInput, docLangOverride);
    return canonicalizeLangCode(raw);
}

/**
 * Deterministic lightweight FNV-1a source hash of the English UI dictionary
 * used to key persistent dynamic translation cache entries (`ls_dynamic_i18n_v1`).
 */
export function computeI18nSourceHash(dict = EXT_I18N_EN) {
    let h = 0x811c9dc5;
    const keys = Object.keys(dict).sort();
    for (const k of keys) {
        const chunk = `${k}=${dict[k]}\n`;
        for (let i = 0; i < chunk.length; i++) {
            h ^= chunk.charCodeAt(i);
            h = Math.imul(h, 0x01000193) >>> 0;
        }
    }
    return h.toString(16).padStart(8, '0');
}

const langListMemo = new Map();
export function buildFullLanguageList(uiLangOverride = 'en', navOverride = null, docLangOverride = null) {
    const uiLang = uiLangOverride || detectSmartAutoLang(navOverride, docLangOverride) || 'en';
    const autoDetected = detectSmartAutoLang(navOverride, docLangOverride);
    const memoKey = `${uiLang}|${autoDetected}`;
    if (langListMemo.has(memoKey)) return langListMemo.get(memoKey);

    let displayResolver = null;
    let enResolver = null;
    try { displayResolver = new Intl.DisplayNames([uiLang], { type: 'language' }); } catch (e) {
        try { displayResolver = new Intl.DisplayNames(['en'], { type: 'language' }); } catch (e2) {}
    }
    try { enResolver = new Intl.DisplayNames(['en'], { type: 'language' }); } catch (e) {}

    const list = [{ code: 'auto', name: `🌐 Auto (${autoDetected})`, search: `auto ${autoDetected.toLowerCase()}` }];
    const seen = new Set(['auto']);
    for (const code of FULL_GOOGLE_LANG_CODES) {
        if (seen.has(code)) continue;
        seen.add(code);
        let localName = code;
        let nativeName = '';
        let enName = '';
        try { if (displayResolver) localName = displayResolver.of(code) || code; } catch (e) {}
        try { nativeName = new Intl.DisplayNames([code], { type: 'language' }).of(code) || ''; } catch (e) {}
        try { if (enResolver) enName = enResolver.of(code) || ''; } catch (e) {}
        const label = (nativeName && nativeName.toLowerCase() !== localName.toLowerCase())
            ? `${localName} (${nativeName} / ${code})`
            : `${localName} (${code})`;
        list.push({
            code,
            name: label,
            search: `${localName} ${nativeName} ${enName} ${code}`.toLowerCase()
        });
    }
    langListMemo.set(memoKey, list);
    return list;
}

export function createTranslator(configuredLang = 'auto', navOverride = null, externalDict = null, opts = {}) {
    const customLang = opts.customLangInput || '';
    const docLang = opts.docLang || null;
    const locale = resolveDisplayLocale(configuredLang, navOverride, customLang, docLang);
    const lang = canonicalizeLangCode(locale);
    const rtl = isRtlLang(locale) || isRtlLang(lang);
    const dict = (externalDict && typeof externalDict === 'object') ? externalDict : EXT_I18N_EN;
    return {
        lang,
        locale,
        rtl,
        t: (key) => (typeof dict[key] === 'string' && dict[key]) ? dict[key] : (EXT_I18N_EN[key] || key)
    };
}

/**
 * Decompress & parse `assets/i18n/packs.json.gz` using native Web DecompressionStream (Chrome/Edge/Firefox/Node 24+).
 */
export async function loadI18nPackFromGzip(gzipBytes) {
    if (typeof DecompressionStream === 'undefined') {
        throw new Error('DecompressionStream is unavailable in this environment');
    }
    const stream = new Blob([gzipBytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const text = await new Response(stream).text();
    const pack = JSON.parse(text);
    if (!pack || !Array.isArray(pack.keys) || !pack.langs || typeof pack.langs !== 'object') {
        throw new Error('Invalid i18n pack format');
    }
    return pack;
}

/**
 * Reconstruct a flat `{ [key]: string }` dictionary from a loaded `packs.json.gz` bundle.
 */
export function resolveDictFromPack(pack, requestedTag) {
    if (!pack || !Array.isArray(pack.keys) || !pack.langs) {
        return { matchedCode: 'en', exactMatch: false, dict: { ...EXT_I18N_EN } };
    }
    const raw = String(requestedTag || 'en').trim().replace(/_/g, '-');
    const low = raw.toLowerCase();
    const aliases = pack.aliases || LANG_ALIAS_MAP;

    let candidate = raw;
    if (aliases[low]) candidate = aliases[low];
    else if (low.includes('zh-tw') || low.includes('zh-hk') || low.includes('zh-mo') || low.includes('zh-hant')) candidate = 'zh-TW';
    else if (low.startsWith('zh')) candidate = 'zh-CN';
    else if (low.startsWith('pt-br')) candidate = 'pt-BR';

    let matchedCode = '';
    let exactMatch = false;

    if (pack.langs[candidate]) {
        matchedCode = candidate;
        exactMatch = true;
    } else {
        const ciKey = Object.keys(pack.langs).find(k => k.toLowerCase() === candidate.toLowerCase());
        if (ciKey) {
            matchedCode = ciKey;
            exactMatch = true;
        } else {
            const base = low.split('-')[0];
            const mappedBase = aliases[base] || base;
            if (pack.langs[mappedBase]) {
                matchedCode = mappedBase;
                exactMatch = !raw.includes('-');
            }
        }
    }

    const enArr = pack.langs.en || [];
    const targetArr = matchedCode ? pack.langs[matchedCode] : null;
    const dict = { ...EXT_I18N_EN };
    for (let i = 0; i < pack.keys.length; i++) {
        const k = pack.keys[i];
        const v = (targetArr && typeof targetArr[i] === 'string' && targetArr[i])
            ? targetArr[i]
            : (typeof enArr[i] === 'string' && enArr[i] ? enArr[i] : EXT_I18N_EN[k]);
        if (v) dict[k] = v;
    }

    return {
        matchedCode: matchedCode || 'en',
        exactMatch,
        dict
    };
}

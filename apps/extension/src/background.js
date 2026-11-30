// LinkScope MV3 Background Service Worker
// - 0ms Local Offline GeoIP/ASN/Country lookup (< 2 MB LSGP v1 binary DB) + Consistent Physical PoP GeoIP Reconciliation
// - Lazy-Loaded 196+ Language Compressed Offline Pack (`assets/i18n/packs.json.gz`) + LunaTranslator-Style Persistent Adaptive Cache
// - 100% Webpage-CSP-Immune DoH (MAX_CONCURRENT=6 queue), Shodan InternetDB, Live RDAP & Cached Shortener Probing (Range: 0-2048)
// - Session-Persisted Real-time Per-Tab Link Intelligence Store, Synchronous User-Gesture War-Room Opening & Firefox Android Tab Fallback

import {
    loadOfflineGeoIPFromGzip,
    createConcurrencyQueue,
    resolveDNS,
    queryOnlineGeoIP,
    mergeOfflineAndOnlineGeo,
    fetchShodanInternetDB,
    fetchLiveRDAP,
    resolveFinalUrl,
    detectCloudProvider,
    getRootDomain,
    checkPhishing,
    computeLinkRisk,
    normalizeExtensionConfig,
    DEFAULT_EXTENSION_CONFIG,
    buildMarkdownSecurityCard,
    buildCsvReport,
    buildHtmlWarRoomReport,
    formatCountryName,
    isPrivateOrLocalIp
} from '../vendor/core/index.js';
import {
    EXT_I18N_EN,
    FULL_GOOGLE_LANG_CODES,
    loadI18nPackFromGzip,
    resolveDictFromPack,
    resolveDisplayLocale,
    isRtlLang,
    computeI18nSourceHash,
    createTranslator
} from './i18n.js';

const STORAGE_CFG_KEY = 'linkscope_ext_config_v2';
const STORAGE_DOMAIN_CACHE_KEY = 'linkscope_ext_domain_cache_v2';
const STORAGE_TAB_INTEL_KEY = 'linkscope_tab_intel_session_v1';
const STORAGE_DYNAMIC_I18N_KEY = 'ls_dynamic_i18n_v1';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CITY_RETRY_COOLDOWN_MS = 5 * 60 * 1000;
const CACHE_MAX = 1500;
const REDIRECT_CACHE_MAX = 1000;
const DYNAMIC_I18N_MAX = 20;
const MAX_CONCURRENT_DOH = 6;
const MAX_CONCURRENT_GEO_ONLINE = 2;
const EN_SOURCE_HASH = computeI18nSourceHash(EXT_I18N_EN);

let geoDbPromise = null;
let geoDbInstance = null;
let geoDbLoadMs = 0;

let i18nPackPromise = null;
let i18nPackInstance = null;
let dynamicI18nStore = null;
let dynamicI18nHydratedPromise = null;
const inflightDynamicI18n = new Map();

let cachedConfig = { ...DEFAULT_EXTENSION_CONFIG };
let configLoadedPromise = null;
let cacheHydratedPromise = null;
let tabIntelHydratedPromise = null;
let tabIntelPersistTimer = null;

const domainCache = new Map();
const shodanCache = new Map();
const rdapCache = new Map();
const redirectCache = new Map();
const inflightDns = new Map();
const inflightOnlineGeo = new Map();
const inflightDomain = new Map();
const inflightShodan = new Map();
const inflightRedirects = new Map();

const dohQueue = createConcurrencyQueue(MAX_CONCURRENT_DOH);
const onlineGeoQueue = createConcurrencyQueue(MAX_CONCURRENT_GEO_ONLINE);

// Per-tab live intelligence: tabId -> { host, url, updatedAt, links: Map<finalUrl, row>, focusedDomain }
const tabIntelMap = new Map();

function isValidCachedEntry(entry) {
    if (!entry || !entry.ip) return false;
    // Never treat an empty country code on a public IP as a valid 24h cache entry (prevents cache poisoning)
    return Boolean(entry.code) || isPrivateOrLocalIp(entry.ip);
}

async function ensureConfigLoaded() {
    if (!configLoadedPromise) {
        configLoadedPromise = (async () => {
            try {
                const res = await chrome.storage.sync.get(STORAGE_CFG_KEY);
                if (res && res[STORAGE_CFG_KEY]) {
                    cachedConfig = normalizeExtensionConfig(res[STORAGE_CFG_KEY]);
                }
            } catch (e) {
                try {
                    const res = await chrome.storage.local.get(STORAGE_CFG_KEY);
                    if (res && res[STORAGE_CFG_KEY]) {
                        cachedConfig = normalizeExtensionConfig(res[STORAGE_CFG_KEY]);
                    }
                } catch (e2) {}
            }
        })();
    }
    await configLoadedPromise;
    return cachedConfig;
}

async function persistConfigNow(cfgSnapshot) {
    try {
        await chrome.storage.sync.set({ [STORAGE_CFG_KEY]: cfgSnapshot });
    } catch (e) {
        try {
            await chrome.storage.local.set({ [STORAGE_CFG_KEY]: cfgSnapshot });
        } catch (e2) {}
    }
}

async function ensureI18nPack() {
    if (i18nPackInstance) return i18nPackInstance;
    if (!i18nPackPromise) {
        i18nPackPromise = (async () => {
            const url = chrome.runtime.getURL('assets/i18n/packs.json.gz');
            const res = await fetch(url);
            if (!res.ok) throw new Error(`Failed to fetch i18n pack: HTTP ${res.status}`);
            const ab = await res.arrayBuffer();
            const pack = await loadI18nPackFromGzip(new Uint8Array(ab));
            i18nPackInstance = pack;
            return pack;
        })().catch(err => {
            i18nPackPromise = null;
            console.warn('[LinkScope] 196+ i18n pack load warning:', err);
            return null;
        });
    }
    return i18nPackPromise;
}

async function ensureDynamicI18nHydrated() {
    if (dynamicI18nStore) return dynamicI18nStore;
    if (!dynamicI18nHydratedPromise) {
        dynamicI18nHydratedPromise = (async () => {
            try {
                const res = await chrome.storage.local.get(STORAGE_DYNAMIC_I18N_KEY);
                const raw = res && res[STORAGE_DYNAMIC_I18N_KEY];
                dynamicI18nStore = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
            } catch (e) {
                dynamicI18nStore = {};
            }
            return dynamicI18nStore;
        })();
    }
    return dynamicI18nHydratedPromise;
}

async function persistDynamicI18nEntry(tagKey, dict, engine) {
    const store = await ensureDynamicI18nHydrated();
    store[tagKey] = { sourceHash: EN_SOURCE_HASH, ts: Date.now(), engine, dict };
    const entries = Object.entries(store);
    if (entries.length > DYNAMIC_I18N_MAX) {
        entries.sort((a, b) => (b[1]?.ts || 0) - (a[1]?.ts || 0));
        dynamicI18nStore = Object.fromEntries(entries.slice(0, DYNAMIC_I18N_MAX));
    }
    try {
        await chrome.storage.local.set({ [STORAGE_DYNAMIC_I18N_KEY]: dynamicI18nStore });
    } catch (e) {}
}

/**
 * LunaTranslator-Style Multi-Engine Adaptive Runtime Translator for custom BCP-47 tags outside the 196 offline pack:
 *  1. Chrome 138+ On-Device Built-in AI `Translator` API (`self.Translator`) — 100% local, zero network
 *  2. Optional user-configured HTTPS Relay URL (`config.i18nRelayUrl`, e.g., Cloudflare Worker relay for Phase 3)
 */
async function tryDynamicTranslateCustomTag(locale, baseDict, relayUrl = '') {
    const tagKey = String(locale || '').trim().toLowerCase();
    if (!tagKey || tagKey === 'en' || tagKey === 'auto') return null;
    if (inflightDynamicI18n.has(tagKey)) return inflightDynamicI18n.get(tagKey);

    const task = (async () => {
        // Engine 1: Chrome 138+ On-Device Built-in AI Translator API
        try {
            if (typeof self !== 'undefined' && self.Translator && typeof self.Translator.create === 'function') {
                const avail = typeof self.Translator.availability === 'function'
                    ? await self.Translator.availability({ sourceLanguage: 'en', targetLanguage: locale })
                    : 'available';
                if (avail === 'available' || avail === 'readily') {
                    const translator = await self.Translator.create({ sourceLanguage: 'en', targetLanguage: locale });
                    if (translator && typeof translator.translate === 'function') {
                        const out = { ...baseDict };
                        let translatedCount = 0;
                        for (const [k, enText] of Object.entries(EXT_I18N_EN)) {
                            try {
                                const tr = await translator.translate(enText);
                                if (typeof tr === 'string' && tr.trim()) {
                                    out[k] = tr.trim();
                                    translatedCount++;
                                }
                            } catch (e) {}
                        }
                        if (typeof translator.destroy === 'function') {
                            try { translator.destroy(); } catch (e) {}
                        }
                        if (translatedCount > 0) {
                            await persistDynamicI18nEntry(tagKey, out, 'builtin-ai');
                            return { dict: out, source: 'builtin-ai' };
                        }
                    }
                }
            }
        } catch (e) {}

        // Engine 2: Optional User-Configured HTTPS Relay (e.g., Phase 3 Cloudflare Worker)
        if (relayUrl && /^https:\/\//i.test(relayUrl)) {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 4500);
            try {
                const res = await fetch(relayUrl, {
                    method: 'POST',
                    credentials: 'omit',
                    cache: 'no-store',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ source: 'en', target: locale, entries: EXT_I18N_EN }),
                    signal: controller.signal
                });
                if (res.ok) {
                    const data = await res.json();
                    const map = data && typeof data.translations === 'object' ? data.translations : data;
                    if (map && typeof map === 'object') {
                        const out = { ...baseDict };
                        let count = 0;
                        for (const k of Object.keys(EXT_I18N_EN)) {
                            if (typeof map[k] === 'string' && map[k].trim()) {
                                out[k] = map[k].trim();
                                count++;
                            }
                        }
                        if (count > 0) {
                            await persistDynamicI18nEntry(tagKey, out, 'custom-relay');
                            return { dict: out, source: 'custom-relay' };
                        }
                    }
                }
            } catch (e) {} finally {
                clearTimeout(timer);
            }
        }

        return null;
    })().finally(() => {
        inflightDynamicI18n.delete(tagKey);
    });

    inflightDynamicI18n.set(tagKey, task);
    return task;
}

async function resolveLocalizedBundle(cfg, { navLangs = null, docLang = null, allowAsyncDynamic = true } = {}) {
    const locale = resolveDisplayLocale(cfg.lang, navLangs, cfg.customLangInput || '', docLang);
    const rtl = isRtlLang(locale);
    const pack = await ensureI18nPack();
    const packLangCount = pack?.langs ? Math.max(Object.keys(pack.langs).length, FULL_GOOGLE_LANG_CODES.length - 1) : 1;

    // 1. Check single compressed 196+ offline pack (`packs.json.gz`) -> 0ms!
    const packHit = resolveDictFromPack(pack, locale);
    if (packHit.exactMatch) {
        return {
            lang: packHit.matchedCode,
            locale,
            rtl,
            source: 'pack',
            packLangCount,
            dict: packHit.dict
        };
    }

    // 2. For unlisted custom BCP-47 tag, check persistent `ls_dynamic_i18n_v1` keyed by lang + sourceHash
    const tagKey = String(locale || '').trim().toLowerCase();
    const dynStore = await ensureDynamicI18nHydrated();
    const dynHit = dynStore[tagKey];
    if (dynHit && dynHit.sourceHash === EN_SOURCE_HASH && dynHit.dict && typeof dynHit.dict === 'object') {
        return {
            lang: locale,
            locale,
            rtl,
            source: 'dynamic-cache',
            packLangCount,
            dict: { ...packHit.dict, ...dynHit.dict }
        };
    }

    // 3. Immediately return closest offline base language + real Intl.DisplayNames locale + RTL at 0ms,
    //    and asynchronously invoke Built-in AI Translator / optional user HTTPS relay if configured.
    if (allowAsyncDynamic) {
        tryDynamicTranslateCustomTag(locale, packHit.dict, cfg.i18nRelayUrl || '').then((resolved) => {
            if (!resolved) return;
            const payload = {
                type: 'LS_I18N_UPDATED',
                i18n: { lang: locale, locale, rtl, source: resolved.source, packLangCount, dict: resolved.dict }
            };
            chrome.runtime.sendMessage(payload).catch(() => {});
            chrome.tabs.query({}).then((tabs) => {
                for (const tab of tabs) {
                    if (tab.id) chrome.tabs.sendMessage(tab.id, payload).catch(() => {});
                }
            }).catch(() => {});
        }).catch(() => {});
    }

    return {
        lang: packHit.matchedCode,
        locale,
        rtl,
        source: pack ? 'pack-base-fallback' : 'en-fallback',
        packLangCount,
        dict: packHit.dict
    };
}

async function saveConfig(nextCfg, { navLangs = null, docLang = null, originSaveId = null } = {}) {
    await ensureConfigLoaded();
    const prevCfg = cachedConfig;
    cachedConfig = normalizeExtensionConfig(nextCfg);

    // Invalidate cached redirect resolutions if redirect/tracker policy changed
    if (prevCfg.unwrapRedirects !== cachedConfig.unwrapRedirects || prevCfg.stripTrackers !== cachedConfig.stripTrackers) {
        redirectCache.clear();
    }

    // Recompute phishing & risk scores across active tab intel if detectPhishing toggled
    if (prevCfg.detectPhishing !== cachedConfig.detectPhishing) {
        await ensureTabIntelHydrated();
        for (const [tid, st] of tabIntelMap.entries()) {
            let touched = false;
            for (const row of st.links.values()) {
                const nextPhish = checkPhishing(row.finalDom, cachedConfig.detectPhishing !== false);
                if (row.isPhish !== nextPhish) {
                    row.isPhish = nextPhish;
                    row.risk = computeLinkRisk({
                        domain: row.finalDom,
                        url: row.cleanUrl,
                        isPhish: nextPhish,
                        detectPhishing: cachedConfig.detectPhishing !== false,
                        shodan: { ports: row.ports || [], vulns: row.vulns || [] },
                        isRedirect: row.isRedirect,
                        hopsCount: (row.hops || []).length || 1,
                        strippedCount: row.strippedCount || 0
                    });
                    touched = true;
                }
            }
            if (touched) {
                schedulePersistTabIntel();
                updateActionBadgeForTab(tid);
                broadcastTabIntel(tid);
            }
        }
    }

    // Persist durably BEFORE responding so immediate popup close or SW suspension never loses settings
    await persistConfigNow(cachedConfig);
    const i18nBundle = await resolveLocalizedBundle(cachedConfig, { navLangs, docLang });
    const updateMsg = { type: 'LS_CONFIG_UPDATED', config: cachedConfig, i18n: i18nBundle };
    if (originSaveId) updateMsg.originSaveId = originSaveId;
    try {
        const tabs = await chrome.tabs.query({});
        for (const tab of tabs) {
            if (tab.id) {
                chrome.tabs.sendMessage(tab.id, updateMsg).catch(() => {});
            }
        }
    } catch (e) {}
    chrome.runtime.sendMessage(updateMsg).catch(() => {});
    return { config: cachedConfig, i18n: i18nBundle };
}

async function ensureOfflineGeoDb() {
    if (geoDbInstance) return geoDbInstance;
    if (!geoDbPromise) {
        geoDbPromise = (async () => {
            const t0 = performance.now();
            const url = chrome.runtime.getURL('assets/geoip.lsgp.gz');
            const res = await fetch(url);
            if (!res.ok) throw new Error(`Failed to fetch offline GeoIP DB: HTTP ${res.status}`);
            const ab = await res.arrayBuffer();
            const db = await loadOfflineGeoIPFromGzip(new Uint8Array(ab));
            geoDbLoadMs = Math.round(performance.now() - t0);
            geoDbInstance = db;
            return db;
        })().catch(err => {
            geoDbPromise = null;
            console.warn('[LinkScope] Offline GeoIP load warning:', err);
            return null;
        });
    }
    return geoDbPromise;
}

function ensureCacheHydrated() {
    if (!cacheHydratedPromise) {
        cacheHydratedPromise = (async () => {
            try {
                const res = await chrome.storage.local.get(STORAGE_DOMAIN_CACHE_KEY);
                const raw = res && res[STORAGE_DOMAIN_CACHE_KEY];
                if (!raw || typeof raw !== 'object') return;
                const now = Date.now();
                for (const [dom, entry] of Object.entries(raw)) {
                    if (entry && entry.ts && (now - entry.ts < CACHE_TTL_MS) && isValidCachedEntry(entry)) {
                        if (!domainCache.has(dom)) domainCache.set(dom, entry);
                        if (entry.shodan && !shodanCache.has(entry.ip)) shodanCache.set(entry.ip, entry.shodan);
                    }
                }
            } catch (e) {}
        })();
    }
    return cacheHydratedPromise;
}

function ensureTabIntelHydrated() {
    if (!tabIntelHydratedPromise) {
        tabIntelHydratedPromise = (async () => {
            try {
                if (!chrome.storage?.session) return;
                const res = await chrome.storage.session.get(STORAGE_TAB_INTEL_KEY);
                const raw = res && res[STORAGE_TAB_INTEL_KEY];
                if (!raw || typeof raw !== 'object') return;
                for (const [tidStr, snap] of Object.entries(raw)) {
                    const tid = Number(tidStr);
                    if (!Number.isInteger(tid) || !snap || tabIntelMap.has(tid)) continue;
                    const links = new Map();
                    if (Array.isArray(snap.items)) {
                        for (const item of snap.items) {
                            if (item && item.cleanUrl) links.set(item.cleanUrl, item);
                        }
                    }
                    tabIntelMap.set(tid, {
                        tabId: tid,
                        url: snap.url || '',
                        host: snap.host || '',
                        updatedAt: snap.updatedAt || Date.now(),
                        focusedDomain: snap.focusedDomain || '',
                        links
                    });
                }
            } catch (e) {}
        })();
    }
    return tabIntelHydratedPromise;
}

function schedulePersistTabIntel() {
    if (!chrome.storage?.session) return;
    clearTimeout(tabIntelPersistTimer);
    tabIntelPersistTimer = setTimeout(async () => {
        try {
            const entries = Array.from(tabIntelMap.entries())
                .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0))
                .slice(0, 12);
            const payload = {};
            for (const [tid, st] of entries) {
                payload[String(tid)] = {
                    url: st.url,
                    host: st.host,
                    updatedAt: st.updatedAt,
                    focusedDomain: st.focusedDomain || '',
                    items: Array.from(st.links.values()).slice(0, 250)
                };
            }
            await chrome.storage.session.set({ [STORAGE_TAB_INTEL_KEY]: payload });
        } catch (e) {}
    }, 350);
}

let persistTimer = null;
function schedulePersistCache() {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(async () => {
        try {
            const entries = Array.from(domainCache.entries()).filter(([, v]) => isValidCachedEntry(v));
            entries.sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0));
            const trimmed = Object.fromEntries(entries.slice(0, CACHE_MAX));
            await chrome.storage.local.set({ [STORAGE_DOMAIN_CACHE_KEY]: trimmed });
        } catch (e) {}
    }, 1500);
}

/**
 * Coalesced, concurrency-bounded DoH resolver (MAX_CONCURRENT_DOH = 6).
 */
function resolveDnsQueued(cleanDom, provider) {
    const dnsKey = `${cleanDom}|${provider || 'google'}`;
    if (inflightDns.has(dnsKey)) return inflightDns.get(dnsKey);
    const p = dohQueue.enqueue(() => resolveDNS(cleanDom, { provider: provider || 'google' }))
        .finally(() => inflightDns.delete(dnsKey));
    inflightDns.set(dnsKey, p);
    return p;
}

/**
 * Coalesced, throttled online GeoIP lookup (MAX_CONCURRENT_GEO_ONLINE = 2) per IP.
 */
function queryOnlineGeoQueued(ip) {
    if (inflightOnlineGeo.has(ip)) return inflightOnlineGeo.get(ip);
    const p = onlineGeoQueue.enqueue(() => queryOnlineGeoIP(ip))
        .finally(() => inflightOnlineGeo.delete(ip));
    inflightOnlineGeo.set(ip, p);
    return p;
}

/**
 * Core Domain Intelligence Resolver:
 * 1. Concurrency-queued DoH A/CNAME resolution via Service Worker (100% webpage CSP-immune)
 * 2. 0ms Local Offline GeoIP/ASN/Country lookup (LSGP v1)
 * 3. Consistent Online Physical PoP GeoIP Reconciliation (NEVER mixes RIR country with a different PoP city!)
 */
async function resolveDomainIntel(domain, { enrichCity = false, senderTabId = null } = {}) {
    const cleanDom = String(domain || '').trim().toLowerCase();
    if (!cleanDom) return null;

    await ensureCacheHydrated();
    const cfg = await ensureConfigLoaded();
    const rawExisting = domainCache.get(cleanDom);
    const existing = (rawExisting && rawExisting.ts && (Date.now() - rawExisting.ts < CACHE_TTL_MS)) ? rawExisting : null;
    if (rawExisting && !existing) domainCache.delete(cleanDom);
    const hasCity = Boolean(existing?.city && existing.city !== '-');
    const inCityCooldown = Boolean(existing?.cityAttemptedAt && (Date.now() - existing.cityAttemptedAt < CITY_RETRY_COOLDOWN_MS));
    if (existing && isValidCachedEntry(existing) && (!enrichCity || hasCity || inCityCooldown || cfg.enrichCityOnline === false)) {
        const livePhish = checkPhishing(cleanDom, cfg.detectPhishing !== false);
        return existing.isPhish === livePhish ? existing : { ...existing, isPhish: livePhish };
    }

    const flightKey = `${cleanDom}|city=${enrichCity ? 1 : 0}`;
    if (inflightDomain.has(flightKey)) return inflightDomain.get(flightKey);

    const task = (async () => {
        const isPhish = checkPhishing(cleanDom, cfg.detectPhishing !== false);

        let ip = existing?.ip || null;
        let ping = existing?.ping ?? null;
        let cname = existing?.cname || null;

        if (!ip) {
            const dns = await resolveDnsQueued(cleanDom, cfg.dohProvider || 'google');
            if (!dns || !dns.ip) return null;
            ip = dns.ip;
            ping = dns.ping;
            cname = dns.cname;
        }

        // Step 2: 0ms Offline GeoIP / ASN / Country Lookup
        const db = await ensureOfflineGeoDb();
        const tGeo0 = performance.now();
        const offlineHit = db ? db.lookup(ip) : null;
        const offlineGeoMs = Number((performance.now() - tGeo0).toFixed(3));

        // Step 3: Online GeoIP fallback when IP isn't found offline, or Smart Hybrid physical PoP / city enrichment
        const initialCode = offlineHit?.code || existing?.code || '';
        const initialCity = existing?.city || '-';
        const needOnlineFallback = !initialCode && !isPrivateOrLocalIp(ip);
        const needCityEnrich = enrichCity && cfg.enrichCityOnline !== false && (!initialCity || initialCity === '-') && !isPrivateOrLocalIp(ip);

        let online = null;
        let cityAttemptedAt = existing?.cityAttemptedAt || 0;
        if (needOnlineFallback || needCityEnrich) {
            if (needCityEnrich) cityAttemptedAt = Date.now();
            online = await queryOnlineGeoQueued(ip);
        }

        const mergedGeo = mergeOfflineAndOnlineGeo({ ip, offlineHit, online, existing });
        let { code, rawCountry, city, isp, asn, geoSource } = mergedGeo;
        let provider = offlineHit?.provider || detectCloudProvider(isp, '', cname, cleanDom, offlineHit?.asnNum || asn || 0);

        if (!code && isPrivateOrLocalIp(ip)) {
            code = '';
            rawCountry = 'Local / Private Network';
            isp = 'RFC1918 / Localhost';
            geoSource = 'local';
        } else if (code && !rawCountry) {
            rawCountry = formatCountryName(code, '', { lang: 'en', nameFormat: 'en' });
        }

        const info = {
            domain: cleanDom,
            rootDomain: getRootDomain(cleanDom),
            ip,
            cname,
            ping,
            offlineGeoMs,
            code,
            rawCountry,
            city,
            cityAttemptedAt,
            isp,
            asn,
            provider,
            isPhish,
            geoSource,
            shodan: shodanCache.get(ip) || existing?.shodan || null,
            ts: Date.now()
        };

        // Guard against 24h cache poisoning when both offline DB and online fallback fail transiently
        if (isValidCachedEntry(info)) {
            const prevCity = existing?.city || '-';
            const prevCode = existing?.code || '';
            domainCache.set(cleanDom, info);
            schedulePersistCache();

            // Propagate newly enriched city OR reconciled PoP country code to War-Room tab rows and ALL open tabs
            // Gate on `existing` so first-time page scans don't broadcast redundant IPC messages back to the caller.
            const cityUpdated = Boolean(existing && info.city && info.city !== '-' && info.city !== prevCity);
            const codeUpdated = Boolean(existing && info.code && info.code !== prevCode);
            if (cityUpdated || codeUpdated) {
                await ensureTabIntelHydrated();
                const notifiedTabs = new Set();
                const enCountry = info.rawCountry || formatCountryName(info.code, '', { lang: 'en', nameFormat: 'en' });
                for (const [tid, st] of tabIntelMap.entries()) {
                    let touched = false;
                    for (const row of st.links.values()) {
                        if (row.finalDom === cleanDom) {
                            row.code = (info.code || '').toUpperCase();
                            row.country = enCountry;
                            row.city = info.city;
                            row.geoSource = info.geoSource;
                            touched = true;
                        }
                    }
                    if (touched) {
                        schedulePersistTabIntel();
                        broadcastTabIntel(tid);
                        notifiedTabs.add(tid);
                        chrome.tabs.sendMessage(tid, { type: 'LS_DOMAIN_ENRICHED', domain: cleanDom, info }).catch(() => {});
                    }
                }
                if (senderTabId && !notifiedTabs.has(senderTabId)) {
                    chrome.tabs.sendMessage(senderTabId, { type: 'LS_DOMAIN_ENRICHED', domain: cleanDom, info }).catch(() => {});
                }
            }
        } else {
            info.transientGeoMiss = true;
        }

        return info;
    })().finally(() => {
        inflightDomain.delete(flightKey);
    });

    inflightDomain.set(flightKey, task);
    return task;
}

async function resolveShodan(ip, domain = '') {
    if (!ip || isPrivateOrLocalIp(ip)) {
        return { ports: [], vulns: [], tags: [], hostnames: [], notFound: true };
    }
    if (shodanCache.has(ip)) return shodanCache.get(ip);
    if (inflightShodan.has(ip)) return inflightShodan.get(ip);

    const task = (async () => {
        const cfg = await ensureConfigLoaded();
        const res = await fetchShodanInternetDB(ip);
        if (res) {
            shodanCache.set(ip, res);
            if (domain && domainCache.has(domain)) {
                const entry = domainCache.get(domain);
                entry.shodan = res;
                schedulePersistCache();
            }
            await ensureTabIntelHydrated();
            for (const [tabId, state] of tabIntelMap.entries()) {
                let touched = false;
                for (const row of state.links.values()) {
                    if (row.ip === ip) {
                        row.ports = res.ports || [];
                        row.vulns = res.vulns || [];
                        row.shodan = res;
                        row.risk = computeLinkRisk({
                            domain: row.finalDom,
                            url: row.cleanUrl,
                            isPhish: row.isPhish,
                            detectPhishing: cfg.detectPhishing !== false,
                            shodan: res,
                            isRedirect: row.isRedirect,
                            hopsCount: (row.hops || []).length,
                            strippedCount: row.strippedCount
                        });
                        touched = true;
                    }
                }
                if (touched) {
                    schedulePersistTabIntel();
                    updateActionBadgeForTab(tabId);
                    broadcastTabIntel(tabId);
                }
            }
        }
        return res;
    })().finally(() => {
        inflightShodan.delete(ip);
    });

    inflightShodan.set(ip, task);
    return task;
}

async function resolveRdap(ip) {
    if (!ip || isPrivateOrLocalIp(ip)) return null;
    if (rdapCache.has(ip)) return rdapCache.get(ip);
    const info = await fetchLiveRDAP(ip);
    if (info) rdapCache.set(ip, info);
    return info;
}

async function readFirstBytesAsText(res, maxBytes = 2048) {
    if (!res) return '';
    if (res.body && typeof res.body.getReader === 'function') {
        const reader = res.body.getReader();
        const chunks = [];
        let total = 0;
        try {
            while (total < maxBytes) {
                const { done, value } = await reader.read();
                if (done || !value) break;
                const slice = value.byteLength > (maxBytes - total) ? value.subarray(0, maxBytes - total) : value;
                chunks.push(slice);
                total += slice.byteLength;
            }
        } catch (e) {} finally {
            try { await reader.cancel(); } catch (e) {}
        }
        const merged = new Uint8Array(total);
        let offset = 0;
        for (const c of chunks) { merged.set(c, offset); offset += c.byteLength; }
        return new TextDecoder().decode(merged);
    }
    try {
        return (await res.text()).slice(0, maxBytes);
    } catch (e) {
        return '';
    }
}

async function probeShortenerUrl(rawUrl, { forceNetworkProbe = false } = {}) {
    const cfg = await ensureConfigLoaded();
    const cacheKey = `${rawUrl}|u=${cfg.unwrapRedirects !== false ? 1 : 0}|s=${cfg.stripTrackers !== false ? 1 : 0}|f=${forceNetworkProbe ? 1 : 0}`;
    if (redirectCache.has(cacheKey)) return redirectCache.get(cacheKey);
    if (inflightRedirects.has(cacheKey)) return inflightRedirects.get(cacheKey);

    const task = (async () => {
        const probeFetch = async (targetUrl) => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 3500);
            try {
                const res = await fetch(targetUrl, {
                    method: 'GET',
                    redirect: 'follow',
                    credentials: 'omit',
                    cache: 'no-store',
                    headers: { 'Range': 'bytes=0-2048' },
                    signal: controller.signal
                });
                const finalUrl = res.url || targetUrl;
                let html = '';
                if (finalUrl === targetUrl) {
                    html = await readFirstBytesAsText(res, 2048);
                } else if (res.body && typeof res.body.cancel === 'function') {
                    res.body.cancel().catch(() => {});
                }
                return { finalUrl, html };
            } finally {
                clearTimeout(timer);
            }
        };

        let resolved = await resolveFinalUrl(rawUrl, {
            unwrapRedirects: cfg.unwrapRedirects !== false,
            stripTrackers: cfg.stripTrackers !== false,
            allowNetworkProbe: cfg.probeShorteners !== false,
            probeUrl: probeFetch
        });

        let probeFailed = false;
        if (forceNetworkProbe && resolved && !resolved.isRedirect && cfg.probeShorteners !== false) {
            try {
                const probed = await probeFetch(resolved.finalUrl);
                if (probed && probed.finalUrl && probed.finalUrl !== resolved.finalUrl) {
                    const r2 = await resolveFinalUrl(probed.finalUrl, {
                        unwrapRedirects: cfg.unwrapRedirects !== false,
                        stripTrackers: cfg.stripTrackers !== false,
                        allowNetworkProbe: false
                    });
                    if (r2) {
                        resolved = {
                            ...r2,
                            isRedirect: true,
                            hops: [resolved.originalDomain, ...(r2.hops || []).filter(h => h !== resolved.originalDomain)]
                        };
                    }
                }
            } catch (e) {
                probeFailed = true;
            }
        }

        if (resolved && !resolved.unprobedShortener && !probeFailed) {
            if (redirectCache.size >= REDIRECT_CACHE_MAX) {
                const firstKey = redirectCache.keys().next().value;
                if (firstKey !== undefined) redirectCache.delete(firstKey);
            }
            redirectCache.set(cacheKey, resolved);
        }
        return resolved;
    })().finally(() => {
        inflightRedirects.delete(cacheKey);
    });

    inflightRedirects.set(cacheKey, task);
    return task;
}

/**
 * Open War-Room Panel SYNCHRONOUSLY before any `await` so Chromium/Firefox preserve the user gesture!
 * On browsers without `chrome.sidePanel` AND without `browser.sidebarAction` (e.g., Firefox Android),
 * gracefully falls back to opening the War-Room in a dedicated extension tab (`sidepanel.html?tabId=...`).
 */
function openWarRoomTabFallback(tabId) {
    try {
        const qs = tabId ? `?tabId=${encodeURIComponent(String(tabId))}` : '';
        const url = chrome.runtime.getURL(`src/sidepanel.html${qs}`);
        return chrome.tabs.create({ url }).then(() => true).catch(() => false);
    } catch (e) {
        return Promise.resolve(false);
    }
}

function hasSyncSidebarApi() {
    return typeof browser !== 'undefined' && Boolean(browser.sidebarAction && typeof browser.sidebarAction.open === 'function');
}

function openWarRoomPanelSync(tabId, { forceTabFallback = false } = {}) {
    if (forceTabFallback) return openWarRoomTabFallback(tabId);
    const hasSidePanel = Boolean(chrome.sidePanel && typeof chrome.sidePanel.open === 'function');
    const hasSidebarAction = hasSyncSidebarApi();

    if (hasSidePanel && tabId) {
        try {
            return chrome.sidePanel.open({ tabId }).then(() => true).catch(() => false);
        } catch (e) {
            return Promise.resolve(false);
        }
    }
    if (hasSidebarAction) {
        try {
            return browser.sidebarAction.open().then(() => true).catch(() => false);
        } catch (e) {
            return Promise.resolve(false);
        }
    }
    // Firefox Android / unsupported sidebar APIs -> open full War-Room in a tab!
    return openWarRoomTabFallback(tabId);
}

function getOrCreateTabState(tabId, pageUrl = '', pageHost = '') {
    let st = tabIntelMap.get(tabId);
    if (!st || (pageUrl && st.url && st.url !== pageUrl)) {
        st = {
            tabId,
            url: pageUrl,
            host: pageHost,
            updatedAt: Date.now(),
            focusedDomain: '',
            links: new Map()
        };
        tabIntelMap.set(tabId, st);
    }
    if (pageUrl) st.url = pageUrl;
    if (pageHost) st.host = pageHost;
    return st;
}

function serializeTabIntel(tabId) {
    const st = tabIntelMap.get(tabId);
    const dbStats = geoDbInstance ? geoDbInstance.getStats() : null;
    if (!st) {
        return {
            tabId,
            host: '',
            url: '',
            updatedAt: Date.now(),
            focusedDomain: '',
            items: [],
            dbStats,
            geoDbLoadMs
        };
    }
    const items = Array.from(st.links.values()).sort((a, b) => (b.risk?.score || 0) - (a.risk?.score || 0));
    return {
        tabId,
        host: st.host,
        url: st.url,
        updatedAt: st.updatedAt,
        focusedDomain: st.focusedDomain || '',
        items,
        dbStats,
        geoDbLoadMs
    };
}

function updateActionBadgeForTab(tabId) {
    if (!tabId || tabId < 0) return;
    const st = tabIntelMap.get(tabId);
    if (!st) {
        chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
        return;
    }
    const items = Array.from(st.links.values());
    const highRisks = items.filter(x => (x.risk?.score || 0) >= 40 || x.isPhish || (x.vulns && x.vulns.length > 0)).length;
    if (highRisks > 0) {
        chrome.action.setBadgeText({ tabId, text: String(highRisks > 99 ? '99+' : highRisks) }).catch(() => {});
        chrome.action.setBadgeBackgroundColor({ tabId, color: '#ef4444' }).catch(() => {});
    } else if (items.length > 0) {
        chrome.action.setBadgeText({ tabId, text: String(items.length > 99 ? '99+' : items.length) }).catch(() => {});
        chrome.action.setBadgeBackgroundColor({ tabId, color: '#0284c7' }).catch(() => {});
    } else {
        chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
    }
}

function broadcastTabIntel(tabId) {
    chrome.runtime.sendMessage({
        type: 'LS_TAB_INTEL_UPDATED',
        tabId,
        intel: serializeTabIntel(tabId)
    }).catch(() => {});
}

async function clearAllCachesCrossTab() {
    await ensureCacheHydrated();
    await ensureTabIntelHydrated();
    domainCache.clear();
    shodanCache.clear();
    rdapCache.clear();
    redirectCache.clear();
    const affectedTabIds = Array.from(tabIntelMap.keys());
    tabIntelMap.clear();

    try { await chrome.storage.local.remove(STORAGE_DOMAIN_CACHE_KEY); } catch (e) {}
    try { if (chrome.storage?.session) await chrome.storage.session.remove(STORAGE_TAB_INTEL_KEY); } catch (e) {}

    for (const tid of affectedTabIds) {
        updateActionBadgeForTab(tid);
        broadcastTabIntel(tid);
    }

    try {
        const tabs = await chrome.tabs.query({});
        for (const tab of tabs) {
            if (tab.id) {
                updateActionBadgeForTab(tab.id);
                chrome.tabs.sendMessage(tab.id, { type: 'LS_CLEAR_PAGE_CACHE' }).catch(() => {});
            }
        }
    } catch (e) {}
    return 0;
}

function getLocalizedMessage(key, fallback) {
    try {
        const msg = chrome.i18n && typeof chrome.i18n.getMessage === 'function' ? chrome.i18n.getMessage(key) : '';
        return msg || fallback;
    } catch (e) {
        return fallback;
    }
}

function registerContextMenus() {
    try {
        chrome.contextMenus.removeAll(() => {
            chrome.contextMenus.create({
                id: 'ls-inspect-warroom',
                title: getLocalizedMessage('ctxInspectWarRoom', 'Inspect Link in LinkScope War-Room'),
                contexts: ['link']
            });
            chrome.contextMenus.create({
                id: 'ls-copy-md-card',
                title: getLocalizedMessage('ctxCopyMdCard', 'Copy LinkScope Markdown Security Card'),
                contexts: ['link']
            });
            // Toolbar action context menus
            chrome.contextMenus.create({
                id: 'ls-action-open-studio',
                title: getLocalizedMessage('ctxOpenStudio', 'Open In-Page Studio (Alt+S)'),
                contexts: ['action']
            });
            chrome.contextMenus.create({
                id: 'ls-action-export-html',
                title: getLocalizedMessage('ctxExportHtml', 'Export HTML War-Room'),
                contexts: ['action']
            });
            chrome.contextMenus.create({
                id: 'ls-action-clear-cache',
                title: getLocalizedMessage('ctxClearCache', 'Clear LinkScope Cache'),
                contexts: ['action']
            });
        });
    } catch (e) {}
}

// Lifecycle, Commands & Context Menus
chrome.runtime.onInstalled.addListener(async () => {
    await ensureConfigLoaded();
    await ensureOfflineGeoDb();
    await ensureI18nPack();
    registerContextMenus();
});

chrome.commands?.onCommand?.addListener(async (command, tab) => {
    if (command === 'toggle-studio') {
        try {
            let targetTabId = tab?.id || null;
            if (!targetTabId) {
                const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
                targetTabId = active?.id || null;
            }
            if (targetTabId) {
                chrome.tabs.sendMessage(targetTabId, { type: 'LS_TOGGLE_STUDIO' }).catch(() => {});
            }
        } catch (e) {}
    }
});

chrome.contextMenus?.onClicked.addListener((info, tab) => {
    const tabId = tab?.id;
    // CRITICAL: Call openWarRoomPanelSync SYNCHRONOUSLY before any `await` to preserve user gesture!
    if (info.menuItemId === 'ls-inspect-warroom' && info.linkUrl && tabId) {
        const openPromise = openWarRoomPanelSync(tabId);
        (async () => {
            await ensureTabIntelHydrated();
            const cfg = await ensureConfigLoaded();
            await openPromise;
            const resolved = await probeShortenerUrl(info.linkUrl);
            if (resolved?.finalDomain) {
                let pageHost = '';
                try { pageHost = new URL(tab.url || '').hostname; } catch (e) {}
                const st = getOrCreateTabState(tabId, tab.url || '', pageHost);
                st.focusedDomain = resolved.finalDomain;
                const domInfo = await resolveDomainIntel(resolved.finalDomain, { enrichCity: true, senderTabId: tabId });
                if (domInfo) {
                    const risk = computeLinkRisk({
                        domain: resolved.finalDomain,
                        url: resolved.cleanUrl,
                        isPhish: domInfo.isPhish,
                        detectPhishing: cfg.detectPhishing !== false,
                        shodan: domInfo.shodan,
                        isRedirect: resolved.isRedirect,
                        hopsCount: resolved.hops.length,
                        strippedCount: resolved.strippedCount
                    });
                    const enCountry = domInfo.rawCountry || formatCountryName(domInfo.code, '', { lang: 'en', nameFormat: 'en' });
                    st.links.set(resolved.cleanUrl, {
                        rawUrl: info.linkUrl,
                        finalUrl: resolved.finalUrl,
                        cleanUrl: resolved.cleanUrl,
                        finalDom: resolved.finalDomain,
                        rootDom: domInfo.rootDomain,
                        ip: domInfo.ip,
                        code: (domInfo.code || '').toUpperCase(),
                        country: enCountry,
                        city: domInfo.city || '-',
                        isp: domInfo.isp || '-',
                        ping: domInfo.ping,
                        offlineGeoMs: domInfo.offlineGeoMs,
                        provider: domInfo.provider ? domInfo.provider.name : '',
                        providerIcon: domInfo.provider ? domInfo.provider.icon : '',
                        ports: domInfo.shodan?.ports || [],
                        vulns: domInfo.shodan?.vulns || [],
                        isHttps: /^https:\/\//i.test(resolved.cleanUrl),
                        isPhish: domInfo.isPhish,
                        isRedirect: resolved.isRedirect,
                        hops: resolved.hops,
                        strippedCount: resolved.strippedCount,
                        geoSource: domInfo.geoSource,
                        risk
                    });
                    schedulePersistTabIntel();
                    broadcastTabIntel(tabId);
                }
            }
        })();
        return;
    }

    if (info.menuItemId === 'ls-copy-md-card' && info.linkUrl && tabId) {
        (async () => {
            const cfg = await ensureConfigLoaded();
            const bundle = await resolveLocalizedBundle(cfg);
            const i18n = createTranslator(cfg.lang, null, bundle.dict, { customLangInput: cfg.customLangInput });
            const resolved = await probeShortenerUrl(info.linkUrl);
            if (resolved?.finalDomain) {
                const domInfo = await resolveDomainIntel(resolved.finalDomain, { enrichCity: true, senderTabId: tabId });
                const shodan = domInfo?.ip ? await resolveShodan(domInfo.ip, resolved.finalDomain) : null;
                const md = buildMarkdownSecurityCard(domInfo || { domain: resolved.finalDomain }, resolved, shodan, { lang: bundle.locale, nameFormat: cfg.nameFormat });
                chrome.tabs.sendMessage(tabId, { type: 'LS_COPY_TEXT', text: md, toast: i18n.t('markdownCopied') }).catch(() => {});
            }
        })();
        return;
    }

    if (info.menuItemId === 'ls-action-open-studio' && tabId) {
        chrome.tabs.sendMessage(tabId, { type: 'LS_OPEN_STUDIO' }).catch(() => {});
        return;
    }

    if (info.menuItemId === 'ls-action-export-html' && tabId) {
        chrome.tabs.sendMessage(tabId, { type: 'LS_EXPORT_HTML_WARROOM' }).catch(() => {});
        return;
    }

    if (info.menuItemId === 'ls-action-clear-cache') {
        clearAllCachesCrossTab();
    }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
    await ensureTabIntelHydrated();
    tabIntelMap.delete(tabId);
    schedulePersistTabIntel();
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
    if (changeInfo.status === 'loading' && changeInfo.url) {
        await ensureTabIntelHydrated();
        let nextHost = '';
        try { nextHost = new URL(changeInfo.url).hostname; } catch (e) {}
        tabIntelMap.set(tabId, {
            tabId,
            url: changeInfo.url,
            host: nextHost,
            updatedAt: Date.now(),
            focusedDomain: '',
            links: new Map()
        });
        schedulePersistTabIntel();
        updateActionBadgeForTab(tabId);
        broadcastTabIntel(tabId);
    }
});

// Unified Message Router
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return false;

    // CRITICAL FIX: Handle LS_OPEN_WAR_ROOM SYNCHRONOUSLY before any `await` so sidePanel.open() preserves user gesture!
    if (msg.type === 'LS_OPEN_WAR_ROOM') {
        const syncTabId = msg.tabId || sender?.tab?.id || null;
        const syncOpenPromise = (syncTabId || (!msg.forceTabFallback && hasSyncSidebarApi()))
            ? openWarRoomPanelSync(syncTabId, { forceTabFallback: Boolean(msg.forceTabFallback) })
            : null;

        (async () => {
            try {
                let tabId = syncTabId;
                let opened = false;
                if (syncOpenPromise) {
                    opened = await syncOpenPromise;
                } else {
                    const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
                    tabId = active?.id || null;
                    if (tabId) opened = await openWarRoomPanelSync(tabId, { forceTabFallback: Boolean(msg.forceTabFallback) });
                }
                await ensureTabIntelHydrated();
                if (tabId && msg.focusDomain) {
                    const st = tabIntelMap.get(tabId);
                    if (st) {
                        st.focusedDomain = msg.focusDomain;
                        schedulePersistTabIntel();
                        broadcastTabIntel(tabId);
                    }
                }
                sendResponse({ ok: true, opened });
            } catch (err) {
                sendResponse({ ok: false, error: err?.message || String(err) });
            }
        })();
        return true;
    }

    (async () => {
        try {
            switch (msg.type) {
                case 'LS_GET_CONFIG': {
                    const cfg = await ensureConfigLoaded();
                    await ensureCacheHydrated();
                    const [db, i18nBundle] = await Promise.all([
                        ensureOfflineGeoDb(),
                        resolveLocalizedBundle(cfg, { navLangs: msg.navLangs || null, docLang: msg.docLang || null })
                    ]);
                    sendResponse({
                        ok: true,
                        config: cfg,
                        i18n: i18nBundle,
                        dbStats: db ? db.getStats() : null,
                        cacheCount: domainCache.size,
                        geoDbLoadMs
                    });
                    return;
                }
                case 'LS_GET_I18N_DICT': {
                    const cfg = await ensureConfigLoaded();
                    const effectiveCfg = {
                        ...cfg,
                        lang: msg.lang !== undefined ? msg.lang : cfg.lang,
                        customLangInput: msg.customLangInput !== undefined ? msg.customLangInput : cfg.customLangInput
                    };
                    const i18nBundle = await resolveLocalizedBundle(effectiveCfg, {
                        navLangs: msg.navLangs || null,
                        docLang: msg.docLang || null
                    });
                    sendResponse({ ok: true, i18n: i18nBundle });
                    return;
                }
                case 'LS_SET_CONFIG': {
                    const { config: saved, i18n } = await saveConfig(msg.config, {
                        navLangs: msg.navLangs || null,
                        docLang: msg.docLang || null,
                        originSaveId: msg.originSaveId || null
                    });
                    sendResponse({ ok: true, config: saved, i18n });
                    return;
                }
                case 'LS_LOOKUP_OFFLINE_IP': {
                    const db = await ensureOfflineGeoDb();
                    const t0 = performance.now();
                    const hit = db ? db.lookup(msg.ip) : null;
                    const ms = Number((performance.now() - t0).toFixed(4));
                    sendResponse({ ok: true, hit, ms, dbStats: db ? db.getStats() : null });
                    return;
                }
                case 'LS_RESOLVE_DOMAIN': {
                    const info = await resolveDomainIntel(msg.domain, {
                        enrichCity: Boolean(msg.enrichCity),
                        senderTabId: sender?.tab?.id || null
                    });
                    sendResponse({ ok: true, info });
                    return;
                }
                case 'LS_FETCH_SHODAN': {
                    const shodan = await resolveShodan(msg.ip, msg.domain || '');
                    sendResponse({ ok: true, shodan });
                    return;
                }
                case 'LS_FETCH_RDAP': {
                    const rdap = await resolveRdap(msg.ip);
                    sendResponse({ ok: true, rdap });
                    return;
                }
                case 'LS_PROBE_SHORTENER': {
                    const resolved = await probeShortenerUrl(msg.url, { forceNetworkProbe: Boolean(msg.forceNetworkProbe) });
                    sendResponse({ ok: true, resolved });
                    return;
                }
                case 'LS_BUILD_REPORT': {
                    const cfg = await ensureConfigLoaded();
                    await ensureCacheHydrated();
                    const format = msg.format || 'html';
                    if (format === 'markdown-card') {
                        const md = buildMarkdownSecurityCard(
                            msg.info || {},
                            msg.resolved || {},
                            msg.shodan || null,
                            { lang: msg.lang || 'en', nameFormat: cfg.nameFormat }
                        );
                        sendResponse({ ok: true, content: md });
                        return;
                    }
                    const host = msg.host || 'page';
                    const dateStr = new Date().toISOString().slice(0, 10);
                    // Enrich any items from SW domainCache & shodanCache before building report
                    const rawItems = Array.isArray(msg.items) ? msg.items : [];
                    const enriched = rawItems.map((it) => {
                        const dom = String(it.finalDom || it.domain || '').toLowerCase();
                        const cached = domainCache.get(dom) || domainCache.get('www.' + dom);
                        const ip = it.ip || cached?.ip || '';
                        const code = (it.code || cached?.code || '').toUpperCase();
                        const country = it.country || cached?.rawCountry || (code ? formatCountryName(code, '', { lang: 'en', nameFormat: 'en' }) : '');
                        const sh = (ip && shodanCache.get(ip)) || cached?.shodan || null;
                        const ports = (it.ports && it.ports.length) ? it.ports : (sh?.ports || []);
                        const vulns = (it.vulns && it.vulns.length) ? it.vulns : (sh?.vulns || []);
                        const provider = it.provider || (cached?.provider ? cached.provider.name : '');
                        return {
                            ...it,
                            ip,
                            code,
                            country,
                            city: (it.city && it.city !== '-') ? it.city : (cached?.city || ''),
                            isp: (it.isp && it.isp !== '-') ? it.isp : (cached?.isp || ''),
                            provider,
                            ports,
                            vulns
                        };
                    });
                    if (format === 'csv') {
                        const csv = buildCsvReport(enriched);
                        sendResponse({
                            ok: true,
                            content: csv,
                            count: enriched.length,
                            filename: `linkscope-intel-${host}-${dateStr}.csv`,
                            mime: 'text/csv;charset=utf-8'
                        });
                        return;
                    }
                    const html = buildHtmlWarRoomReport(enriched, { currentHost: host, dateStr });
                    sendResponse({
                        ok: true,
                        content: html,
                        count: enriched.length,
                        filename: `linkscope-warroom-${host}-${dateStr}.html`,
                        mime: 'text/html;charset=utf-8'
                    });
                    return;
                }
                case 'LS_REPORT_LINK_INTEL': {
                    const tabId = sender?.tab?.id;
                    if (!tabId) { sendResponse({ ok: false }); return; }
                    const cfg = await ensureConfigLoaded();
                    await ensureTabIntelHydrated();
                    const st = getOrCreateTabState(tabId, msg.pageUrl || sender.tab.url || '', msg.pageHost || '');
                    const rows = Array.isArray(msg.rows) ? msg.rows : (msg.row ? [msg.row] : []);
                    for (const row of rows) {
                        if (!row || !row.cleanUrl) continue;
                        const codeUpper = (row.code || '').toUpperCase();
                        const countryText = row.country || (codeUpper ? formatCountryName(codeUpper, '', { lang: 'en', nameFormat: 'en' }) : '');
                        const isPhish = checkPhishing(row.finalDom, cfg.detectPhishing !== false);
                        const risk = computeLinkRisk({
                            domain: row.finalDom,
                            url: row.cleanUrl,
                            isPhish,
                            detectPhishing: cfg.detectPhishing !== false,
                            shodan: { ports: row.ports || [], vulns: row.vulns || [] },
                            isRedirect: row.isRedirect,
                            hopsCount: (row.hops || []).length || 1,
                            strippedCount: row.strippedCount || 0
                        });
                        st.links.set(row.cleanUrl, { ...row, code: codeUpper, country: countryText, isPhish, risk });
                    }
                    st.updatedAt = Date.now();
                    schedulePersistTabIntel();
                    updateActionBadgeForTab(tabId);
                    broadcastTabIntel(tabId);
                    sendResponse({ ok: true, count: st.links.size });
                    return;
                }
                case 'LS_GET_TAB_INTEL': {
                    let targetTabId = msg.tabId ? Number(msg.tabId) : null;
                    if (!targetTabId) {
                        const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
                        targetTabId = active?.id;
                    }
                    await ensureTabIntelHydrated();
                    await ensureOfflineGeoDb();
                    sendResponse({ ok: true, intel: serializeTabIntel(targetTabId) });
                    return;
                }
                case 'LS_RESCAN_TAB': {
                    let tabId = msg.tabId ? Number(msg.tabId) : null;
                    if (!tabId) {
                        const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
                        tabId = active?.id;
                    }
                    await ensureTabIntelHydrated();
                    if (tabId) {
                        tabIntelMap.delete(tabId);
                        schedulePersistTabIntel();
                        updateActionBadgeForTab(tabId);
                        broadcastTabIntel(tabId);
                        chrome.tabs.sendMessage(tabId, { type: 'LS_RESCAN' }).catch(() => {});
                    }
                    sendResponse({ ok: true });
                    return;
                }
                case 'LS_OPEN_INPAGE_STUDIO': {
                    let tabId = msg.tabId ? Number(msg.tabId) : null;
                    if (!tabId) {
                        const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
                        tabId = active?.id;
                    }
                    if (tabId) {
                        await chrome.tabs.sendMessage(tabId, { type: 'LS_OPEN_STUDIO' }).catch(() => {});
                    }
                    sendResponse({ ok: true });
                    return;
                }
                case 'LS_CLEAR_CACHE': {
                    const cacheCount = await clearAllCachesCrossTab();
                    sendResponse({ ok: true, cacheCount });
                    return;
                }
                default:
                    sendResponse({ ok: false, error: 'Unknown message type' });
            }
        } catch (err) {
            sendResponse({ ok: false, error: err?.message || String(err) });
        }
    })();

    return true;
});

// Warm startup
ensureConfigLoaded();
ensureCacheHydrated();
ensureTabIntelHydrated();
ensureOfflineGeoDb();
ensureI18nPack();

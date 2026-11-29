// LinkScope MV3 Background Service Worker
// - 0ms Local Offline GeoIP/ASN/Country lookup (< 2 MB LSGP v1 binary DB)
// - 100% Webpage-CSP-Immune DoH, Shodan InternetDB, Live RDAP, Shortener Probing & Online GeoIP Fallback
// - Real-time Per-Tab Link Intelligence Store for Popup & Side Panel War-Room

import {
    loadOfflineGeoIPFromGzip,
    resolveDNS,
    queryOnlineGeoIP,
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
    isPrivateOrLocalIp
} from '../vendor/core/index.js';

const STORAGE_CFG_KEY = 'linkscope_ext_config_v2';
const STORAGE_DOMAIN_CACHE_KEY = 'linkscope_ext_domain_cache_v2';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 1500;

let geoDbPromise = null;
let geoDbInstance = null;
let geoDbLoadMs = 0;

let cachedConfig = { ...DEFAULT_EXTENSION_CONFIG };
let configLoadedPromise = null;
let cacheHydratedPromise = null;
let configPersistTimer = null;
const domainCache = new Map();
const shodanCache = new Map();
const rdapCache = new Map();
const inflightDomain = new Map();
const inflightShodan = new Map();

// Per-tab live intelligence: tabId -> { host, url, updatedAt, links: Map<finalUrl, row>, focusedDomain }
const tabIntelMap = new Map();

function ensureConfigLoaded() {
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
            return cachedConfig;
        })();
    }
    return configLoadedPromise;
}

function schedulePersistConfig(cfgSnapshot) {
    clearTimeout(configPersistTimer);
    configPersistTimer = setTimeout(async () => {
        try {
            await chrome.storage.sync.set({ [STORAGE_CFG_KEY]: cfgSnapshot });
        } catch (e) {
            try {
                await chrome.storage.local.set({ [STORAGE_CFG_KEY]: cfgSnapshot });
            } catch (e2) {}
        }
    }, 220);
}

async function saveConfig(nextCfg) {
    await ensureConfigLoaded();
    cachedConfig = normalizeExtensionConfig(nextCfg);
    schedulePersistConfig(cachedConfig);
    // Broadcast updated config to all tabs & side panels
    try {
        const tabs = await chrome.tabs.query({});
        for (const tab of tabs) {
            if (tab.id) {
                chrome.tabs.sendMessage(tab.id, { type: 'LS_CONFIG_UPDATED', config: cachedConfig }).catch(() => {});
            }
        }
    } catch (e) {}
    chrome.runtime.sendMessage({ type: 'LS_CONFIG_UPDATED', config: cachedConfig }).catch(() => {});
    return cachedConfig;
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
                    if (entry && entry.ts && (now - entry.ts < CACHE_TTL_MS) && entry.ip) {
                        if (!domainCache.has(dom)) domainCache.set(dom, entry);
                        if (entry.shodan && !shodanCache.has(entry.ip)) shodanCache.set(entry.ip, entry.shodan);
                    }
                }
            } catch (e) {}
        })();
    }
    return cacheHydratedPromise;
}

let persistTimer = null;
function schedulePersistCache() {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(async () => {
        try {
            const entries = Array.from(domainCache.entries());
            entries.sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0));
            const trimmed = Object.fromEntries(entries.slice(0, CACHE_MAX));
            await chrome.storage.local.set({ [STORAGE_DOMAIN_CACHE_KEY]: trimmed });
        } catch (e) {}
    }, 1500);
}

/**
 * Core Domain Intelligence Resolver:
 * 1. DoH A/CNAME resolution via Service Worker (100% webpage CSP-immune)
 * 2. 0ms Local Offline GeoIP/ASN/Country lookup (LSGP v1)
 * 3. Online GeoIP fallback ONLY if IP is unknown offline (or optional on-hover city enrichment)
 */
async function resolveDomainIntel(domain, { enrichCity = false } = {}) {
    const cleanDom = String(domain || '').trim().toLowerCase();
    if (!cleanDom) return null;

    await ensureCacheHydrated();
    const existing = domainCache.get(cleanDom);
    if (existing && existing.ip && (!enrichCity || (existing.city && existing.city !== '-'))) {
        return existing;
    }

    const flightKey = `${cleanDom}|city=${enrichCity ? 1 : 0}`;
    if (inflightDomain.has(flightKey)) return inflightDomain.get(flightKey);

    const task = (async () => {
        const cfg = await ensureConfigLoaded();
        const isPhish = checkPhishing(cleanDom, cfg.detectPhishing !== false);

        let ip = existing?.ip || null;
        let ping = existing?.ping ?? null;
        let cname = existing?.cname || null;

        if (!ip) {
            const dns = await resolveDNS(cleanDom, { provider: cfg.dohProvider || 'google' });
            if (!dns || !dns.ip) return null;
            ip = dns.ip;
            ping = dns.ping;
            cname = dns.cname;
        }

        // Step 2: 0ms Offline GeoIP / ASN / Country Lookup
        const db = await ensureOfflineGeoDb();
        const tGeo0 = performance.now();
        let offlineHit = db ? db.lookup(ip) : null;
        const offlineGeoMs = Number((performance.now() - tGeo0).toFixed(3));

        let code = offlineHit?.code || existing?.code || '';
        let rawCountry = existing?.rawCountry || '';
        let city = existing?.city || '-';
        let isp = offlineHit ? (offlineHit.asn ? `${offlineHit.isp} (${offlineHit.asn})` : offlineHit.isp) : (existing?.isp || '-');
        let asn = offlineHit?.asn || existing?.asn || '';
        let provider = offlineHit?.provider || detectCloudProvider(isp, '', cname, cleanDom, offlineHit?.asnNum || 0);
        let geoSource = offlineHit ? 'offline:lsgp' : (existing?.geoSource || '');

        // Step 3: Online GeoIP fallback ONLY when IP isn't found offline, or on-demand city enrichment when hovering
        const needOnlineFallback = !code && !isPrivateOrLocalIp(ip);
        const needCityEnrich = enrichCity && cfg.enrichCityOnline !== false && (!city || city === '-') && !isPrivateOrLocalIp(ip);

        if (needOnlineFallback || needCityEnrich) {
            const online = await queryOnlineGeoIP(ip);
            if (online) {
                if (!code && online.code) code = online.code;
                if (online.rawCountry) rawCountry = online.rawCountry;
                if (online.city && online.city !== '-') city = online.city;
                if ((!offlineHit || !offlineHit.isp || offlineHit.isp.startsWith('AS')) && online.isp && online.isp !== '-') {
                    isp = online.asn ? `${online.isp} (${online.asn})` : online.isp;
                    asn = online.asn || asn;
                }
                if (!provider) {
                    provider = detectCloudProvider(online.isp, '', cname, cleanDom, online.asn);
                }
                geoSource = offlineHit ? 'offline:lsgp+city' : (online.source || 'online');
            }
        }

        if (!code && isPrivateOrLocalIp(ip)) {
            code = '';
            rawCountry = 'Local / Private Network';
            isp = 'RFC1918 / Localhost';
            geoSource = 'local';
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
            isp,
            asn,
            provider,
            isPhish,
            geoSource,
            shodan: shodanCache.get(ip) || existing?.shodan || null,
            ts: Date.now()
        };

        domainCache.set(cleanDom, info);
        schedulePersistCache();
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
        const res = await fetchShodanInternetDB(ip);
        if (res) {
            shodanCache.set(ip, res);
            if (domain && domainCache.has(domain)) {
                const entry = domainCache.get(domain);
                entry.shodan = res;
                schedulePersistCache();
            }
            // Also update any tab rows referencing this IP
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
                            shodan: res,
                            isRedirect: row.isRedirect,
                            hopsCount: (row.hops || []).length,
                            strippedCount: row.strippedCount
                        });
                        touched = true;
                    }
                }
                if (touched) {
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

async function readFirstBytesAsText(res, maxBytes = 4096) {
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
    const probeFetch = async (targetUrl) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
            const res = await fetch(targetUrl, {
                method: 'GET',
                redirect: 'follow',
                credentials: 'omit',
                cache: 'no-store',
                signal: controller.signal
            });
            const finalUrl = res.url || targetUrl;
            let html = '';
            if (finalUrl === targetUrl) {
                html = await readFirstBytesAsText(res, 4096);
            } else if (res.body && typeof res.body.cancel === 'function') {
                res.body.cancel().catch(() => {});
            }
            return { finalUrl, html };
        } finally {
            clearTimeout(timer);
        }
    };

    const resolved = await resolveFinalUrl(rawUrl, {
        unwrapRedirects: cfg.unwrapRedirects !== false,
        stripTrackers: cfg.stripTrackers !== false,
        allowNetworkProbe: cfg.probeShorteners !== false,
        probeUrl: probeFetch
    });

    // Optional explicit probe (e.g., for testing or custom shortener redirectors)
    if (forceNetworkProbe && resolved && !resolved.isRedirect && cfg.probeShorteners !== false) {
        try {
            const probed = await probeFetch(resolved.finalUrl);
            if (probed && probed.finalUrl && probed.finalUrl !== resolved.finalUrl) {
                return resolveFinalUrl(probed.finalUrl, {
                    unwrapRedirects: cfg.unwrapRedirects !== false,
                    stripTrackers: cfg.stripTrackers !== false,
                    allowNetworkProbe: false
                }).then(r2 => r2 ? {
                    ...r2,
                    isRedirect: true,
                    hops: [resolved.originalDomain, ...(r2.hops || []).filter(h => h !== resolved.originalDomain)]
                } : resolved);
            }
        } catch (e) {}
    }
    return resolved;
}

async function openWarRoomPanel(tabId) {
    try {
        if (tabId && chrome.sidePanel && typeof chrome.sidePanel.open === 'function') {
            await chrome.sidePanel.open({ tabId });
            return true;
        }
        if (typeof browser !== 'undefined' && browser.sidebarAction && typeof browser.sidebarAction.open === 'function') {
            await browser.sidebarAction.open();
            return true;
        }
    } catch (e) {}
    return false;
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

// Lifecycle & Context Menus
chrome.runtime.onInstalled.addListener(async () => {
    await ensureConfigLoaded();
    await ensureOfflineGeoDb();
    try {
        chrome.contextMenus.removeAll(() => {
            chrome.contextMenus.create({
                id: 'ls-inspect-warroom',
                title: 'Inspect Link in LinkScope War-Room',
                contexts: ['link']
            });
            chrome.contextMenus.create({
                id: 'ls-copy-md-card',
                title: 'Copy LinkScope Markdown Security Card',
                contexts: ['link']
            });
        });
    } catch (e) {}
});

chrome.contextMenus?.onClicked.addListener(async (info, tab) => {
    if (!info.linkUrl || !tab?.id) return;
    if (info.menuItemId === 'ls-inspect-warroom') {
        await openWarRoomPanel(tab.id);
        const resolved = await probeShortenerUrl(info.linkUrl);
        if (resolved?.finalDomain) {
            let pageHost = '';
            try { pageHost = new URL(tab.url || '').hostname; } catch (e) {}
            const st = getOrCreateTabState(tab.id, tab.url || '', pageHost);
            st.focusedDomain = resolved.finalDomain;
            const domInfo = await resolveDomainIntel(resolved.finalDomain, { enrichCity: true });
            if (domInfo) {
                const risk = computeLinkRisk({
                    domain: resolved.finalDomain,
                    url: resolved.cleanUrl,
                    isPhish: domInfo.isPhish,
                    shodan: domInfo.shodan,
                    isRedirect: resolved.isRedirect,
                    hopsCount: resolved.hops.length,
                    strippedCount: resolved.strippedCount
                });
                st.links.set(resolved.cleanUrl, {
                    rawUrl: info.linkUrl,
                    finalUrl: resolved.finalUrl,
                    cleanUrl: resolved.cleanUrl,
                    finalDom: resolved.finalDomain,
                    rootDom: domInfo.rootDomain,
                    ip: domInfo.ip,
                    code: (domInfo.code || '').toUpperCase(),
                    country: domInfo.rawCountry || '',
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
                broadcastTabIntel(tab.id);
            }
        }
    } else if (info.menuItemId === 'ls-copy-md-card') {
        const resolved = await probeShortenerUrl(info.linkUrl);
        if (resolved?.finalDomain) {
            const domInfo = await resolveDomainIntel(resolved.finalDomain, { enrichCity: true });
            const shodan = domInfo?.ip ? await resolveShodan(domInfo.ip, resolved.finalDomain) : null;
            const md = buildMarkdownSecurityCard(domInfo || { domain: resolved.finalDomain }, resolved, shodan);
            chrome.tabs.sendMessage(tab.id, { type: 'LS_COPY_TEXT', text: md, toast: 'Markdown Security Card copied' }).catch(() => {});
        }
    }
});

chrome.tabs.onRemoved.addListener((tabId) => {
    tabIntelMap.delete(tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.status === 'loading' && changeInfo.url) {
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
        updateActionBadgeForTab(tabId);
        broadcastTabIntel(tabId);
    }
});

// Unified Message Router
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return false;

    (async () => {
        try {
            switch (msg.type) {
                case 'LS_GET_CONFIG': {
                    const cfg = await ensureConfigLoaded();
                    const db = await ensureOfflineGeoDb();
                    sendResponse({
                        ok: true,
                        config: cfg,
                        dbStats: db ? db.getStats() : null,
                        geoDbLoadMs
                    });
                    return;
                }
                case 'LS_SET_CONFIG': {
                    const saved = await saveConfig(msg.config);
                    sendResponse({ ok: true, config: saved });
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
                    const info = await resolveDomainIntel(msg.domain, { enrichCity: Boolean(msg.enrichCity) });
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
                case 'LS_REPORT_LINK_INTEL': {
                    const tabId = sender?.tab?.id;
                    if (!tabId) { sendResponse({ ok: false }); return; }
                    const st = getOrCreateTabState(tabId, msg.pageUrl || sender.tab.url || '', msg.pageHost || '');
                    const rows = Array.isArray(msg.rows) ? msg.rows : (msg.row ? [msg.row] : []);
                    for (const row of rows) {
                        if (!row || !row.cleanUrl) continue;
                        const risk = computeLinkRisk({
                            domain: row.finalDom,
                            url: row.cleanUrl,
                            isPhish: row.isPhish,
                            shodan: { ports: row.ports || [], vulns: row.vulns || [] },
                            isRedirect: row.isRedirect,
                            hopsCount: (row.hops || []).length || 1,
                            strippedCount: row.strippedCount || 0
                        });
                        st.links.set(row.cleanUrl, { ...row, risk });
                    }
                    st.updatedAt = Date.now();
                    updateActionBadgeForTab(tabId);
                    broadcastTabIntel(tabId);
                    sendResponse({ ok: true, count: st.links.size });
                    return;
                }
                case 'LS_GET_TAB_INTEL': {
                    let targetTabId = msg.tabId;
                    if (!targetTabId) {
                        const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
                        targetTabId = active?.id;
                    }
                    await ensureOfflineGeoDb();
                    sendResponse({ ok: true, intel: serializeTabIntel(targetTabId) });
                    return;
                }
                case 'LS_OPEN_WAR_ROOM': {
                    let tabId = msg.tabId || sender?.tab?.id;
                    if (!tabId) {
                        const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
                        tabId = active?.id;
                    }
                    if (tabId && msg.focusDomain) {
                        const st = tabIntelMap.get(tabId);
                        if (st) {
                            st.focusedDomain = msg.focusDomain;
                            broadcastTabIntel(tabId);
                        }
                    }
                    const opened = await openWarRoomPanel(tabId);
                    sendResponse({ ok: true, opened });
                    return;
                }
                case 'LS_RESCAN_TAB': {
                    let tabId = msg.tabId;
                    if (!tabId) {
                        const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
                        tabId = active?.id;
                    }
                    if (tabId) {
                        tabIntelMap.delete(tabId);
                        updateActionBadgeForTab(tabId);
                        broadcastTabIntel(tabId);
                        chrome.tabs.sendMessage(tabId, { type: 'LS_RESCAN' }).catch(() => {});
                    }
                    sendResponse({ ok: true });
                    return;
                }
                case 'LS_CLEAR_CACHE': {
                    await ensureCacheHydrated();
                    domainCache.clear();
                    shodanCache.clear();
                    rdapCache.clear();
                    await chrome.storage.local.remove(STORAGE_DOMAIN_CACHE_KEY);
                    sendResponse({ ok: true });
                    return;
                }
                default:
                    sendResponse({ ok: false, error: 'Unknown message type' });
            }
        } catch (err) {
            sendResponse({ ok: false, error: err?.message || String(err) });
        }
    })();

    return true; // keep async sendResponse channel open
});

// Warm startup
ensureConfigLoaded();
ensureCacheHydrated();
ensureOfflineGeoDb();

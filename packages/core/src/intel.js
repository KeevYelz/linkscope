// LinkScope Core — DoH, Shodan InternetDB, Live RDAP, Online GeoIP Fallback & OSINT URL Builders

import { getRootDomain, isPrivateOrLocalIp } from './security.js';

export const PRODUCT_LINKS = Object.freeze({
    homepage: 'https://greasyfork.org/en/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector',
    feedback: 'https://greasyfork.org/en/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector/feedback',
    github: 'https://github.com/KeevYelz/linkscope',
    extensionWaitlist: 'https://github.com/KeevYelz/linkscope#native-mv3-extension'
});

export function getDomainWhoisUrl(domain) {
    return `https://who.is/whois/${encodeURIComponent(domain || '')}`;
}

export function getIpWhoisUrl(ip) {
    return `https://bgp.he.net/ip/${encodeURIComponent(ip || '')}`;
}

export function getShodanHostUrl(ip) {
    return `https://www.shodan.io/host/${encodeURIComponent(ip || '')}`;
}

export function getVirusTotalDomainUrl(domain) {
    return `https://www.virustotal.com/gui/domain/${encodeURIComponent(domain || '')}`;
}

export function getWaybackUrl(url) {
    return `https://web.archive.org/web/*/${encodeURIComponent(url || '')}`;
}

export function getDohEndpoints(domain, provider = 'google') {
    const enc = encodeURIComponent(domain || '');
    const map = {
        google: { url: `https://dns.google/resolve?name=${enc}&type=A`, headers: {} },
        cloudflare: { url: `https://cloudflare-dns.com/dns-query?name=${enc}&type=A`, headers: { 'Accept': 'application/dns-json' } },
        dohpub: { url: `https://doh.pub/dns-query?name=${enc}&type=A`, headers: { 'Accept': 'application/dns-json' } }
    };
    const key = provider === 'quad9' ? 'dohpub' : provider;
    const primary = map[key] || map.google;
    const backup = key === 'cloudflare' ? map.google : map.cloudflare;
    return [primary, backup];
}

export function parseDnsJsonResponse(json, elapsedMs = 0) {
    if (!json || !Array.isArray(json.Answer)) return null;
    const cnameRec = json.Answer.find(x => x.type === 5);
    const aRec = json.Answer.find(x => x.type === 1 || x.type === 28);
    if (aRec && aRec.data) {
        return {
            ip: String(aRec.data).trim(),
            ping: Math.max(0, Math.round(elapsedMs)),
            cname: cnameRec && cnameRec.data ? String(cnameRec.data).replace(/\.$/, '') : null
        };
    }
    return null;
}

/**
 * Lightweight FIFO concurrency limiter (zero dependencies).
 * Prevents DoH / GeoIP burst stampedes during dense page scans.
 */
export function createConcurrencyQueue(maxConcurrent = 6) {
    const limit = Math.max(1, Number(maxConcurrent) || 6);
    let active = 0;
    const queue = [];

    function pump() {
        while (active < limit && queue.length > 0) {
            const job = queue.shift();
            active++;
            Promise.resolve()
                .then(job.fn)
                .then(job.resolve, job.reject)
                .finally(() => {
                    active--;
                    pump();
                });
        }
    }

    return {
        enqueue(fn) {
            return new Promise((resolve, reject) => {
                queue.push({ fn, resolve, reject });
                pump();
            });
        },
        stats() {
            return { active, queued: queue.length, limit };
        }
    };
}

/**
 * Default fetch-based HTTP adapter (for MV3 Service Worker / Node 24+).
 * Returns { status, text, finalUrl }.
 */
export async function defaultHttpFetch(url, { headers = {}, timeout = 3500 } = {}) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeout) : null;
    try {
        const res = await fetch(url, {
            method: 'GET',
            credentials: 'omit',
            cache: 'no-store',
            headers,
            signal: controller ? controller.signal : undefined
        });
        const text = await res.text();
        return { status: res.status, text, finalUrl: res.url || url };
    } finally {
        if (timer) clearTimeout(timer);
    }
}

export async function resolveDNS(domain, { provider = 'google', httpFetch = defaultHttpFetch, now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) } = {}) {
    const cleanedHost = String(domain || '').trim().replace(/^\[|\]$/g, '');
    if (!cleanedHost) return { ip: null, ping: null, cname: null };
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(cleanedHost) || cleanedHost.includes(':')) {
        return { ip: cleanedHost, ping: 0, cname: null };
    }
    const endpoints = getDohEndpoints(cleanedHost, provider);
    for (const ep of endpoints) {
        const t0 = now();
        try {
            const res = await httpFetch(ep.url, { headers: ep.headers, timeout: 3000 });
            if (res && res.status === 200) {
                const parsed = parseDnsJsonResponse(JSON.parse(res.text), now() - t0);
                if (parsed) return parsed;
            }
        } catch (e) {}
    }
    return { ip: null, ping: null, cname: null };
}

export async function queryOnlineGeoIP(ip, { httpFetch = defaultHttpFetch } = {}) {
    if (!ip || isPrivateOrLocalIp(ip)) return null;
    const targetIp = String(ip).trim().toLowerCase();
    const isValidIso2 = (cc) => typeof cc === 'string' && /^[a-z]{2}$/i.test(cc.trim());
    // 1. ipwho.is
    try {
        const res = await httpFetch(`https://ipwho.is/${encodeURIComponent(ip)}`, { timeout: 3000 });
        if (res && res.status === 200) {
            const data = JSON.parse(res.text);
            const returnedIp = typeof data?.ip === 'string' ? data.ip.trim().toLowerCase() : '';
            if (data && data.success !== false && isValidIso2(data.country_code) && (!returnedIp || returnedIp === targetIp)) {
                return {
                    ip: returnedIp || targetIp,
                    code: String(data.country_code).trim().toLowerCase(),
                    rawCountry: data.country || '',
                    city: data.city || '-',
                    isp: data.connection?.isp || data.connection?.org || data.isp || '-',
                    asn: data.connection?.asn ? 'AS' + String(data.connection.asn).replace(/^AS/i, '') : '',
                    source: 'online:ipwho'
                };
            }
        }
    } catch (e) {}

    // 2. free.freeipapi.com
    try {
        const res = await httpFetch(`https://free.freeipapi.com/api/v1/json/${encodeURIComponent(ip)}`, { timeout: 3000 });
        if (res && res.status === 200) {
            const data = JSON.parse(res.text);
            const returnedIp = typeof data?.ipAddress === 'string' ? data.ipAddress.trim().toLowerCase() : '';
            if (data && isValidIso2(data.countryCode) && (!returnedIp || returnedIp === targetIp)) {
                return {
                    ip: returnedIp || targetIp,
                    code: String(data.countryCode).trim().toLowerCase(),
                    rawCountry: data.countryName || '',
                    city: data.cityName || '-',
                    isp: data.asnOrganization || '-',
                    asn: data.asn ? 'AS' + String(data.asn).replace(/^AS/i, '') : '',
                    source: 'online:freeipapi'
                };
            }
        }
    } catch (e) {}

    // 3. ARIN RDAP fallback
    try {
        const res = await httpFetch(`https://rdap.arin.net/registry/ip/${encodeURIComponent(ip)}`, { timeout: 3500 });
        if (res && res.status === 200) {
            const data = JSON.parse(res.text);
            if (data && isValidIso2(data.country)) {
                return {
                    ip: targetIp,
                    code: String(data.country).trim().toLowerCase(),
                    rawCountry: data.country,
                    city: '-',
                    isp: data.name || '-',
                    asn: data.handle || '',
                    source: 'online:rdap'
                };
            }
        }
    } catch (e) {}

    return null;
}

/**
 * Reconcile Offline BGP/RIR GeoIP (`offlineHit`) with Online Physical PoP GeoIP (`online`).
 * Guarantees country code, rawCountry, and city NEVER mismatch (e.g., AWS CloudFront RIR US vs physical TW Taipei PoP).
 */
export function mergeOfflineAndOnlineGeo({ ip = '', offlineHit = null, online = null, existing = null } = {}) {
    const cleanIp = String(ip || '').trim().toLowerCase();
    const isValidIso2 = (cc) => typeof cc === 'string' && /^[a-z]{2}$/i.test(cc.trim());
    const existingSameIp = Boolean(existing && (!existing.ip || String(existing.ip).trim().toLowerCase() === cleanIp));

    let code = offlineHit?.code ? String(offlineHit.code).trim().toLowerCase() : (existingSameIp && existing?.code ? String(existing.code).trim().toLowerCase() : '');
    let rawCountry = existingSameIp && existing?.rawCountry && (!code || String(existing.code || '').trim().toLowerCase() === code) ? existing.rawCountry : '';
    let city = existingSameIp && existing?.city && existing.city !== '-' && (!code || String(existing.code || '').trim().toLowerCase() === code) ? existing.city : '-';
    let isp = offlineHit ? (offlineHit.asn ? `${offlineHit.isp} (${offlineHit.asn})` : offlineHit.isp) : (existingSameIp && existing?.isp ? existing.isp : '-');
    let asn = offlineHit?.asn || (existingSameIp && existing?.asn ? existing.asn : '');
    let geoSource = offlineHit ? 'offline:lsgp' : (existingSameIp && existing?.geoSource ? existing.geoSource : '');

    if (online && typeof online === 'object') {
        const onlineIpOk = !online.ip || !cleanIp || String(online.ip).trim().toLowerCase() === cleanIp;
        const onlineCode = isValidIso2(online.code) ? String(online.code).trim().toLowerCase() : '';
        const isPhysicalGeoSource = online.source === 'online:ipwho' || online.source === 'online:freeipapi';

        if (onlineIpOk && onlineCode) {
            if (isPhysicalGeoSource) {
                // Physical PoP GeoIP overrides RIR registration country so country & city are 100% consistent
                code = onlineCode;
                rawCountry = online.rawCountry || '';
                city = (online.city && online.city !== '-') ? String(online.city).trim() : '-';
            } else if (!code) {
                code = onlineCode;
                rawCountry = online.rawCountry || '';
            }
            if ((!offlineHit || !offlineHit.isp || offlineHit.isp.startsWith('AS')) && online.isp && online.isp !== '-') {
                isp = online.asn ? `${online.isp} (${online.asn})` : online.isp;
                asn = online.asn || asn;
            }
            geoSource = offlineHit ? 'offline:lsgp+city' : (online.source || 'online');
        }
    }

    return { code, rawCountry, city, isp, asn, geoSource };
}

export async function fetchShodanInternetDB(ip, { httpFetch = defaultHttpFetch } = {}) {
    if (!ip || isPrivateOrLocalIp(ip)) {
        return { ports: [], vulns: [], tags: [], hostnames: [], notFound: true };
    }
    try {
        const res = await httpFetch(`https://internetdb.shodan.io/${encodeURIComponent(ip)}`, { timeout: 3500 });
        if (!res) return null;
        if (res.status === 404) {
            return { ports: [], vulns: [], tags: [], hostnames: [], notFound: true };
        }
        if (res.status !== 200) return null;
        const d = JSON.parse(res.text);
        if (!d || typeof d !== 'object' || d.detail || (!Array.isArray(d.ports) && !Array.isArray(d.vulns))) {
            return null;
        }
        return {
            ports: Array.isArray(d.ports) ? d.ports.map(Number).filter(n => Number.isInteger(n) && n > 0 && n <= 65535).sort((a, b) => a - b) : [],
            vulns: Array.isArray(d.vulns) ? d.vulns.map(String) : [],
            tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
            hostnames: Array.isArray(d.hostnames) ? d.hostnames.slice(0, 5).map(String) : [],
            notFound: false
        };
    } catch (e) {
        return null;
    }
}

export async function fetchLiveRDAP(ip, { httpFetch = defaultHttpFetch } = {}) {
    if (!ip || isPrivateOrLocalIp(ip)) return null;
    try {
        const res = await httpFetch(`https://rdap.arin.net/registry/ip/${encodeURIComponent(ip)}`, { timeout: 4000 });
        if (!res || res.status !== 200) return null;
        const d = JSON.parse(res.text);
        if (!d || typeof d !== 'object' || (!d.name && !d.handle && !d.startAddress)) return null;
        const netRange = (d.startAddress && d.endAddress) ? `${d.startAddress} - ${d.endAddress}` : (d.handle || '-');
        const regEvent = d.events ? d.events.find(e => e.eventAction === 'registration' || e.eventAction === 'last changed') : null;
        const remarks = d.remarks && d.remarks[0] && d.remarks[0].description ? d.remarks[0].description.slice(0, 2).join(', ') : '';
        return {
            netName: d.name || '-',
            netRange,
            updated: regEvent && regEvent.eventDate ? String(regEvent.eventDate).slice(0, 10) : '-',
            remarks
        };
    } catch (e) {
        return null;
    }
}

export function resolveContextualUtility(info, resolved, lang = 'en', t = (k) => k) {
    if (typeof info === 'string') {
        info = { domain: info, rootDomain: getRootDomain(info) };
    }
    if (typeof resolved === 'string') {
        resolved = { finalUrl: resolved, cleanUrl: resolved, strippedCount: 0 };
    }
    info = info || {};
    resolved = resolved || {};
    const root = (info.rootDomain || info.domain || '').toLowerCase();
    const fullHost = (info.domain || '').toLowerCase();
    const targetCleanUrl = resolved.cleanUrl || resolved.finalUrl || '';
    const encUrl = encodeURIComponent(targetCleanUrl);
    const encRoot = encodeURIComponent(root);
    const encHost = encodeURIComponent(fullHost || root);

    const activeLangLower = String(lang || 'en').toLowerCase();
    const isTwHkUser = activeLangLower === 'zh-tw' || activeLangLower === 'zh-hk' || activeLangLower.includes('zh-hant');

    if (/(?:amazon\.|shopee\.|aliexpress\.|taobao\.com|tmall\.com|jd\.com|pinduoduo\.com|yangkeduo\.com|ebay\.|pchome\.com|momoshop\.com|rakuten\.|books\.com\.tw|eslite\.com|pinkoi\.com|iherb\.com|walmart\.com|bestbuy\.com|target\.com|newegg\.com|bhphotovideo\.com|coupang\.com|mercari\.|lazada\.|flipkart\.com|gmarket\.co\.kr|etmall\.com\.tw|friday\.tw|buy\.yahoo|shopping\.yahoo)/i.test(fullHost)) {
        let priceUrl;
        if (/amazon\./i.test(root)) {
            priceUrl = `https://camelcamelcamel.com/search?sq=${encUrl}`;
        } else if (isTwHkUser) {
            priceUrl = `https://biggo.com.tw/s/?q=${encUrl}`;
        } else {
            priceUrl = `https://pricespy.co.uk/search?search=${encRoot}`;
        }
        return {
            category: 'ecommerce',
            btnLabel: `📈 ${t('priceHistoryBtn')}`,
            btnUrl: priceUrl,
            barIcon: '📈',
            barText: t('barEcom'),
            barUrl: priceUrl
        };
    }

    if (/(?:steampowered\.com|steamcommunity\.com|epicgames\.com|gog\.com|humblebundle\.com|fanatical\.com|greenmangaming\.com|playstation\.com|xbox\.com|nintendo\.com|itch\.io|dlsite\.com|dmm\.co\.jp|gamer\.com\.tw|ign\.com|gamespot\.com)/i.test(fullHost)) {
        let gameUrl;
        if (/steampowered\.com|steamcommunity\.com/i.test(fullHost)) {
            const appMatch = targetCleanUrl.match(/\/app\/(\d+)/i);
            gameUrl = appMatch
                ? `https://steamdb.info/app/${appMatch[1]}/`
                : `https://steamdb.info/search/?a=app&q=${encUrl}`;
        } else {
            gameUrl = `https://isthereanydeal.com/search/?q=${encRoot}`;
        }
        return {
            category: 'gaming',
            btnLabel: `🎮 ${t('gameDealBtn')}`,
            btnUrl: gameUrl,
            barIcon: '🎮',
            barText: t('barGaming'),
            barUrl: gameUrl
        };
    }

    if (targetCleanUrl && !/^https:\/\//i.test(targetCleanUrl)) {
        const sslUrl = `https://www.ssllabs.com/ssltest/analyze.html?d=${encHost}`;
        return {
            category: 'security',
            btnLabel: `🔐 ${t('sslAuditBtn')}`,
            btnUrl: sslUrl,
            barIcon: '🔐',
            barText: t('barSecurity'),
            barUrl: sslUrl
        };
    }

    if (/(?:github\.com|gitlab\.com|npmjs\.com|pypi\.org|crates\.io|docker\.com|stackoverflow\.com|vercel\.app|netlify\.app|pages\.dev|workers\.dev|herokuapp\.com|onrender\.com|railway\.app|fly\.dev|supabase\.co)/i.test(fullHost)) {
        const scanUrl = `https://urlscan.io/search/#domain:${encHost}`;
        return {
            category: 'dev',
            btnLabel: `🔎 ${t('urlscanBtn')}`,
            btnUrl: scanUrl,
            barIcon: '🔎',
            barText: t('barSecurity'),
            barUrl: scanUrl
        };
    }

    const icannUrl = `https://lookup.icann.org/en/lookup?name=${encRoot}`;
    return {
        category: 'general',
        btnLabel: `📋 ${t('icannLookupBtn')}`,
        btnUrl: icannUrl,
        barIcon: '🔍',
        barText: t('barAudit'),
        barUrl: icannUrl
    };
}

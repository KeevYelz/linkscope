// LinkScope Core — Pure OSINT URL Builders & Contextual Utility Resolver (Zero Network Code)

import { getRootDomain } from './security.js';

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

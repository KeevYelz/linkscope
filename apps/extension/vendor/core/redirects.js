// LinkScope Core — OAuth/SSO/Share-Safe Redirect Unwrapper & Pure Tracker Sanitizer

export const EXCLUDED_AFFILIATE_SHORTENERS = new Set([
    'amzn.to', 'shp.ee', 's.shopee.tw', 'momo.dm', 'tb.cn', 'u.jd.com'
]);

export const KNOWN_SHORTENERS = new Set([
    'bit.ly', 't.co', 'tinyurl.com', 'is.gd', 't.cn', 'buff.ly', 'ow.ly',
    'rebrand.ly', 'goo.gl', 'cutt.ly', 'shorturl.at', 'rb.gy', 'reurl.cc',
    'pse.is', 'lihi.cc', 'lihi1.com', 'lihi2.com', 'lihi3.com', 'ppt.cc',
    'myppt.cc', 'picsee.io', 'b23.tv', 'dwz.cn', 'url.cn'
]);

// 'si' is intentionally NOT global — scoped strictly to youtube.com / youtu.be
export const TRACKING_PARAMS = [
    'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id',
    'fbclid', 'gclid', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'twclid', 'ttclid',
    'mc_cid', 'mc_eid', '_ga', '_gl', 'igshid', 'spm', 'scm', 'from_source',
    'share_source', 'vd_source', 'vero_id', 'oly_enc_id', 'oly_anon_id', 'rb_clickid'
];

export const TRACKING_PARAM_SET = new Set(TRACKING_PARAMS);

export const AUTH_OR_SHARE_PATH_RE = /(?:^|\/)(?:oauth2?|oidc|authorize|auth|login|log-in|wp-login\.php|logout|log-out|signin|sign-in|signout|sign-out|sso|saml|callback|share|shareArticle|sharer(?:\.php)?|intent\/(?:tweet|post|share)|translate)(?:\/|$|\.)/i;
export const AUTH_OR_SHARE_HOST_RE = /^(?:auth|oauth|oauth2|login|signin|sso|saml|accounts|idp|translate)\./i;
export const REDIRECT_ENDPOINT_PATH_RE = /(?:^|\/)(?:url|redirect|redir|l\.php|linkfilter|redir\.php|go|goto|jump|out|leave|link|sinaurl|ck\/a)(?:\/|$)/i;
export const REDIRECT_ENDPOINT_HOST_RE = /^(?:l|lm|link|links|ref|out|go|goto|jump|click|r|redir|away)\./i;

function decodeBase64Bytes(clean) {
    if (typeof atob === 'function') {
        return atob(clean);
    }
    if (typeof Buffer !== 'undefined') {
        return Buffer.from(clean, 'base64').toString('binary');
    }
    return null;
}

export function tryDecodeBase64Url(str) {
    if (!str || str.length < 12) return null;
    let clean = str.startsWith('a1aHR0c') ? str.slice(2) : str;
    if (!clean.startsWith('aHR0c')) return null;
    try {
        clean = clean.replace(/-/g, '+').replace(/_/g, '/');
        while (clean.length % 4) clean += '=';
        const raw = decodeBase64Bytes(clean);
        if (!raw) return null;
        const dec = decodeURIComponent(Array.prototype.map.call(raw, c =>
            '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
        ).join(''));
        if (/^https?:\/\//i.test(dec)) return dec;
    } catch (e) {}
    return null;
}

export function unwrapSingleStatic(rawUrl, baseHref = 'https://example.com/') {
    if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
    try {
        const u = new URL(rawUrl, baseHref);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return rawUrl;
        const host = u.hostname.toLowerCase();
        const path = u.pathname || '/';

        // Protect OAuth, OIDC, Auth, Login, Logout, SSO, SAML, Callback, Share & Translate URLs
        const hasAuthParam = Array.from(u.searchParams.keys()).some(k => /^(?:client_id|response_type|code_challenge)$/i.test(k));
        if (AUTH_OR_SHARE_PATH_RE.test(path) || AUTH_OR_SHARE_HOST_RE.test(host) || hasAuthParam) {
            return rawUrl;
        }

        // Static resolution of youtu.be -> youtube.com/watch (0 HTTP requests)
        if (host === 'youtu.be' || host === 'www.youtu.be') {
            const ytMatch = path.match(/^\/([A-Za-z0-9_-]{6,20})\/?$/);
            if (ytMatch) {
                const dest = new URL('https://www.youtube.com/watch');
                dest.searchParams.set('v', ytMatch[1]);
                u.searchParams.forEach((val, key) => {
                    if (key !== 'v') dest.searchParams.append(key, val);
                });
                if (u.hash) dest.hash = u.hash;
                return dest.toString();
            }
        }

        // Static resolution of redd.it -> reddit.com/comments (0 HTTP requests)
        if (host === 'redd.it' || host === 'www.redd.it') {
            const rdMatch = path.match(/^\/([A-Za-z0-9]{4,12})\/?$/);
            if (rdMatch) {
                const dest = new URL(`https://www.reddit.com/comments/${rdMatch[1]}`);
                if (u.search) dest.search = u.search;
                if (u.hash) dest.hash = u.hash;
                return dest.toString();
            }
        }

        // Yahoo redirect format (/RU=https%3a%2f%2f...) — strictly scoped to yahoo.com / yahoo.co.jp
        if (/(^|\.)yahoo\.(com|co\.jp)$/i.test(host)) {
            const yahooMatch = rawUrl.match(/\/RU=([^/?#]+)/i);
            if (yahooMatch) {
                try {
                    const target = decodeURIComponent(yahooMatch[1]);
                    if (/^https?:\/\//i.test(target)) return target;
                } catch (e) {}
            }
        }

        // Bing redirect format (/ck/a?!&&p=...&u=a1aHR0c...)
        if (/(^|\.)bing\.com$/i.test(host) && path.startsWith('/ck/a') && u.searchParams.has('u')) {
            const b64 = tryDecodeBase64Url(u.searchParams.get('u'));
            if (b64) return b64;
        }

        const isRedirectEndpoint = REDIRECT_ENDPOINT_PATH_RE.test(path) || REDIRECT_ENDPOINT_HOST_RE.test(host);
        if (!isRedirectEndpoint) return rawUrl;

        const redirectParams = [
            'url', 'q', 'u', 'target', 'dest', 'destination', 'redirect', 'redirect_url',
            'out', 'link', 'to', 'goto', 'jump', 'r', 'pfurl', 'uri', 'sUrl'
        ];
        for (const p of redirectParams) {
            let val = u.searchParams.get(p);
            if (!val) continue;

            const b64 = tryDecodeBase64Url(val);
            if (b64) return b64;

            let depth = 0;
            while (val.includes('%') && depth++ < 3) {
                try {
                    const dec = decodeURIComponent(val);
                    if (dec === val) break;
                    val = dec;
                } catch (e) { break; }
            }
            if (/^https?:\/\//i.test(val)) return val;
            if (/^\/\/[^/\s]+/.test(val) && val.length > 5) return u.protocol + val;
        }
        return rawUrl;
    } catch (e) {
        return rawUrl;
    }
}

export function extractHtmlRedirect(html) {
    if (!html) return null;
    const head = String(html).slice(0, 4096);
    const metaMatch = head.match(/<meta[^>]+http-equiv=['"]?refresh['"]?[^>]+content=['"]?\d+\s*;\s*url=([^'">\s]+)/i) ||
                      head.match(/<meta[^>]+content=['"]?\d+\s*;\s*url=([^'">\s]+)['"]?[^>]+http-equiv=['"]?refresh/i);
    if (metaMatch) {
        const candidate = metaMatch[1].replace(/&amp;/gi, '&');
        if (/^https?:\/\//i.test(candidate)) return candidate;
    }
    const jsMatch = head.match(/(?:window\.|self\.|top\.)?location(?:\.href|\.replace)?\s*(?:=|\()\s*['"](https?:\/\/[^'"]+)['"]/i);
    if (jsMatch && /^https?:\/\//i.test(jsMatch[1])) return jsMatch[1];
    return null;
}

export function stripUrlTrackers(rawUrl, enabled = true) {
    if (!rawUrl || typeof rawUrl !== 'string') return { url: rawUrl, cleanUrl: rawUrl, strippedCount: 0 };
    try {
        const u = new URL(rawUrl);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') {
            return { url: rawUrl, cleanUrl: rawUrl, strippedCount: 0 };
        }
        let strippedCount = 0;
        if (enabled) {
            const isYouTube = /(^|\.)(youtube\.com|youtu\.be)$/i.test(u.hostname);
            // Xray-safe key extraction (avoids Firefox content-script WebIDL Symbol.iterator Xray error on u.searchParams.keys())
            const rawQuery = u.search ? u.search.slice(1) : '';
            if (rawQuery) {
                const seenKeys = new Set();
                for (const pair of rawQuery.split('&')) {
                    if (!pair) continue;
                    const eqIdx = pair.indexOf('=');
                    const rawKey = eqIdx >= 0 ? pair.slice(0, eqIdx) : pair;
                    let key = rawKey;
                    try { key = decodeURIComponent(rawKey.replace(/\+/g, ' ')); } catch (e) {}
                    if (!key || seenKeys.has(key)) continue;
                    seenKeys.add(key);
                    const lowerKey = key.toLowerCase();
                    if (TRACKING_PARAM_SET.has(lowerKey) || (isYouTube && lowerKey === 'si')) {
                        u.searchParams.delete(key);
                        strippedCount++;
                    }
                }
            }
        }
        const cleanDestinationUrl = u.toString();
        return { url: cleanDestinationUrl, cleanUrl: cleanDestinationUrl, strippedCount };
    } catch (e) {
        return { url: rawUrl, cleanUrl: rawUrl, strippedCount: 0 };
    }
}

export function isOpaqueShortenerUrl(rawUrl) {
    try {
        const u = new URL(rawUrl);
        const host = u.hostname.toLowerCase();
        const bare = host.replace(/^www\./, '');
        if (EXCLUDED_AFFILIATE_SHORTENERS.has(host) || EXCLUDED_AFFILIATE_SHORTENERS.has(bare)) {
            return false;
        }
        return KNOWN_SHORTENERS.has(host) ||
            KNOWN_SHORTENERS.has(bare) ||
            (host.includes('baidu.com') && u.pathname === '/link') ||
            (host.includes('zhihu.com') && host.startsWith('link.'));
    } catch (e) {
        return false;
    }
}

/**
 * Resolve a URL statically (multi-hop unwrap + tracker stripping) without network requests.
 */
export function resolveUrlStatic(rawUrl, opts = {}) {
    const {
        baseHref = 'https://example.com/',
        unwrapRedirects = true,
        stripTrackers = true,
        expandedUrl = '',
        pingAttr = '',
        pageHost = ''
    } = opts;

    if (typeof rawUrl !== 'string' || !rawUrl || rawUrl.startsWith('javascript:') || rawUrl.startsWith('#') || rawUrl.startsWith('mailto:') || rawUrl.startsWith('tel:')) {
        return null;
    }

    let absUrl = rawUrl;
    try {
        const u = new URL(rawUrl, baseHref);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
        absUrl = u.toString();
    } catch (e) {
        return null;
    }

    if (!unwrapRedirects) {
        const host = new URL(absUrl).hostname.toLowerCase();
        const { url: cleaned, cleanUrl: cleanDest, strippedCount } = stripUrlTrackers(absUrl, stripTrackers);
        return {
            finalUrl: cleaned,
            cleanUrl: cleanDest || cleaned,
            isRedirect: false,
            hops: [host],
            originalDomain: host,
            finalDomain: host,
            strippedCount,
            unprobedShortener: false
        };
    }

    const hops = [];
    let current = absUrl;
    let origHost = '';
    try {
        origHost = new URL(current).hostname.toLowerCase();
        hops.push(origHost);
    } catch (e) {}

    if (expandedUrl && /^https?:\/\//i.test(expandedUrl)) {
        current = expandedUrl;
    } else if (pingAttr && typeof pingAttr === 'string' && pingAttr.includes('/url?') && pageHost) {
        const cleanPageHost = String(pageHost).toLowerCase();
        if (cleanPageHost && hops[0] !== cleanPageHost) {
            hops.unshift(cleanPageHost);
        }
    }

    for (let i = 0; i < 4; i++) {
        const next = unwrapSingleStatic(current, baseHref);
        if (next && next !== current) {
            try {
                const h = new URL(next).hostname.toLowerCase();
                if (hops[hops.length - 1] !== h) hops.push(h);
            } catch (e) {}
            current = next;
        } else {
            break;
        }
    }

    let finalHost = origHost;
    try {
        finalHost = new URL(current).hostname.toLowerCase();
        if (hops[hops.length - 1] !== finalHost && finalHost) hops.push(finalHost);
    } catch (e) {}

    const unprobedShortener = isOpaqueShortenerUrl(current);
    const { url: cleaned, cleanUrl: cleanDest, strippedCount } = stripUrlTrackers(current, stripTrackers);
    return {
        finalUrl: cleaned,
        cleanUrl: cleanDest || cleaned,
        isRedirect: current !== absUrl || hops.length > 1,
        hops,
        originalDomain: hops[0] || origHost,
        finalDomain: finalHost,
        strippedCount,
        unprobedShortener
    };
}

/**
 * Full async redirect resolution with pluggable anonymous HTTP probe (for MV3 Service Worker or GM_xhr).
 */
export async function resolveFinalUrl(rawUrl, opts = {}) {
    const staticRes = resolveUrlStatic(rawUrl, opts);
    if (!staticRes) return null;
    const { allowNetworkProbe = false, probeUrl = null, stripTrackers = true, baseHref = 'https://example.com/' } = opts;
    if (!staticRes.unprobedShortener || !allowNetworkProbe || typeof probeUrl !== 'function') {
        return staticRes;
    }

    try {
        const probed = await probeUrl(staticRes.finalUrl);
        if (!probed) return staticRes;
        let unwrapped = probed.finalUrl || staticRes.finalUrl;
        if (unwrapped === staticRes.finalUrl && probed.html) {
            const htmlTarget = extractHtmlRedirect(probed.html);
            if (htmlTarget) unwrapped = htmlTarget;
        }

        const hops = [...staticRes.hops];
        for (let i = 0; i < 4; i++) {
            const next = unwrapSingleStatic(unwrapped, baseHref);
            if (next && next !== unwrapped) {
                try {
                    const nh = new URL(next).hostname.toLowerCase();
                    if (hops[hops.length - 1] !== nh) hops.push(nh);
                } catch (e) {}
                unwrapped = next;
            } else {
                break;
            }
        }

        let fHost = staticRes.finalDomain;
        try {
            fHost = new URL(unwrapped).hostname.toLowerCase();
            if (hops[hops.length - 1] !== fHost) hops.push(fHost);
        } catch (e) {}

        const { url: cleaned, cleanUrl: cleanDest, strippedCount } = stripUrlTrackers(unwrapped, stripTrackers);
        return {
            finalUrl: cleaned,
            cleanUrl: cleanDest || cleaned,
            isRedirect: unwrapped !== rawUrl || hops.length > 1,
            hops,
            originalDomain: hops[0] || staticRes.originalDomain,
            finalDomain: fHost,
            strippedCount,
            unprobedShortener: false
        };
    } catch (e) {
        return staticRes;
    }
}

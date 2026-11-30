// LinkScope MV3 Content Script Source (Bundled into apps/extension/src/content.bundle.js)
// - Cross-World Auto-Yield Sentinel (cleanly coordinates with UserScript if both are installed)
// - True Shadow DOM Inline Badges (100% immune to host-page CSS via shared adoptedStyleSheets)
// - Zero-Reflow Detached Overlay Kinetic Morphing Badge (0px layout shift, 0Hz oscillation)
// - Smart Hybrid Online City Enrichment with domain-wide badge broadcast
// - Shadow DOM Hover Intelligence Card (5 themes, 216+ offline SVG flags, Shodan ports/CVEs, RDAP, Risk Score, Markdown Card)
// - Zero direct network calls from content script — 100% routed through MV3 Service Worker (zero webpage CSP issues!)

import {
    escHtml,
    safeHref,
    isSameSiteDomain,
    isBlacklistedDomain,
    isPrivateOrLocalIp,
    checkPhishing,
    computeLinkRisk,
    RISKY_SHODAN_PORTS,
    renderCountryFlagSvg,
    CLOUD_PROVIDER_LINKS,
    resolveUrlStatic,
    getDomainWhoisUrl,
    getIpWhoisUrl,
    getShodanHostUrl,
    getVirusTotalDomainUrl,
    getWaybackUrl,
    resolveContextualUtility,
    buildMarkdownSecurityCard,
    computeBadgeMorphPlan,
    renderMorphBadgeHtml,
    hasBadgeMorphDelta,
    buildMorphBadgeCss,
    DEFAULT_EXTENSION_CONFIG,
    normalizeExtensionConfig,
    getResolvedThemePalette,
    formatCountryName
} from '../../../packages/core/src/index.js';
import { createTranslator } from './i18n.js';

(function initLinkScopeExtensionContent() {
    'use strict';
    if (window.top !== window.self) return;
    if (!document.body) return;
    if (document.contentType && /^(?:image\/svg\+xml|(?:application|text)\/(?:(?:rss|atom)\+)?xml|(?:application|text)\/(?:[a-z0-9.+-]+\+)?json)$/i.test(document.contentType)) return;
    if (window.__LINKSCOPE_EXT_MOUNTED__) return;
    window.__LINKSCOPE_EXT_MOUNTED__ = true;

    // Cross-World Auto-Yield Sentinel — set SYNCHRONOUSLY before any await so UserScript yields cleanly
    try {
        if (document.documentElement) {
            document.documentElement.dataset.linkscopeExt = 'active';
            document.documentElement.dataset.linkscopeExtVersion = '2.2.1';
        }
        window.dispatchEvent(new CustomEvent('linkscope:ext-ready', { detail: { version: '2.2.1' } }));
    } catch (e) {}

    let config = { ...DEFAULT_EXTENSION_CONFIG };
    let i18n = createTranslator('auto');
    const t = (k) => i18n.t(k);

    const domainCache = new Map();
    const cityEnrichInflight = new Set();
    const badgeHosts = new Set(); // tracks mounted Shadow DOM resting badge hosts
    const reportedQueue = [];
    let reportTimer = null;

    function sendBg(msg) {
        return new Promise((resolve) => {
            try {
                chrome.runtime.sendMessage(msg, (res) => {
                    if (chrome.runtime.lastError) return resolve({ ok: false });
                    resolve(res || { ok: false });
                });
            } catch (e) {
                resolve({ ok: false });
            }
        });
    }

    function isHostPageDark() {
        try {
            let el = document.body;
            while (el && el !== document.documentElement) {
                const bg = window.getComputedStyle(el).backgroundColor;
                const m = bg && bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
                if (m && (m[4] === undefined || parseFloat(m[4]) > 0.1)) {
                    const lum = (0.299 * parseInt(m[1], 10) + 0.587 * parseInt(m[2], 10) + 0.114 * parseInt(m[3], 10)) / 255;
                    return lum < 0.45;
                }
                el = el.parentElement;
            }
            const rootBg = window.getComputedStyle(document.documentElement).backgroundColor;
            const rm = rootBg && rootBg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
            if (rm) {
                const lum = (0.299 * parseInt(rm[1], 10) + 0.587 * parseInt(rm[2], 10) + 0.114 * parseInt(rm[3], 10)) / 255;
                return lum < 0.45;
            }
        } catch (e) {}
        return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    }

    function getLinkHref(el) {
        if (!el) return '';
        const h = el.href;
        const currentHref = typeof h === 'string' ? h : (h && typeof h.baseVal === 'string' ? h.baseVal : '');
        if (el.dataset && typeof el.dataset.lsExtOrigHref === 'string' && el.dataset.lsExtOrigHref) {
            const origHref = el.dataset.lsExtOrigHref;
            const cleanHref = el.dataset.lsExtCleanHref || '';
            if (currentHref && currentHref !== origHref && currentHref !== cleanHref) {
                delete el.dataset.lsExtOrigHref;
                delete el.dataset.lsExtCleanHref;
                return currentHref;
            }
            return origHref;
        }
        return currentHref;
    }

    function shouldProcessTarget(finalDomain) {
        if (!finalDomain) return false;
        if (isBlacklistedDomain(window.location.hostname, config.blacklist)) return false;
        if (config.externalOnly && isSameSiteDomain(finalDomain, window.location.hostname)) return false;
        if (isBlacklistedDomain(finalDomain, config.blacklist)) return false;
        return true;
    }

    function copyText(text) {
        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                navigator.clipboard.writeText(text);
                return;
            }
        } catch (e) {}
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
        } catch (e) {}
    }

    function formatBadgeCountry(code, raw) {
        return formatCountryName(code, raw, { lang: i18n.locale, nameFormat: config.nameFormat, unknownLabel: t('unknown') });
    }

    function needsRestingCity(cfg = config) {
        return Boolean(cfg.badgeCity || (cfg.badgeMorphTrigger === 'always_expanded' && cfg.badgeExpandCity));
    }

    function needsAnyCity(cfg = config) {
        return Boolean(cfg.badgeCity || cfg.badgeExpandCity);
    }

    // ---------------------------------------------------------------------------
    // Shared Constructable CSSStyleSheet for ALL Shadow DOM Inline Badges (O(1) Memory)
    // ---------------------------------------------------------------------------
    let sharedBadgeSheet = null;
    try {
        sharedBadgeSheet = new CSSStyleSheet();
    } catch (e) {
        sharedBadgeSheet = null;
    }
    let lastBadgeCssText = '';

    // ---------------------------------------------------------------------------
    // Shadow DOM Overlay Host for Detached Morph Pill, Hover Intelligence Card & Toast
    // Mounted on document.documentElement so body transform/filter/contain never shifts fixed coords
    // ---------------------------------------------------------------------------
    const overlayHost = document.createElement('div');
    overlayHost.id = 'linkscope-ext-overlay';
    overlayHost.style.cssText = 'position:fixed; top:0; left:0; width:0; height:0; z-index:2147483647; pointer-events:none;';
    (document.documentElement || document.body).appendChild(overlayHost);

    const overlayShadow = overlayHost.attachShadow({ mode: 'open' });
    const overlayStyle = document.createElement('style');
    const morphOverlayStyle = document.createElement('style');
    overlayShadow.appendChild(overlayStyle);
    overlayShadow.appendChild(morphOverlayStyle);

    const uiWrap = document.createElement('div');
    uiWrap.id = 'ls-ext-wrap';
    overlayShadow.appendChild(uiWrap);

    const toastEl = document.createElement('div');
    toastEl.id = 'ls-toast';
    uiWrap.appendChild(toastEl);

    // Detached Floating Morph Overlay Pill (zero reflow, 0px resting box shift, 0Hz oscillation)
    const morphOverlayPill = document.createElement('span');
    morphOverlayPill.id = 'ls-morph-overlay-pill';
    morphOverlayPill.className = 'ls-badge ls-morph-overlay-pill ls-morph-overlay-hidden';
    morphOverlayPill.style.setProperty('display', 'none', 'important');
    uiWrap.appendChild(morphOverlayPill);

    const card = document.createElement('div');
    card.id = 'ls-card';
    uiWrap.appendChild(card);

    function syncBadgeStyles() {
        const darkPage = isHostPageDark();
        const css = buildMorphBadgeCss(config, { darkPage, shadowScoped: true });
        lastBadgeCssText = css;
        if (sharedBadgeSheet && typeof sharedBadgeSheet.replaceSync === 'function') {
            sharedBadgeSheet.replaceSync(css);
        } else {
            for (const host of badgeHosts) {
                if (host._lsFallbackStyle) host._lsFallbackStyle.textContent = css;
            }
        }
        morphOverlayStyle.textContent = buildMorphBadgeCss(config, { darkPage, shadowScoped: false });
    }

    let toastTimer = null;
    function showToast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2500);
    }

    function syncOverlayStyles() {
        const p = getResolvedThemePalette(config, isHostPageDark());
        const cardWidths = { compact: '310px', standard: '360px', wide: '410px' };
        const cardW = cardWidths[config.cardDensity] || '360px';
        const isCompact = config.cardDensity === 'compact';
        const isWide = config.cardDensity === 'wide';
        const isLight = p.scheme === 'light';
        const riskyColor = isLight ? '#b45309' : '#fbbf24';
        const riskyBorder = isLight ? '#d97706' : '#f59e0b';
        const cveDangerBg = isLight ? 'rgba(239, 68, 68, 0.10)' : 'rgba(239, 68, 68, 0.20)';
        const cveDangerFg = isLight ? '#b91c1c' : '#fca5a5';
        const cveSafeBg = isLight ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.16)';
        const cveSafeFg = isLight ? '#047857' : '#34d399';

        overlayStyle.textContent = `
            * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif; }
            #ls-ext-wrap { color-scheme: ${p.scheme}; }
            @keyframes lsCardIn {
                from { opacity: 0; transform: translateY(4px) scale(0.985); }
                to { opacity: 1; transform: translateY(0) scale(1); }
            }
            #ls-card .ls-flag-svg {
                display: inline-block; width: 22px; height: 15px; min-width: 22px; min-height: 15px;
                border-radius: 2.5px; overflow: hidden; flex: 0 0 auto;
                box-shadow: 0 0 0 0.5px rgba(128,128,128,0.32), 0 2px 5px rgba(0,0,0,0.22);
            }
            #ls-card {
                pointer-events: auto; position: fixed; z-index: 2147483646;
                background: ${p.bg}; backdrop-filter: blur(16px); color: ${p.fg};
                border: 1px solid ${p.border}; border-radius: 14px; box-shadow: ${p.cardShadow};
                font-size: 12px; font-variant-numeric: tabular-nums;
                padding: 14px 16px; width: ${cardW}; max-width: calc(100vw - 24px);
                display: none; line-height: 1.5;
            }
            #ls-card.ls-card-enter { animation: lsCardIn 120ms cubic-bezier(0.16, 1, 0.3, 1); }
            #ls-card.ls-pinned { border-color: ${p.accent} !important; box-shadow: 0 0 0 2px ${p.accent}55, ${p.cardShadow} !important; }
            .ls-icon-btn {
                display: inline-flex; align-items: center; justify-content: center;
                width: 22px; height: 22px; border-radius: 6px; cursor: pointer;
                transition: background 0.14s ease, opacity 0.14s ease; user-select: none;
            }
            .ls-icon-btn:hover { background: ${p.bgSub}; opacity: 1 !important; }
            .ls-hop-chain {
                background: ${p.bgSub}; border: 1px solid ${p.border}; border-left: 3px solid ${p.accent};
                border-radius: 8px; padding: 6px 10px; margin-bottom: 8px; font-size: 11px;
                display: flex; flex-wrap: wrap; align-items: center; gap: 5px; word-break: break-all;
            }
            .ls-shodan-box {
                background: ${p.bgSub}; border: 1px solid ${p.border}; border-radius: 8px;
                padding: 7px 10px; margin: 6px 0 9px; font-size: 11px;
                display: flex; flex-wrap: wrap; align-items: center; gap: 5px;
            }
            .ls-port-pill {
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10.5px;
                padding: 1.5px 6px; border-radius: 5px; background: ${p.bgInput};
                border: 1px solid ${p.border}; color: ${p.fg};
            }
            .ls-port-risky { border-color: ${riskyBorder}; color: ${riskyColor}; font-weight: 700; }
            .ls-cve-badge {
                display: inline-flex; align-items: center; gap: 3px; padding: 1.5px 7px;
                border-radius: 5px; font-size: 10.5px; font-weight: 700; text-decoration: none;
            }
            .ls-cve-danger { background: ${cveDangerBg}; border: 1px solid #ef4444; color: ${cveDangerFg}; }
            .ls-cve-safe { background: ${cveSafeBg}; border: 1px solid rgba(16, 185, 129, 0.45); color: ${cveSafeFg}; }
            .ls-risk-chip {
                display: inline-flex; align-items: center; gap: 3px; padding: 1px 6px;
                border-radius: 99px; font-size: 10px; font-weight: 700;
            }
            .ls-offline-pill {
                display: inline-flex; align-items: center; gap: 3px; padding: 1px 6px;
                border-radius: 99px; font-size: 10px; font-weight: 600;
                background: rgba(16, 185, 129, 0.14); color: ${cveSafeFg}; border: 1px solid rgba(16, 185, 129, 0.3);
            }
            .ls-btn {
                background: ${p.bgSub}; border: 1px solid ${p.border}; color: ${p.fg};
                text-decoration: none; padding: ${isCompact ? '5px 5px' : '5.5px 7px'};
                border-radius: 6px; font-size: ${isCompact ? '10.5px' : '11px'}; font-weight: 500;
                cursor: pointer; transition: filter 0.14s ease, border-color 0.14s ease;
                display: inline-flex; align-items: center; justify-content: center; gap: 4px;
                min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
            }
            .ls-btn:hover { border-color: ${p.accent}; filter: brightness(1.08); }
            .ls-btn-primary { background: ${p.accent}; border-color: ${p.accent}; color: #ffffff !important; }
            .ls-btn-direct { background: #059669; border-color: #10b981; color: #ffffff !important; font-weight: 600; }
            .ls-actions-primary { display: grid; grid-template-columns: 1.15fr 0.9fr 1.1fr; gap: 5px; margin-top: 6px; }
            .ls-actions-osint { display: grid; grid-template-columns: ${isWide ? 'repeat(4, minmax(0, 1fr))' : 'repeat(2, minmax(0, 1fr))'}; gap: 5px; margin-top: 5px; }
            .ls-domain-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 3px; font-size: 11.5px; }
            .ls-domain-left { min-width: 0; word-break: break-word; }
            .ls-ssl-pill { white-space: nowrap; flex-shrink: 0; font-size: 10.5px; font-weight: 600; }
            #ls-toast {
                pointer-events: none; position: fixed; bottom: 24px; right: 24px; z-index: 2147483647;
                background: ${p.bg}; color: ${p.fg}; border: 1px solid ${p.accent};
                padding: 8px 14px; border-radius: 8px; font-size: 12px; font-weight: 500;
                box-shadow: 0 8px 24px rgba(0,0,0,0.35); opacity: 0; transform: translateY(8px);
                transition: opacity 0.2s ease, transform 0.2s ease;
            }
            #ls-toast.show { opacity: 1; transform: translateY(0); }
        `;
    }

    // ---------------------------------------------------------------------------
    // Link Sanitization & Reporting to Background Service Worker War-Room
    // ---------------------------------------------------------------------------
    function sanitizeLinkElement(linkEl, resolved) {
        if (!linkEl) return;
        if (!linkEl.dataset) linkEl.dataset = {};
        const orig = getLinkHref(linkEl);
        if (!linkEl.dataset.lsExtOrigHref && orig) linkEl.dataset.lsExtOrigHref = orig;

        const shouldRewrite = Boolean(config.rewriteLinks && resolved && ((config.unwrapRedirects && resolved.isRedirect) || resolved.strippedCount > 0));
        if (shouldRewrite && resolved.finalUrl && /^https?:\/\//i.test(resolved.finalUrl) && typeof linkEl.href === 'string') {
            linkEl.dataset.lsExtCleanHref = resolved.finalUrl;
            linkEl.href = resolved.finalUrl;
        } else if (linkEl.dataset.lsExtOrigHref && linkEl.dataset.lsExtCleanHref && typeof linkEl.href === 'string' && linkEl.href === linkEl.dataset.lsExtCleanHref) {
            linkEl.href = linkEl.dataset.lsExtOrigHref;
            delete linkEl.dataset.lsExtCleanHref;
        }
        if (config.rewriteLinks && resolved) {
            if (linkEl.hasAttribute('ping')) linkEl.removeAttribute('ping');
            if (linkEl.hasAttribute('data-jsarwt')) linkEl.removeAttribute('data-jsarwt');
        }
    }

    function queueIntelReport(resolved, info) {
        if (!resolved || !info) return;
        const cleanUrl = resolved.cleanUrl || resolved.finalUrl;
        const country = formatBadgeCountry(info.code, info.rawCountry);
        reportedQueue.push({
            rawUrl: resolved.rawUrl || cleanUrl,
            finalUrl: resolved.finalUrl,
            cleanUrl,
            finalDom: resolved.finalDomain,
            rootDom: info.rootDomain,
            ip: info.ip || '',
            code: (info.code || '').toUpperCase(),
            country,
            city: info.city || '-',
            isp: info.isp || '-',
            ping: info.ping,
            offlineGeoMs: info.offlineGeoMs,
            provider: info.provider ? info.provider.name : '',
            providerIcon: info.provider ? info.provider.icon : '',
            ports: info.shodan?.ports || [],
            vulns: info.shodan?.vulns || [],
            isHttps: /^https:\/\//i.test(cleanUrl),
            isPhish: Boolean(info.isPhish),
            isRedirect: Boolean(resolved.isRedirect),
            hops: resolved.hops || [resolved.finalDomain],
            strippedCount: resolved.strippedCount || 0,
            geoSource: info.geoSource || ''
        });
        clearTimeout(reportTimer);
        reportTimer = setTimeout(() => {
            if (!reportedQueue.length) return;
            const batch = reportedQueue.splice(0, reportedQueue.length);
            sendBg({
                type: 'LS_REPORT_LINK_INTEL',
                pageUrl: window.location.href,
                pageHost: window.location.hostname,
                rows: batch
            });
        }, 160);
    }

    // ---------------------------------------------------------------------------
    // Smart Hybrid City Enrichment & Domain-Wide Badge Broadcast
    // ---------------------------------------------------------------------------
    const CITY_RETRY_COOLDOWN_MS = 5 * 60 * 1000;

    function mergeDomainCacheEntry(domain, incoming) {
        if (!domain || !incoming || !incoming.ip) return incoming;
        const cleanDom = String(domain).trim().toLowerCase();
        const prev = domainCache.get(cleanDom);
        const merged = { ...incoming };
        if (prev) {
            if ((!merged.city || merged.city === '-') && prev.city && prev.city !== '-') {
                merged.city = prev.city;
                if (prev.geoSource && prev.geoSource.includes('+city')) merged.geoSource = prev.geoSource;
            }
            if (!merged.rawCountry && prev.rawCountry) merged.rawCountry = prev.rawCountry;
            if (!merged.shodan && prev.shodan) merged.shodan = prev.shodan;
            if (!merged.cityAttemptedAt && prev.cityAttemptedAt) merged.cityAttemptedAt = prev.cityAttemptedAt;
        }
        merged.isPhish = checkPhishing(cleanDom, config.detectPhishing !== false);
        domainCache.set(cleanDom, merged);
        return merged;
    }

    function applyEnrichedDomainInfo(domain, info) {
        if (!domain || !info || !info.ip) return;
        const cleanDom = String(domain).trim().toLowerCase();
        const merged = mergeDomainCacheEntry(cleanDom, info);
        for (const host of badgeHosts) {
            if (!host.isConnected) { badgeHosts.delete(host); continue; }
            if (host._lsDomain === cleanDom) {
                updateShadowBadgeHost(host, merged);
                if (activeMorphHost === host && morphOverlayPill.style.display !== 'none') {
                    refreshActiveMorphOverlayContent(host, merged);
                }
            }
        }
    }

    async function requestCityEnrichment(domain) {
        if (config.enrichCityOnline === false) return null;
        const cleanDom = String(domain || '').trim().toLowerCase();
        if (!cleanDom) return null;
        const cached = domainCache.get(cleanDom);
        if (cached && cached.city && cached.city !== '-') return cached;
        if (cached && cached.ip && isPrivateOrLocalIp(cached.ip)) return cached;
        if (cached && cached.cityAttemptedAt && (Date.now() - cached.cityAttemptedAt < CITY_RETRY_COOLDOWN_MS)) return cached;
        if (cityEnrichInflight.has(cleanDom)) return null;

        cityEnrichInflight.add(cleanDom);
        try {
            const bgRes = await sendBg({ type: 'LS_RESOLVE_DOMAIN', domain: cleanDom, enrichCity: true });
            const info = bgRes?.ok ? bgRes.info : null;
            if (info && info.ip && info.code) {
                applyEnrichedDomainInfo(cleanDom, info);
                return domainCache.get(cleanDom) || info;
            }
        } finally {
            cityEnrichInflight.delete(cleanDom);
        }
        return null;
    }

    // ---------------------------------------------------------------------------
    // Zero-Reflow Detached Floating Morph Overlay Controller
    // ---------------------------------------------------------------------------
    let activeMorphHost = null;
    let morphPinnedClick = false;
    let morphCollapseTimer = null;
    let morphRafId = null;
    let morphClampTimer = null;
    let lastHoveredBadgeOrLinkHost = null;
    let isMouseOverMorphOverlay = false;

    function isMorphOverlayVisible() {
        return !morphOverlayPill.classList.contains('ls-morph-overlay-hidden') && morphOverlayPill.style.display !== 'none';
    }

    function getOverlayViewportOffset() {
        if (typeof overlayHost.getBoundingClientRect !== 'function') return { dx: 0, dy: 0 };
        const hr = overlayHost.getBoundingClientRect();
        return { dx: hr.left || 0, dy: hr.top || 0 };
    }

    function syncMorphOverlayPosition(fromScroll = false) {
        if (!activeMorphHost || !activeMorphHost.isConnected || !isMorphOverlayVisible()) {
            closeMorphOverlay(true);
            return;
        }
        const anchorEl = activeMorphHost._lsBadgeEl;
        if (!anchorEl) return;
        const rect = anchorEl.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) {
            closeMorphOverlay(true);
            return;
        }
        if (fromScroll && (rect.bottom < -10 || rect.top > window.innerHeight + 10)) {
            closeMorphOverlay(true);
            return;
        }
        morphOverlayPill.style.minWidth = `${Math.ceil(rect.width)}px`;
        morphOverlayPill.style.minHeight = `${Math.ceil(rect.height)}px`;

        const pillW = Math.max(rect.width, morphOverlayPill.getBoundingClientRect().width || rect.width);
        const pad = 8;
        let left = rect.left;
        if (left + pillW + pad > window.innerWidth) {
            left = Math.max(pad, window.innerWidth - pillW - pad);
        }
        const top = Math.max(4, Math.min(Math.max(4, window.innerHeight - rect.height - 4), rect.top));
        const { dx, dy } = getOverlayViewportOffset();
        morphOverlayPill.style.left = `${Math.round(left - dx)}px`;
        morphOverlayPill.style.top = `${Math.round(top - dy)}px`;
    }

    // Re-clamp right edge smoothly throughout CSS Grid transition (glide 260ms / cinematic 380ms)
    if (typeof ResizeObserver === 'function') {
        try {
            const morphResizeObs = new ResizeObserver(() => {
                if (activeMorphHost && isMorphOverlayVisible()) syncMorphOverlayPosition(false);
            });
            morphResizeObs.observe(morphOverlayPill);
        } catch (e) {}
    }
    morphOverlayPill.addEventListener('transitionend', () => {
        if (activeMorphHost && isMorphOverlayVisible()) syncMorphOverlayPosition(false);
    });

    function refreshActiveMorphOverlayContent(host, info) {
        if (!host || !info || !info.code) return;
        const html = renderMorphBadgeHtml(info, config, {
            renderState: 'dual',
            isHttp: Boolean(host._lsIsHttp),
            isOfflineZeroMs: info.geoSource && info.geoSource.startsWith('offline'),
            encryptTip: t('encryptTip'),
            formatCountry: formatBadgeCountry
        });
        morphOverlayPill.innerHTML = html;
        syncMorphOverlayPosition();
    }

    function openMorphOverlay(host, { pinnedClick = false } = {}) {
        if (!host || !host.isConnected || !host._lsBadgeEl) return;
        const info = domainCache.get(host._lsDomain);
        if (!info || !info.ip || !info.code) return;

        const plan = computeBadgeMorphPlan(config);
        const pendingCityDelta = Boolean(plan.canMorph && config.badgeExpandCity && config.enrichCityOnline !== false && (!info.city || info.city === '-'));
        const hasDelta = hasBadgeMorphDelta(info, config, { formatCountry: formatBadgeCountry });
        if (!plan.canMorph || (!hasDelta && !pendingCityDelta)) return;

        clearTimeout(morphCollapseTimer);
        clearTimeout(morphClampTimer);
        if (morphRafId) { cancelAnimationFrame(morphRafId); morphRafId = null; }

        // Smart Hybrid City Enrichment on morph/hover
        if (needsAnyCity(config) && (!info.city || info.city === '-')) {
            requestCityEnrichment(host._lsDomain);
        }

        const alreadySame = activeMorphHost === host && morphOverlayPill.style.display !== 'none';
        activeMorphHost = host;
        morphPinnedClick = pinnedClick || (alreadySame && morphPinnedClick);

        if (alreadySame) {
            morphOverlayPill.classList.add('ls-morphed');
            syncMorphOverlayPosition();
            return;
        }

        const anchorRect = host._lsBadgeEl.getBoundingClientRect();
        if (anchorRect.width === 0 || anchorRect.height === 0) return;

        morphOverlayPill.className = 'ls-badge ls-morph-overlay-pill';
        if (host._lsIsRedirect) morphOverlayPill.classList.add('ls-redirected');
        if (info.isPhish) morphOverlayPill.classList.add('ls-phishing');
        morphOverlayPill.dataset.morphTrigger = plan.trigger;
        morphOverlayPill.dataset.morphStyle = plan.style;
        morphOverlayPill.dataset.geoSource = info.geoSource || '';
        morphOverlayPill.dataset.lsDomain = host._lsDomain || '';

        morphOverlayPill.innerHTML = renderMorphBadgeHtml(info, config, {
            renderState: 'dual',
            isHttp: Boolean(host._lsIsHttp),
            isOfflineZeroMs: info.geoSource && info.geoSource.startsWith('offline'),
            encryptTip: t('encryptTip'),
            formatCountry: formatBadgeCountry
        });

        const { dx, dy } = getOverlayViewportOffset();
        morphOverlayPill.style.minWidth = `${Math.ceil(anchorRect.width)}px`;
        morphOverlayPill.style.minHeight = `${Math.ceil(anchorRect.height)}px`;
        morphOverlayPill.style.left = `${Math.round(anchorRect.left - dx)}px`;
        morphOverlayPill.style.top = `${Math.round(anchorRect.top - dy)}px`;
        morphOverlayPill.classList.remove('ls-morph-overlay-hidden');
        morphOverlayPill.style.setProperty('display', 'inline-flex', 'important');

        if (plan.anim === 'instant') {
            morphOverlayPill.classList.add('ls-morphed');
            syncMorphOverlayPosition();
        } else {
            // Force synchronous layout flush of initial 0fr state so CSS Grid transition animates smoothly without rAF throttling
            void morphOverlayPill.offsetWidth;
            morphOverlayPill.classList.add('ls-morphed');
            syncMorphOverlayPosition();
            // Re-clamp right edge as transition settles (ResizeObserver + transitionend also track continuously)
            morphClampTimer = setTimeout(syncMorphOverlayPosition, 220);
        }
    }

    function closeMorphOverlay(immediate = false) {
        clearTimeout(morphCollapseTimer);
        clearTimeout(morphClampTimer);
        if (morphRafId) { cancelAnimationFrame(morphRafId); morphRafId = null; }
        morphPinnedClick = false;
        isMouseOverMorphOverlay = false;
        if (!activeMorphHost && !isMorphOverlayVisible()) return;
        const closingHost = activeMorphHost;
        activeMorphHost = null;
        if (closingHost) closingHost._lsClickExpanded = false;
        morphOverlayPill.classList.remove('ls-morphed');
        if (immediate || config.badgeMorphAnim === 'instant') {
            morphOverlayPill.classList.add('ls-morph-overlay-hidden');
            morphOverlayPill.style.setProperty('display', 'none', 'important');
        } else {
            morphCollapseTimer = setTimeout(() => {
                if (!activeMorphHost) {
                    morphOverlayPill.classList.add('ls-morph-overlay-hidden');
                    morphOverlayPill.style.setProperty('display', 'none', 'important');
                }
            }, 120);
        }
    }

    function scheduleMorphOverlayCollapse(host) {
        if (morphPinnedClick) return;
        clearTimeout(morphCollapseTimer);
        morphCollapseTimer = setTimeout(() => {
            if (isMouseOverMorphOverlay || morphPinnedClick) return;
            if (!host || activeMorphHost === host) {
                closeMorphOverlay(false);
            }
        }, 140);
    }

    morphOverlayPill.addEventListener('mouseenter', (e) => {
        isMouseOverMorphOverlay = true;
        clearTimeout(morphCollapseTimer);
        const link = activeMorphHost?._lsLink;
        if (link && currentActiveLink === link && card.style.display === 'block') {
            isTransitLocked = false;
            clearTimeout(cardHideTimer);
            clearTimeout(transitTimer);
            return;
        }
        if (link && config.hoverMode !== 'disabled' && !(config.hoverMode === 'alt_only' && !e.altKey)) {
            if (!isCardPinned && !isMouseOverCard && !isTransitLocked) {
                const cx = e.clientX, cy = e.clientY;
                clearTimeout(cardHideTimer);
                clearTimeout(cardShowTimer);
                cardShowTimer = setTimeout(() => showHoverCard(cx, cy, link, false), config.hoverDelay ?? 160);
            }
        }
    });

    morphOverlayPill.addEventListener('mouseleave', (e) => {
        isMouseOverMorphOverlay = false;
        const host = activeMorphHost;
        const link = host?._lsLink;
        const rel = e.relatedTarget;
        const movingIntoOwnZone = Boolean(
            rel && (
                (host && (rel === host || host.contains(rel))) ||
                (link && config.badgeMorphTrigger === 'hover_link' && (rel === link || link.contains(rel)))
            )
        );
        if (!movingIntoOwnZone && !morphPinnedClick) {
            scheduleMorphOverlayCollapse(host);
        }
        // Keep Hover Card corridor intact when moving from morph pill into Hover Card or link
        if (!isCardPinned) {
            const movingToCard = Boolean(rel && (rel === card || card.contains(rel) || rel === overlayHost));
            const movingToLinkOrHost = Boolean(rel && ((link && link.contains(rel)) || (host && host.contains(rel))));
            if (!movingToCard && !movingToLinkOrHost) {
                clearTimeout(cardShowTimer);
                if (card.style.display === 'block') {
                    isTransitLocked = true;
                    clearTimeout(transitTimer);
                    transitTimer = setTimeout(() => { isTransitLocked = false; }, 420);
                    cardHideTimer = setTimeout(() => {
                        if (!isMouseOverCard && !isCardPinned && !isMouseOverMorphOverlay) hideHoverCard();
                    }, 380);
                } else {
                    hoverRequestSeq++;
                }
            }
        }
    });

    morphOverlayPill.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const host = activeMorphHost;
        const link = host?._lsLink;
        if (!link) return;
        if (config.badgeMorphTrigger === 'click_toggle') {
            if (e.shiftKey || e.detail >= 2) {
                showHoverCard(e.clientX, e.clientY, link, true);
            } else {
                closeMorphOverlay(false);
            }
        } else {
            showHoverCard(e.clientX, e.clientY, link, true);
        }
    });

    window.addEventListener('scroll', () => {
        if (activeMorphHost && isMorphOverlayVisible()) syncMorphOverlayPosition(true);
    }, { capture: true, passive: true });
    window.addEventListener('resize', () => {
        if (activeMorphHost && isMorphOverlayVisible()) syncMorphOverlayPosition(false);
    }, { passive: true });
    // Dismiss click-pinned detached morph overlay when clicking outside its pill / resting badge
    document.addEventListener('click', (e) => {
        if (!morphPinnedClick || !activeMorphHost || !isMorphOverlayVisible()) return;
        const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
        if (path.includes(morphOverlayPill) || path.includes(activeMorphHost) || path.includes(card)) return;
        closeMorphOverlay(false);
    }, true);

    // ---------------------------------------------------------------------------
    // Visual Purity Guard & Shadow DOM Resting Inline Badge Engine
    // ---------------------------------------------------------------------------
    function isImpureVisualLink(link) {
        if (!config.filterVisual) return false;
        let el = link;
        for (let i = 0; i < 6 && el && el !== document.body; i++) {
            const st = window.getComputedStyle(el);
            if (((st.position === 'fixed' || st.position === 'sticky') && el.offsetWidth < 260) || st.writingMode?.includes('vertical')) {
                return true;
            }
            if (el.id && /search-app|jumper|userscript|gm-/i.test(el.id)) return true;
            el = el.parentElement;
        }
        if (link.closest('header, nav, [role="navigation"], [role="banner"], #gb')) return true;
        const hasMedia = link.querySelector('img, video, svg:not(.ls-flag-svg), canvas, picture');
        const text = (link.innerText || '').trim();
        if (hasMedia) {
            if (!text || /^\d{1,2}:\d{2}(:\d{2})?$/.test(text)) return true;
            const img = link.querySelector('img, video');
            if (img && (img.width >= 64 || img.offsetWidth >= 64) && !link.querySelector('h1, h2, h3, h4')) return true;
        }
        if (!text && !hasMedia) return true;
        return false;
    }

    function updateShadowBadgeHost(host, info, opts = {}) {
        if (!host || !host._lsBadgeEl || !info || !info.ip || !info.code) return;
        const badgeEl = host._lsBadgeEl;
        const plan = computeBadgeMorphPlan(config);
        badgeEl.className = 'ls-badge';
        if (host._lsIsRedirect) badgeEl.classList.add('ls-redirected');
        if (info.isPhish) badgeEl.classList.add('ls-phishing');
        badgeEl.dataset.morphTrigger = plan.trigger;
        badgeEl.dataset.morphStyle = plan.style;
        badgeEl.dataset.geoSource = info.geoSource || '';

        // Always render ONLY the static resting state inside document flow (0px reflow!)
        const html = renderMorphBadgeHtml(info, config, {
            renderState: 'resting',
            isHttp: typeof opts.isHttp === 'boolean' ? opts.isHttp : Boolean(host._lsIsHttp),
            isOfflineZeroMs: info.geoSource && info.geoSource.startsWith('offline'),
            encryptTip: t('encryptTip'),
            formatCountry: formatBadgeCountry
        });
        badgeEl.innerHTML = html;
    }

    function createShadowBadgeHost(link, resolved, info) {
        const host = document.createElement('span');
        host.className = 'ls-ext-badge-host';
        host.setAttribute('data-ls-domain', resolved.finalDomain);
        host.style.cssText = 'display:inline-flex !important; vertical-align:middle !important; align-items:center !important; line-height:1 !important; margin:0 4px !important; padding:0 !important; border:0 !important; background:transparent !important; position:static !important; float:none !important;';

        const sr = host.attachShadow({ mode: 'open' });
        if (sharedBadgeSheet) {
            sr.adoptedStyleSheets = [sharedBadgeSheet];
        } else {
            const st = document.createElement('style');
            st.textContent = lastBadgeCssText;
            sr.appendChild(st);
            host._lsFallbackStyle = st;
        }

        const badgeEl = document.createElement('span');
        badgeEl.className = 'ls-badge';
        sr.appendChild(badgeEl);

        const cleanUrl = resolved.cleanUrl || resolved.finalUrl || '';
        const isHttp = /^http:\/\//i.test(cleanUrl);
        host._lsLink = link;
        host._lsDomain = resolved.finalDomain;
        host._lsIsHttp = isHttp;
        host._lsIsRedirect = Boolean(resolved.isRedirect);
        host._lsBadgeEl = badgeEl;
        host._lsClickExpanded = false;
        link._lsBadgeHost = host;

        updateShadowBadgeHost(host, info, { isHttp });
        badgeHosts.add(host);

        badgeEl.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (config.badgeMorphTrigger === 'click_toggle') {
                if (activeMorphHost === host && morphOverlayPill.style.display !== 'none') {
                    closeMorphOverlay(false);
                } else {
                    host._lsClickExpanded = true;
                    openMorphOverlay(host, { pinnedClick: true });
                }
                if (e.shiftKey || e.detail >= 2) {
                    showHoverCard(e.clientX, e.clientY, link, true);
                }
            } else {
                showHoverCard(e.clientX, e.clientY, link, true);
            }
        });

        badgeEl.addEventListener('mouseenter', (e) => {
            lastHoveredBadgeOrLinkHost = host;
            clearTimeout(morphCollapseTimer);
            const trig = config.badgeMorphTrigger;
            if (trig === 'hover_badge' || trig === 'hover_link') {
                openMorphOverlay(host);
            } else if (trig === 'alt_hover' && e.altKey) {
                openMorphOverlay(host);
            } else if (needsAnyCity(config)) {
                requestCityEnrichment(host._lsDomain);
            }
        });

        badgeEl.addEventListener('mouseleave', (e) => {
            if (lastHoveredBadgeOrLinkHost === host) lastHoveredBadgeOrLinkHost = null;
            const rel = e.relatedTarget;
            if (rel && (rel === overlayHost || rel === morphOverlayPill)) return;
            if (rel && config.badgeMorphTrigger === 'hover_link' && (rel === link || link.contains(rel))) return;
            if (config.badgeMorphTrigger === 'hover_badge' || config.badgeMorphTrigger === 'hover_link' || config.badgeMorphTrigger === 'alt_hover') {
                scheduleMorphOverlayCollapse(host);
            }
        });

        // Parent link hover triggers for 'hover_link' & 'alt_hover'
        if (!link.dataset.lsExtMorphBound) {
            link.dataset.lsExtMorphBound = 'true';
            link.addEventListener('mouseenter', (e) => {
                const bh = link._lsBadgeHost;
                if (!bh || !bh.isConnected) return;
                lastHoveredBadgeOrLinkHost = bh;
                clearTimeout(morphCollapseTimer);
                if (config.badgeMorphTrigger === 'hover_link') {
                    openMorphOverlay(bh);
                } else if (config.badgeMorphTrigger === 'alt_hover' && e.altKey) {
                    openMorphOverlay(bh);
                }
            });
            link.addEventListener('mouseleave', (e) => {
                const bh = link._lsBadgeHost;
                if (!bh) return;
                if (lastHoveredBadgeOrLinkHost === bh) lastHoveredBadgeOrLinkHost = null;
                const rel = e.relatedTarget;
                if (rel && (rel === bh || bh.contains(rel) || rel === overlayHost)) return;
                if (config.badgeMorphTrigger === 'hover_link' || config.badgeMorphTrigger === 'alt_hover') {
                    scheduleMorphOverlayCollapse(bh);
                }
            });
        }

        return host;
    }

    // Alt-key quick peek on hovered badge/link + clean window blur/Esc dismissal
    function collapseAltHoverOverlay() {
        if (config.badgeMorphTrigger === 'alt_hover') {
            closeMorphOverlay(false);
        }
    }
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Alt' && config.badgeMorphTrigger === 'alt_hover' && lastHoveredBadgeOrLinkHost) {
            openMorphOverlay(lastHoveredBadgeOrLinkHost);
        }
        if (e.key === 'Escape') {
            hideHoverCard();
            closeMorphOverlay(true);
        }
    });
    document.addEventListener('keyup', (e) => {
        if (e.key === 'Alt') collapseAltHoverOverlay();
    });
    window.addEventListener('blur', collapseAltHoverOverlay);

    // ---------------------------------------------------------------------------
    // Hover Intelligence Card (Shadow DOM + Shodan + RDAP + Risk Score + War-Room Link)
    // ---------------------------------------------------------------------------
    let isCardPinned = false;
    let isMouseOverCard = false;
    let isTransitLocked = false;
    let currentActiveLink = null;
    let transitTimer = null;
    let cardHideTimer = null;
    let cardShowTimer = null;
    let hoverRequestSeq = 0;

    function hideHoverCard() {
        hoverRequestSeq++;
        isCardPinned = false;
        isTransitLocked = false;
        card.classList.remove('ls-pinned', 'ls-card-enter');
        card.style.display = 'none';
        currentActiveLink = null;
    }

    card.addEventListener('mouseenter', () => {
        isMouseOverCard = true;
        isTransitLocked = false;
        clearTimeout(transitTimer);
        clearTimeout(cardHideTimer);
    });
    card.addEventListener('mouseleave', () => {
        isMouseOverCard = false;
        if (!isCardPinned) {
            cardHideTimer = setTimeout(() => {
                if (!isMouseOverCard && !isCardPinned && !isMouseOverMorphOverlay) hideHoverCard();
            }, 280);
        }
    });

    function positionCardSmart(clientX, clientY, forceReposition = false) {
        if (isCardPinned && card.style.display === 'block' && !forceReposition) return;
        const pad = 14;
        const cardW = card.offsetWidth || 360;
        const cardH = card.offsetHeight || 290;
        let left = clientX + 16;
        let top = clientY + 16;
        if (left + cardW + pad > window.innerWidth) left = Math.max(pad, clientX - cardW - 12);
        if (top + cardH + pad > window.innerHeight) top = Math.max(pad, window.innerHeight - cardH - pad);
        const { dx, dy } = getOverlayViewportOffset();
        card.style.left = `${Math.round(left - dx)}px`;
        card.style.top = `${Math.round(top - dy)}px`;
    }

    function renderShodanSectionHtml(shodan, ip) {
        if (!shodan) return `<span style="opacity:0.75;">📡 ${escHtml(t('shodanUnavailable'))}</span>`;
        const ports = Array.isArray(shodan.ports) ? shodan.ports : [];
        const vulns = Array.isArray(shodan.vulns) ? shodan.vulns : [];
        if (shodan.notFound || (ports.length === 0 && vulns.length === 0)) {
            return `<span style="opacity:0.75;">📡 Shodan: ${escHtml(t('shodanNone'))}</span>`;
        }
        const portPills = ports.slice(0, 8).map(port => {
            const risky = RISKY_SHODAN_PORTS.has(Number(port));
            return `<span class="ls-port-pill ${risky ? 'ls-port-risky' : ''}">${escHtml(port)}</span>`;
        }).join('') || '<span style="opacity:0.65;">-</span>';
        const morePorts = ports.length > 8 ? `<span style="opacity:0.7; font-size:10px;">+${ports.length - 8}</span>` : '';
        const cveBadge = vulns.length > 0
            ? `<a href="${safeHref(getShodanHostUrl(ip))}" target="_blank" rel="noopener" class="ls-cve-badge ls-cve-danger" title="${vulns.slice(0, 6).map(escHtml).join(', ')}" style="margin-left:auto;">🚨 ${vulns.length} CVE${vulns.length > 1 ? 's' : ''} ↗</a>`
            : `<span class="ls-cve-badge ls-cve-safe" style="margin-left:auto;">✅ ${escHtml(t('shodanZeroCves'))}</span>`;
        return `<span style="font-weight:600;">📡 ${escHtml(t('shodanPortsLabel'))}:</span> ${portPills}${morePorts}${cveBadge}`;
    }

    async function showHoverCard(clientX, clientY, targetLink, forcePin = false) {
        if (config.hoverMode === 'disabled' && !forcePin) return;
        if (isCardPinned && isMouseOverCard && !forcePin) return;

        const mySeq = ++hoverRequestSeq;
        const rawHref = getLinkHref(targetLink);
        let resolved = resolveUrlStatic(rawHref, {
            baseHref: window.location.href,
            unwrapRedirects: config.unwrapRedirects !== false,
            stripTrackers: config.stripTrackers !== false,
            expandedUrl: targetLink?.dataset?.expandedUrl || targetLink?.dataset?.fullUrl || ''
        });
        if (!resolved) return;
        if (resolved.unprobedShortener && config.probeShorteners !== false) {
            const probedRes = await sendBg({ type: 'LS_PROBE_SHORTENER', url: rawHref });
            if (mySeq !== hoverRequestSeq) return;
            if (probedRes?.ok && probedRes.resolved) resolved = probedRes.resolved;
        }
        resolved.rawUrl = rawHref;
        if (!shouldProcessTarget(resolved.finalDomain)) return;

        sanitizeLinkElement(targetLink, resolved);
        const switching = currentActiveLink !== targetLink || card.style.display !== 'block';
        currentActiveLink = targetLink;
        if (forcePin) {
            isCardPinned = true;
            card.classList.add('ls-pinned');
        }
        clearTimeout(cardHideTimer);
        clearTimeout(transitTimer);

        card.style.display = 'block';
        if (switching) {
            card.classList.remove('ls-card-enter');
            void card.offsetWidth;
            card.classList.add('ls-card-enter');
        }
        card.innerHTML = `<div style="opacity:0.75; font-size:12px;">⏳ ${escHtml(t('loading'))}</div>`;
        positionCardSmart(clientX, clientY, switching);

        const bgRes = await sendBg({ type: 'LS_RESOLVE_DOMAIN', domain: resolved.finalDomain, enrichCity: true });
        if (mySeq !== hoverRequestSeq) return;
        const info = bgRes?.ok ? bgRes.info : null;
        if (!info || !info.ip) {
            card.innerHTML = `<div style="color:#f87171;">❌ ${escHtml(t('resolveFailed'))}: ${escHtml(resolved.finalDomain)}</div>`;
            return;
        }
        applyEnrichedDomainInfo(resolved.finalDomain, info);
        queueIntelReport(resolved, info);

        const p = getResolvedThemePalette(config, isHostPageDark());
        const targetCleanUrl = resolved.cleanUrl || resolved.finalUrl;
        const countryDisplay = formatBadgeCountry(info.code, info.rawCountry);
        const flagHtml = renderCountryFlagSvg(info.code, { width: 22, height: 15, className: 'ls-flag-svg' });

        const risk = computeLinkRisk({
            domain: resolved.finalDomain,
            url: targetCleanUrl,
            isPhish: info.isPhish,
            shodan: info.shodan,
            isRedirect: resolved.isRedirect,
            hopsCount: (resolved.hops || []).length,
            strippedCount: resolved.strippedCount
        });
        const riskColors = {
            safe: { bg: 'rgba(16,185,129,0.14)', fg: p.scheme === 'light' ? '#047857' : '#34d399' },
            low: { bg: 'rgba(56,189,248,0.14)', fg: p.scheme === 'light' ? '#0369a1' : '#38bdf8' },
            medium: { bg: 'rgba(245,158,11,0.16)', fg: p.scheme === 'light' ? '#b45309' : '#fbbf24' },
            high: { bg: 'rgba(239,68,68,0.18)', fg: p.scheme === 'light' ? '#b91c1c' : '#f87171' },
            critical: { bg: 'rgba(220,38,38,0.26)', fg: p.scheme === 'light' ? '#991b1b' : '#fca5a5' }
        };
        const rc = riskColors[risk.level] || riskColors.safe;
        const riskChipHtml = `<span id="ls-risk-chip" class="ls-risk-chip" style="background:${rc.bg}; color:${rc.fg};" title="${escHtml(risk.signals.join(' · ') || t('noRisks'))}">🛡️ ${risk.score}/100</span>`;
        const offlineChipHtml = (info.geoSource && info.geoSource.startsWith('offline'))
            ? `<span class="ls-offline-pill" title="${escHtml(t('offlineLocalTitle'))} (${info.offlineGeoMs ?? 0}ms)">⚡ ${escHtml(t('offlineLocalTag'))}</span>`
            : '';

        const cloudUrl = info.provider ? (CLOUD_PROVIDER_LINKS[info.provider.name] || '') : '';
        const cloudBadge = info.provider
            ? (cloudUrl
                ? `<a href="${safeHref(cloudUrl)}" target="_blank" rel="noopener" title="${escHtml(t('cloudTip'))}" style="background:${p.bgSub}; color:${p.fg}; text-decoration:none; border:1px solid ${p.border}; padding:1px 6px; border-radius:4px; font-size:10px; margin-left:6px; display:inline-flex; align-items:center; gap:3px;">${escHtml(info.provider.icon)} ${escHtml(info.provider.name)} ↗</a>`
                : `<span style="background:${p.bgSub}; color:${p.fg}; border:1px solid ${p.border}; padding:1px 6px; border-radius:4px; font-size:10px; margin-left:6px; display:inline-flex; align-items:center; gap:3px;">${escHtml(info.provider.icon)} ${escHtml(info.provider.name)}</span>`)
            : '';

        const vtUrl = getVirusTotalDomainUrl(resolved.finalDomain);
        const phishBanner = info.isPhish
            ? `<a href="${safeHref(vtUrl)}" target="_blank" rel="noopener" style="display:block; text-decoration:none; background:#dc2626; color:#fff; padding:5px 8px; border-radius:6px; font-weight:600; margin-bottom:8px; font-size:11px;">${escHtml(t('phishingAlert'))} ↗</a>`
            : '';

        const isHttps = /^https:\/\//i.test(targetCleanUrl);
        const sslBadge = isHttps
            ? `<span class="ls-ssl-pill" style="color:#10b981;">🔒 HTTPS</span>`
            : `<a href="${safeHref('https://www.ssllabs.com/ssltest/analyze.html?d=' + encodeURIComponent(resolved.finalDomain))}" target="_blank" rel="noopener" class="ls-ssl-pill" style="color:#ef4444; text-decoration:underline dotted;">🔓 HTTP ⚠️</a>`;

        const utility = resolveContextualUtility(info, resolved, i18n.locale, t);

        let hopChainHtml = '';
        if (config.cardShowHops && (resolved.isRedirect || resolved.strippedCount > 0)) {
            const hopsStr = (resolved.hops && resolved.hops.length > 1)
                ? resolved.hops.map((h, i) => i === resolved.hops.length - 1 ? `<b style="color:${p.accent};">${escHtml(h)}</b>` : `<span style="opacity:0.75;">${escHtml(h)}</span>`).join(` <span style="color:${p.accent};">➔</span> `)
                : `<b style="color:${p.accent};">${escHtml(resolved.finalDomain)}</b>`;
            const trackerTag = resolved.strippedCount > 0
                ? `<span style="font-size:10px; color:#10b981; margin-left:auto; font-weight:600;">🧹 ${escHtml(t('trackersRemoved'))} (${resolved.strippedCount})</span>`
                : `<span style="font-size:10px; color:#10b981; margin-left:auto;">[${escHtml(t('redirectUnwrapped'))}]</span>`;
            hopChainHtml = `<div class="ls-hop-chain"><span>🔀 ${hopsStr}</span>${trackerTag}</div>`;
        }

        let latestShodan = info.shodan || null;
        const shodanRowHtml = config.cardShowShodan !== false
            ? `<div id="ls-shodan-row" class="ls-shodan-box">${latestShodan ? renderShodanSectionHtml(latestShodan, info.ip) : `<span style="opacity:0.7;">⏳ ${escHtml(t('shodanScanning'))}</span>`}</div>`
            : '';

        const actionsHtml = config.cardShowActions !== false ? `
            <div class="ls-actions-primary">
                <a href="${safeHref(getDomainWhoisUrl(info.rootDomain))}" target="_blank" rel="noopener" class="ls-btn ls-btn-primary">🔍 ${escHtml(t('whoisDomainBtn'))}</a>
                <a href="${safeHref(getIpWhoisUrl(info.ip))}" target="_blank" rel="noopener" class="ls-btn ls-btn-primary">🌐 ${escHtml(t('whoisIpBtn'))}</a>
                <button id="ls-open-warroom" class="ls-btn ls-btn-primary">${escHtml(t('warRoomBtn'))}</button>
            </div>
            <div class="ls-actions-osint">
                <button id="ls-rdap-btn" class="ls-btn">${escHtml(t('rdapBtn'))}</button>
                <a href="${safeHref(vtUrl)}" target="_blank" rel="noopener" class="ls-btn">🛡️ ${escHtml(t('vtBtn'))}</a>
                <a href="${safeHref(getShodanHostUrl(info.ip))}" target="_blank" rel="noopener" class="ls-btn">📡 ${escHtml(t('shodanBtn'))}</a>
                <a href="${safeHref(getWaybackUrl(targetCleanUrl))}" target="_blank" rel="noopener" class="ls-btn">🏛️ ${escHtml(t('waybackBtn'))}</a>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr 1.15fr; gap:5px; margin-top:5px;">
                <button id="ls-copy-clean" class="ls-btn">📋 ${escHtml(t('copyClean'))}</button>
                <button id="ls-copy-ip" class="ls-btn">📋 ${escHtml(t('copyIp'))}</button>
                <button id="ls-copy-md" class="ls-btn">📝 ${escHtml(t('copyMarkdown'))}</button>
            </div>
        ` : '';

        const contextBarHtml = config.cardShowTips !== false ? `
            <a href="${safeHref(utility.barUrl)}" target="_blank" rel="noopener" style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:7px; padding:5px 8px; border-radius:6px; background:${p.bgSub}; border:1px dashed ${p.border}; color:${p.fgMuted}; font-size:10.5px; text-decoration:none;">
                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(utility.barIcon)} ${escHtml(utility.barText)}</span>
            </a>
        ` : '';

        card.innerHTML = `
            ${phishBanner}
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid ${p.border}; padding-bottom:8px; margin-bottom:9px; gap:6px;">
                <span style="font-weight:700; font-size:13.5px; display:inline-flex; align-items:center; gap:8px; min-width:0;">
                    ${flagHtml}<span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(countryDisplay)}</span>
                </span>
                <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                    ${offlineChipHtml}
                    ${riskChipHtml}
                    <span id="ls-pin-btn" class="ls-icon-btn" style="font-size:12px; opacity:${isCardPinned ? '1' : '0.45'};" title="${escHtml(t('pinTip'))}">📌</span>
                    <span id="ls-card-close" class="ls-icon-btn" style="font-size:13px; opacity:0.65;">✕</span>
                </div>
            </div>
            ${hopChainHtml}
            <div class="ls-domain-row">
                <div class="ls-domain-left"><b>${escHtml(t('targetDomain'))}:</b> <span style="color:${p.accent}; font-weight:600;">${escHtml(resolved.finalDomain)}</span>${cloudBadge}</div>
                ${sslBadge}
            </div>
            ${config.cardShowCname && info.cname ? `<div style="font-size:11px; color:${p.fgMuted}; margin-bottom:3px;"><b>${escHtml(t('cnameAlias'))}:</b> <span style="font-family:monospace;">${escHtml(info.cname)}</span></div>` : ''}
            <div style="font-size:11px; margin-bottom:3px;"><b>${escHtml(t('ip'))}:</b> <code style="background:${p.bgSub}; padding:1px 5px; border-radius:4px; font-family:monospace;">${escHtml(info.ip)}</code> <span style="color:${p.fgMuted}; margin-left:6px;">(${escHtml(t('city'))}: ${escHtml(info.city || '-')})</span></div>
            ${config.cardShowIsp ? `<div style="font-size:11px; color:${p.fgMuted}; margin-bottom:4px;"><b>${escHtml(t('isp'))}:</b> ${escHtml(info.isp || '-')}</div>` : ''}
            ${shodanRowHtml}
            <div id="ls-rdap-drawer" style="display:none; background:${p.bgSub}; border:1px solid ${p.border}; border-radius:7px; padding:7px 9px; margin-bottom:8px; font-size:11px;"></div>
            ${actionsHtml}
            ${contextBarHtml}
        `;

        positionCardSmart(clientX, clientY, switching);

        card.querySelector('#ls-pin-btn')?.addEventListener('click', () => {
            isCardPinned = !isCardPinned;
            card.classList.toggle('ls-pinned', isCardPinned);
            const pb = card.querySelector('#ls-pin-btn');
            if (pb) pb.style.opacity = isCardPinned ? '1' : '0.45';
        });
        card.querySelector('#ls-card-close')?.addEventListener('click', hideHoverCard);
        card.querySelector('#ls-open-warroom')?.addEventListener('click', async () => {
            const res = await sendBg({ type: 'LS_OPEN_WAR_ROOM', focusDomain: resolved.finalDomain });
            if (!res?.opened) {
                showToast(`🛡️ ${t('warRoomPinToast')}`);
            }
        });
        card.querySelector('#ls-copy-clean')?.addEventListener('click', () => {
            copyText(targetCleanUrl);
            showToast(`✅ ${t('cleanUrlCopied')}`);
        });
        card.querySelector('#ls-copy-ip')?.addEventListener('click', () => {
            copyText(info.ip);
            showToast(`✅ ${t('ipCopied')}${info.ip}`);
        });
        card.querySelector('#ls-copy-md')?.addEventListener('click', () => {
            const md = buildMarkdownSecurityCard(info, resolved, latestShodan, { lang: i18n.locale, nameFormat: config.nameFormat });
            copyText(md);
            showToast(`📝 ${t('markdownCopied')}`);
        });
        card.querySelector('#ls-rdap-btn')?.addEventListener('click', async () => {
            const drawerEl = card.querySelector('#ls-rdap-drawer');
            if (!drawerEl) return;
            drawerEl.style.display = 'block';
            drawerEl.textContent = `⏳ ${t('rdapQuerying')}`;
            const res = await sendBg({ type: 'LS_FETCH_RDAP', ip: info.ip });
            if (mySeq !== hoverRequestSeq || card.style.display === 'none') return;
            const rdap = res?.ok ? res.rdap : null;
            if (!rdap) {
                drawerEl.textContent = `⚠️ ${t('rdapUnavailable')}`;
                return;
            }
            drawerEl.innerHTML = `
                <div><b>${escHtml(t('rdapNetName'))}:</b> <span style="color:${p.accent}; font-weight:600;">${escHtml(rdap.netName)}</span></div>
                <div><b>${escHtml(t('rdapIpRange'))}:</b> <code style="font-family:monospace;">${escHtml(rdap.netRange)}</code></div>
                <div><b>${escHtml(t('rdapUpdated'))}:</b> ${escHtml(rdap.updated)}</div>
                ${rdap.remarks ? `<div style="opacity:0.75; font-size:10px; margin-top:2px;">${escHtml(rdap.remarks)}</div>` : ''}
            `;
            positionCardSmart(clientX, clientY, true);
        });

        if (config.cardShowShodan !== false && !latestShodan) {
            sendBg({ type: 'LS_FETCH_SHODAN', ip: info.ip, domain: resolved.finalDomain }).then((shRes) => {
                if (mySeq !== hoverRequestSeq || card.style.display === 'none') return;
                const sh = shRes?.ok ? shRes.shodan : null;
                latestShodan = sh;
                if (sh) {
                    info.shodan = sh;
                    applyEnrichedDomainInfo(resolved.finalDomain, info);
                    const nextRisk = computeLinkRisk({
                        domain: resolved.finalDomain,
                        url: targetCleanUrl,
                        isPhish: info.isPhish,
                        shodan: sh,
                        isRedirect: resolved.isRedirect,
                        hopsCount: (resolved.hops || []).length,
                        strippedCount: resolved.strippedCount
                    });
                    const chipEl = card.querySelector('#ls-risk-chip');
                    if (chipEl) {
                        const nrc = riskColors[nextRisk.level] || riskColors.safe;
                        chipEl.style.background = nrc.bg;
                        chipEl.style.color = nrc.fg;
                        chipEl.title = nextRisk.signals.join(' · ') || t('noRisks');
                        chipEl.textContent = `🛡️ ${nextRisk.score}/100`;
                    }
                }
                const shEl = card.querySelector('#ls-shodan-row');
                if (shEl) {
                    shEl.innerHTML = renderShodanSectionHtml(sh, info.ip);
                    positionCardSmart(clientX, clientY, false);
                }
            });
        }
    }

    // Mouseover / mouseout delegation supporting Shadow DOM badge hosts + Detached Morph Overlay + Transit Corridor
    document.addEventListener('mouseover', (e) => {
        if (config.hoverMode === 'disabled') return;
        if (config.hoverMode === 'alt_only' && !e.altKey) return;

        const badgeHost = e.target && e.target.closest ? e.target.closest('.ls-ext-badge-host') : null;
        const link = badgeHost ? badgeHost._lsLink : (e.target && e.target.closest ? e.target.closest('a[href]') : null);

        if (link && currentActiveLink === link && card.style.display === 'block') {
            isTransitLocked = false;
            clearTimeout(cardHideTimer);
            clearTimeout(transitTimer);
            return;
        }
        if (isCardPinned || isMouseOverCard || isTransitLocked) return;
        if (config.hoverMode === 'badge_only' && !badgeHost) return;
        if (!link || !link.href) return;

        const cx = e.clientX, cy = e.clientY;
        clearTimeout(cardHideTimer);
        clearTimeout(cardShowTimer);
        cardShowTimer = setTimeout(() => showHoverCard(cx, cy, link, false), config.hoverDelay ?? 160);
    });

    document.addEventListener('mouseout', (e) => {
        if (isCardPinned) return;
        const badgeHost = e.target && e.target.closest ? e.target.closest('.ls-ext-badge-host') : null;
        const link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!link && !badgeHost) return;
        const sourceLink = badgeHost ? badgeHost._lsLink : link;
        const rel = e.relatedTarget;
        if (rel) {
            if (rel === overlayHost && (card.style.display === 'block' || morphOverlayPill.style.display !== 'none')) return;
            if (sourceLink && sourceLink.contains(rel)) return;
            if (sourceLink && sourceLink._lsBadgeHost && sourceLink._lsBadgeHost.contains(rel)) return;
            if (badgeHost && badgeHost.contains(rel)) return;
        }
        clearTimeout(cardShowTimer);
        if (card.style.display === 'block') {
            isTransitLocked = true;
            clearTimeout(transitTimer);
            transitTimer = setTimeout(() => { isTransitLocked = false; }, 420);
            cardHideTimer = setTimeout(() => {
                if (!isMouseOverCard && !isCardPinned && !isMouseOverMorphOverlay) hideHoverCard();
            }, 380);
        } else {
            hoverRequestSeq++;
        }
    });

    // ---------------------------------------------------------------------------
    // Viewport-Batched Link Scanner (Zero Layout Thrashing + Transient Error Retry)
    // ---------------------------------------------------------------------------
    let scanGen = 0;

    async function processLink(link) {
        if (!config.badgeEnabled || !link || !link.isConnected) return;
        if (link.dataset.lsExtProcessed) return;
        const myGen = scanGen;
        link.dataset.lsExtProcessed = 'true';

        const isStale = () => (
            myGen !== scanGen || !config.badgeEnabled || !link.isConnected || Boolean(link._lsBadgeHost && link._lsBadgeHost.isConnected)
        );
        if (isImpureVisualLink(link)) return;

        const rawHref = getLinkHref(link);
        const resolved = resolveUrlStatic(rawHref, {
            baseHref: window.location.href,
            unwrapRedirects: config.unwrapRedirects !== false,
            stripTrackers: config.stripTrackers !== false,
            expandedUrl: link.dataset?.expandedUrl || link.dataset?.fullUrl || ''
        });
        if (isStale() || !resolved || !shouldProcessTarget(resolved.finalDomain)) return;
        resolved.rawUrl = rawHref;
        sanitizeLinkElement(link, resolved);

        let seenBlock = null;
        let seenNorm = '';
        if (config.filterVisual) {
            const block = link.closest('.MjjYud, .g, .tF2Cxc, article');
            if (block) {
                const norm = resolved.cleanUrl || resolved.finalUrl;
                if (block._lsExtSeenUrls && block._lsExtSeenUrls.has(norm)) return;
                if (!block._lsExtSeenUrls) block._lsExtSeenUrls = new Set();
                block._lsExtSeenUrls.add(norm);
                seenBlock = block;
                seenNorm = norm;
            }
        }

        const bgRes = await sendBg({ type: 'LS_RESOLVE_DOMAIN', domain: resolved.finalDomain, enrichCity: false });
        if (isStale()) return;
        const rawInfo = bgRes?.ok ? bgRes.info : null;

        // Clear processed marker AND dedup URL reservation on transient failure / SW wakeup / transient geo miss so link is never permanently abandoned
        if (!rawInfo || !rawInfo.ip || (!rawInfo.code && !isPrivateOrLocalIp(rawInfo.ip))) {
            if (seenBlock && seenNorm && seenBlock._lsExtSeenUrls) {
                seenBlock._lsExtSeenUrls.delete(seenNorm);
            }
            const retries = Number(link.dataset.lsExtRetry || 0);
            if (retries < 2) {
                link.dataset.lsExtRetry = String(retries + 1);
                delete link.dataset.lsExtProcessed;
                setTimeout(() => {
                    if (myGen === scanGen && link.isConnected && !link._lsBadgeHost) {
                        processLink(link);
                    }
                }, 900 * (retries + 1));
            }
            return;
        }
        if (!rawInfo.code) return; // Private IP: no country flag badge needed

        // Merge without downgrading already-enriched city/shodan from concurrent requests
        const info = mergeDomainCacheEntry(resolved.finalDomain, rawInfo);
        queueIntelReport(resolved, info);

        const host = createShadowBadgeHost(link, resolved, info);
        const heading = link.querySelector('h1, h2, h3, h4');
        if (heading) {
            if (config.badgePosition === 'before') heading.prepend(host);
            else heading.appendChild(host);
        } else {
            if (config.badgePosition === 'before') link.before(host);
            else link.after(host);
        }

        // Smart Hybrid City Enrichment: when resting mode explicitly enables City, enrich asynchronously & broadcast to all matching badges
        if (needsRestingCity(config) && (!info.city || info.city === '-')) {
            requestCityEnrichment(resolved.finalDomain);
        }
    }

    const linkObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            if (entry.isIntersecting) {
                linkObserver.unobserve(entry.target);
                processLink(entry.target);
            }
        }
    }, { rootMargin: '260px 0px' });

    const pendingLinks = new Set();
    let idleScheduled = false;

    function flushObservedLinks() {
        idleScheduled = false;
        if (!config.badgeEnabled) { pendingLinks.clear(); return; }
        const batch = Array.from(pendingLinks).slice(0, 80);
        for (const link of batch) {
            pendingLinks.delete(link);
            linkObserver.observe(link);
        }
        if (pendingLinks.size > 0) scheduleIdleScan();
    }

    function scheduleIdleScan() {
        if (idleScheduled) return;
        idleScheduled = true;
        if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(flushObservedLinks, { timeout: 250 });
        } else {
            setTimeout(flushObservedLinks, 24);
        }
    }

    function scanPageLinks() {
        if (!config.badgeEnabled) return;
        document.querySelectorAll('a[href]:not([data-ls-ext-observed])').forEach(link => {
            link.dataset.lsExtObserved = 'true';
            pendingLinks.add(link);
        });
        if (pendingLinks.size > 0) scheduleIdleScan();
    }

    function refreshAllBadgesInPlace() {
        closeMorphOverlay(true);
        syncBadgeStyles();
        syncOverlayStyles();
        if (!config.badgeEnabled) {
            for (const host of Array.from(badgeHosts)) {
                if (host._lsLink && host._lsLink._lsBadgeHost === host) delete host._lsLink._lsBadgeHost;
                host.remove();
            }
            badgeHosts.clear();
            return;
        }
        const needCityNow = needsRestingCity(config);
        const domainsNeedingCity = new Set();
        for (const host of badgeHosts) {
            if (!host.isConnected) { badgeHosts.delete(host); continue; }
            const info = domainCache.get(host._lsDomain);
            if (info) {
                info.isPhish = checkPhishing(host._lsDomain, config.detectPhishing !== false);
                updateShadowBadgeHost(host, info);
                if (needCityNow && (!info.city || info.city === '-')) {
                    domainsNeedingCity.add(host._lsDomain);
                }
            }
        }
        for (const dom of domainsNeedingCity) {
            requestCityEnrichment(dom);
        }
    }

    function resetAndRescan() {
        scanGen++;
        closeMorphOverlay(true);
        pendingLinks.clear();
        try { linkObserver.disconnect(); } catch (e) {}
        syncBadgeStyles();
        syncOverlayStyles();
        for (const host of Array.from(badgeHosts)) {
            if (host._lsLink && host._lsLink._lsBadgeHost === host) delete host._lsLink._lsBadgeHost;
            host.remove();
        }
        badgeHosts.clear();
        document.querySelectorAll('a[data-ls-ext-orig-href]').forEach(a => {
            if (typeof a.href === 'string' && a.dataset.lsExtOrigHref && a.dataset.lsExtCleanHref && a.href === a.dataset.lsExtCleanHref) {
                a.href = a.dataset.lsExtOrigHref;
            }
            delete a.dataset.lsExtCleanHref;
        });
        document.querySelectorAll('a[data-ls-ext-observed], a[data-ls-ext-processed]').forEach(a => {
            delete a.dataset.lsExtObserved;
            delete a.dataset.lsExtProcessed;
            delete a.dataset.lsExtRetry;
            delete a._lsBadgeHost;
        });
        document.querySelectorAll('.MjjYud, .g, .tF2Cxc, article').forEach(el => delete el._lsExtSeenUrls);
        scanPageLinks();
    }

    // Listen for live config updates, enriched domain city broadcasts, rescan & copy commands
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
        if (!msg || typeof msg !== 'object') return false;
        if (msg.type === 'LS_CONFIG_UPDATED' && msg.config) {
            const prevStruct = `${config.badgeEnabled}|${config.badgePosition}|${config.externalOnly}|${config.filterVisual}|${config.unwrapRedirects}|${config.rewriteLinks}|${config.stripTrackers}|${config.blacklist}`;
            config = normalizeExtensionConfig(msg.config);
            i18n = createTranslator(config.lang);
            const nextStruct = `${config.badgeEnabled}|${config.badgePosition}|${config.externalOnly}|${config.filterVisual}|${config.unwrapRedirects}|${config.rewriteLinks}|${config.stripTrackers}|${config.blacklist}`;
            if (prevStruct !== nextStruct) resetAndRescan();
            else refreshAllBadgesInPlace();
            sendResponse({ ok: true });
        } else if (msg.type === 'LS_DOMAIN_ENRICHED' && msg.domain && msg.info) {
            applyEnrichedDomainInfo(msg.domain, msg.info);
            sendResponse({ ok: true });
        } else if (msg.type === 'LS_RESCAN') {
            resetAndRescan();
            sendResponse({ ok: true });
        } else if (msg.type === 'LS_COPY_TEXT' && msg.text) {
            copyText(msg.text);
            if (msg.toast) showToast(`📝 ${msg.toast}`);
            sendResponse({ ok: true });
        }
        return false;
    });

    // Dynamic SPA DOM observer (handles both newly added nodes AND SPA href reuse on existing <a> tags)
    let domDebounce = null;
    const domObserver = new MutationObserver((mutations) => {
        let needScan = false;
        for (const m of mutations) {
            if (m.type === 'attributes' && m.attributeName === 'href' && m.target && m.target.tagName === 'A') {
                const a = m.target;
                const currentHref = typeof a.href === 'string' ? a.href : '';
                if (a.dataset.lsExtCleanHref && currentHref === a.dataset.lsExtCleanHref) continue;
                if (a.dataset.lsExtOrigHref && currentHref === a.dataset.lsExtOrigHref) continue;
                if (a._lsBadgeHost) {
                    if (activeMorphHost === a._lsBadgeHost) closeMorphOverlay(true);
                    badgeHosts.delete(a._lsBadgeHost);
                    a._lsBadgeHost.remove();
                    delete a._lsBadgeHost;
                }
                delete a.dataset.lsExtObserved;
                delete a.dataset.lsExtProcessed;
                delete a.dataset.lsExtRetry;
                delete a.dataset.lsExtOrigHref;
                delete a.dataset.lsExtCleanHref;
                needScan = true;
            } else if (m.addedNodes && m.addedNodes.length > 0) {
                needScan = true;
            }
        }
        if (needScan) {
            clearTimeout(domDebounce);
            domDebounce = setTimeout(scanPageLinks, 180);
        }
    });

    // Boot
    (async () => {
        const res = await sendBg({ type: 'LS_GET_CONFIG' });
        if (res?.ok && res.config) {
            config = normalizeExtensionConfig(res.config);
        }
        i18n = createTranslator(config.lang);
        syncBadgeStyles();
        syncOverlayStyles();
        scanPageLinks();
        domObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
    })();
})();

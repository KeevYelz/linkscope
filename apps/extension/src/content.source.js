// LinkScope MV3 Content Script Source (Bundled into apps/extension/src/content.bundle.js)
// - True Shadow DOM Inline Badges (100% immune to host-page CSS via shared adoptedStyleSheets)
// - Kinetic Adaptive Morphing Badge (Normal Mode <-> Expanded Mode with configurable triggers & animations)
// - Shadow DOM Hover Intelligence Card (5 themes, 216+ offline SVG flags, Shodan ports/CVEs, RDAP, Risk Score, Markdown Card)
// - Zero direct network calls from content script — 100% routed through MV3 Service Worker (zero webpage CSP issues!)

import {
    escHtml,
    safeHref,
    isSameSiteDomain,
    isBlacklistedDomain,
    computeLinkRisk,
    RISKY_SHODAN_PORTS,
    renderCountryFlagSvg,
    CLOUD_PROVIDER_LINKS,
    resolveUrlStatic,
    stripUrlTrackers,
    getDomainWhoisUrl,
    getIpWhoisUrl,
    getShodanHostUrl,
    getVirusTotalDomainUrl,
    getWaybackUrl,
    resolveContextualUtility,
    buildMarkdownSecurityCard,
    computeBadgeMorphPlan,
    renderMorphBadgeHtml,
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

    let config = { ...DEFAULT_EXTENSION_CONFIG };
    let i18n = createTranslator('auto');
    const t = (k) => i18n.t(k);

    const domainCache = new Map();
    const badgeHosts = new Set(); // tracks mounted Shadow DOM badge hosts for instant live theme/morph updates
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
        if (el.dataset && typeof el.dataset.lsOrigHref === 'string' && el.dataset.lsOrigHref) {
            const origHref = el.dataset.lsOrigHref;
            const cleanHref = el.dataset.lsCleanHref || '';
            if (currentHref && currentHref !== origHref && currentHref !== cleanHref) {
                delete el.dataset.lsOrigHref;
                delete el.dataset.lsCleanHref;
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

    function syncBadgeStyles() {
        const css = buildMorphBadgeCss(config, { darkPage: isHostPageDark(), shadowScoped: true });
        lastBadgeCssText = css;
        if (sharedBadgeSheet && typeof sharedBadgeSheet.replaceSync === 'function') {
            sharedBadgeSheet.replaceSync(css);
        } else {
            for (const host of badgeHosts) {
                if (host._lsFallbackStyle) host._lsFallbackStyle.textContent = css;
            }
        }
    }

    // ---------------------------------------------------------------------------
    // Shadow DOM Overlay Host for Hover Intelligence Card & Toast
    // ---------------------------------------------------------------------------
    const overlayHost = document.createElement('div');
    overlayHost.id = 'linkscope-ext-overlay';
    overlayHost.style.cssText = 'position:fixed; top:0; left:0; width:0; height:0; z-index:2147483647; pointer-events:none;';
    document.body.appendChild(overlayHost);

    const overlayShadow = overlayHost.attachShadow({ mode: 'open' });
    const overlayStyle = document.createElement('style');
    overlayShadow.appendChild(overlayStyle);

    const uiWrap = document.createElement('div');
    uiWrap.id = 'ls-ext-wrap';
    overlayShadow.appendChild(uiWrap);

    const toastEl = document.createElement('div');
    toastEl.id = 'ls-toast';
    uiWrap.appendChild(toastEl);

    const card = document.createElement('div');
    card.id = 'ls-card';
    uiWrap.appendChild(card);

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
            .ls-flag-svg {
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
        if (!linkEl.dataset.lsOrigHref && orig) linkEl.dataset.lsOrigHref = orig;

        const shouldRewrite = Boolean(config.rewriteLinks && resolved && ((config.unwrapRedirects && resolved.isRedirect) || resolved.strippedCount > 0));
        if (shouldRewrite && resolved.finalUrl && /^https?:\/\//i.test(resolved.finalUrl) && typeof linkEl.href === 'string') {
            linkEl.dataset.lsCleanHref = resolved.finalUrl;
            linkEl.href = resolved.finalUrl;
        } else if (linkEl.dataset.lsOrigHref && linkEl.dataset.lsCleanHref && typeof linkEl.href === 'string' && linkEl.href === linkEl.dataset.lsCleanHref) {
            linkEl.href = linkEl.dataset.lsOrigHref;
            delete linkEl.dataset.lsCleanHref;
        }
        if (config.rewriteLinks && resolved) {
            if (linkEl.hasAttribute('ping')) linkEl.removeAttribute('ping');
            if (linkEl.hasAttribute('data-jsarwt')) linkEl.removeAttribute('data-jsarwt');
        }
    }

    function queueIntelReport(resolved, info) {
        if (!resolved || !info) return;
        const cleanUrl = resolved.cleanUrl || resolved.finalUrl;
        const country = formatCountryName(info.code, info.rawCountry, { lang: i18n.lang, nameFormat: config.nameFormat, unknownLabel: t('unknown') });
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
    // Visual Purity Guard & Shadow DOM Kinetic Morphing Inline Badge Engine
    // ---------------------------------------------------------------------------
    function isImpureVisualLink(link) {
        if (!config.filterVisual) return false;
        let el = link;
        for (let i = 0; i < 6 && el && el !== document.body; i++) {
            const st = window.getComputedStyle(el);
            if (((st.position === 'fixed' || st.position === 'sticky') && el.offsetWidth < 260) || st.writingMode?.includes('vertical')) {
                return true;
            }
            el = el.parentElement;
        }
        if (link.closest('header, nav, [role="navigation"], [role="banner"], #gb')) return true;
        const hasMedia = link.querySelector('img, video, svg, canvas, picture');
        const text = (link.innerText || '').trim();
        if (hasMedia) {
            if (!text || /^\d{1,2}:\d{2}(:\d{2})?$/.test(text)) return true;
            const img = link.querySelector('img, video');
            if (img && (img.width >= 64 || img.offsetWidth >= 64) && !link.querySelector('h1, h2, h3, h4')) return true;
        }
        if (!text && !hasMedia) return true;
        return false;
    }

    function applyBadgeMorphState(badgeEl, morphed) {
        if (!badgeEl) return;
        badgeEl.classList.toggle('ls-morphed', Boolean(morphed));
    }

    function updateShadowBadgeHost(host, info, opts = {}) {
        if (!host || !host._lsBadgeEl || !info || !info.ip) return;
        const badgeEl = host._lsBadgeEl;
        const plan = computeBadgeMorphPlan(config);
        badgeEl.className = 'ls-badge';
        if (host._lsIsRedirect) badgeEl.classList.add('ls-redirected');
        if (info.isPhish) badgeEl.classList.add('ls-phishing');
        if (plan.trigger === 'hover_badge' && plan.canMorph) {
            badgeEl.classList.add('ls-morph-hover-badge');
        }
        if (plan.trigger === 'always_expanded') {
            badgeEl.classList.add('ls-morphed');
        }
        if (host._lsClickExpanded && plan.trigger === 'click_toggle') {
            badgeEl.classList.add('ls-morphed');
        }
        badgeEl.dataset.morphTrigger = plan.trigger;
        badgeEl.dataset.morphStyle = plan.style;
        badgeEl.dataset.geoSource = info.geoSource || '';

        const html = renderMorphBadgeHtml(info, config, {
            isHttp: typeof opts.isHttp === 'boolean' ? opts.isHttp : Boolean(host._lsIsHttp),
            isOfflineZeroMs: info.geoSource && info.geoSource.startsWith('offline'),
            encryptTip: t('encryptTip'),
            formatCountry: (code, raw) => formatCountryName(code, raw, { lang: i18n.lang, nameFormat: config.nameFormat, unknownLabel: t('unknown') })
        });
        badgeEl.innerHTML = html;
    }

    function createShadowBadgeHost(link, resolved, info) {
        const host = document.createElement('span');
        host.className = 'ls-ext-badge-host';
        host.setAttribute('data-ls-domain', resolved.finalDomain);
        // Host isolation styling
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

        // Badge interaction: click_toggle vs pin hover card
        badgeEl.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (config.badgeMorphTrigger === 'click_toggle') {
                host._lsClickExpanded = !host._lsClickExpanded;
                applyBadgeMorphState(badgeEl, host._lsClickExpanded);
                if (e.shiftKey || e.detail >= 2) {
                    showHoverCard(e.clientX, e.clientY, link, true);
                }
            } else {
                showHoverCard(e.clientX, e.clientY, link, true);
            }
        });

        const scheduleCollapse = (bh) => {
            if (!bh || !bh._lsBadgeEl) return;
            clearTimeout(bh._lsMorphCollapseTimer);
            bh._lsMorphCollapseTimer = setTimeout(() => {
                if (config.badgeMorphTrigger === 'hover_link' || config.badgeMorphTrigger === 'alt_hover') {
                    applyBadgeMorphState(bh._lsBadgeEl, false);
                }
            }, 90);
        };

        badgeEl.addEventListener('mouseenter', (e) => {
            clearTimeout(host._lsMorphCollapseTimer);
            if (config.badgeMorphTrigger === 'hover_link') {
                applyBadgeMorphState(badgeEl, true);
            } else if (config.badgeMorphTrigger === 'alt_hover' && e.altKey) {
                applyBadgeMorphState(badgeEl, true);
            }
        });
        badgeEl.addEventListener('mouseleave', () => {
            if (config.badgeMorphTrigger === 'hover_link' || config.badgeMorphTrigger === 'alt_hover') {
                scheduleCollapse(host);
            }
        });

        // Parent link hover triggers for 'hover_link' & 'alt_hover' (with 90ms cross-gap grace corridor)
        if (!link.dataset.lsMorphBound) {
            link.dataset.lsMorphBound = 'true';
            link.addEventListener('mouseenter', (e) => {
                const bh = link._lsBadgeHost;
                if (!bh || !bh._lsBadgeEl) return;
                clearTimeout(bh._lsMorphCollapseTimer);
                if (config.badgeMorphTrigger === 'hover_link') {
                    applyBadgeMorphState(bh._lsBadgeEl, true);
                } else if (config.badgeMorphTrigger === 'alt_hover' && e.altKey) {
                    applyBadgeMorphState(bh._lsBadgeEl, true);
                }
            });
            link.addEventListener('mouseleave', () => {
                const bh = link._lsBadgeHost;
                if (!bh || !bh._lsBadgeEl) return;
                if (config.badgeMorphTrigger === 'hover_link' || config.badgeMorphTrigger === 'alt_hover') {
                    scheduleCollapse(bh);
                }
            });
        }

        return host;
    }

    // Global Alt-key quick peek when trigger === 'alt_hover' (plus window blur reset for Alt+Tab)
    function collapseAltHoverBadges() {
        if (config.badgeMorphTrigger !== 'alt_hover') return;
        for (const host of badgeHosts) {
            if (host.isConnected && host._lsBadgeEl) applyBadgeMorphState(host._lsBadgeEl, false);
        }
    }
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Alt' && config.badgeMorphTrigger === 'alt_hover') {
            for (const host of badgeHosts) {
                if (host.isConnected && host._lsBadgeEl) applyBadgeMorphState(host._lsBadgeEl, true);
            }
        }
        if (e.key === 'Escape') {
            hideHoverCard();
        }
    });
    document.addEventListener('keyup', (e) => {
        if (e.key === 'Alt') collapseAltHoverBadges();
    });
    window.addEventListener('blur', collapseAltHoverBadges);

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
                if (!isMouseOverCard && !isCardPinned) hideHoverCard();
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
        card.style.left = `${left}px`;
        card.style.top = `${top}px`;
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
            expandedUrl: targetLink?.dataset?.expandedUrl || ''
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
        domainCache.set(resolved.finalDomain, info);
        queueIntelReport(resolved, info);

        if (targetLink._lsBadgeHost) {
            targetLink._lsBadgeHost._lsDomain = resolved.finalDomain;
            updateShadowBadgeHost(targetLink._lsBadgeHost, info);
        }

        const p = getResolvedThemePalette(config, isHostPageDark());
        const targetCleanUrl = resolved.cleanUrl || resolved.finalUrl;
        const countryDisplay = formatCountryName(info.code, info.rawCountry, { lang: i18n.lang, nameFormat: config.nameFormat, unknownLabel: t('unknown') });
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
        const riskChipHtml = `<span id="ls-risk-chip" class="ls-risk-chip" style="background:${rc.bg}; color:${rc.fg};" title="${escHtml(risk.signals.join(' · ') || 'No risks')}">🛡️ ${risk.score}/100</span>`;
        const offlineChipHtml = (info.geoSource && info.geoSource.startsWith('offline'))
            ? `<span class="ls-offline-pill" title="Resolved from local <2MB LSGP binary DB in ${info.offlineGeoMs ?? 0}ms">⚡ 0ms Local</span>`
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

        const utility = resolveContextualUtility(info, resolved, i18n.lang, t);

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
                showToast('🛡️ Domain pinned — click LinkScope icon to open War-Room');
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
            const md = buildMarkdownSecurityCard(info, resolved, latestShodan, { lang: i18n.lang, nameFormat: config.nameFormat });
            copyText(md);
            showToast(`📝 ${t('markdownCopied')}`);
        });
        card.querySelector('#ls-rdap-btn')?.addEventListener('click', async () => {
            const drawerEl = card.querySelector('#ls-rdap-drawer');
            if (!drawerEl) return;
            drawerEl.style.display = 'block';
            drawerEl.textContent = '⏳ Querying RIR RDAP Registry...';
            const res = await sendBg({ type: 'LS_FETCH_RDAP', ip: info.ip });
            if (mySeq !== hoverRequestSeq || card.style.display === 'none') return;
            const rdap = res?.ok ? res.rdap : null;
            if (!rdap) {
                drawerEl.textContent = '⚠️ RDAP details unavailable';
                return;
            }
            drawerEl.innerHTML = `
                <div><b>NetName:</b> <span style="color:${p.accent}; font-weight:600;">${escHtml(rdap.netName)}</span></div>
                <div><b>IP Range:</b> <code style="font-family:monospace;">${escHtml(rdap.netRange)}</code></div>
                <div><b>Updated:</b> ${escHtml(rdap.updated)}</div>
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
                    if (targetLink._lsBadgeHost) updateShadowBadgeHost(targetLink._lsBadgeHost, info);
                    // Recompute Risk Score chip live now that Shodan ports & CVEs arrived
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
                        chipEl.title = nextRisk.signals.join(' · ') || 'No risks';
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

    // Mouseover / mouseout delegation supporting Shadow DOM badge hosts & transit safe-corridor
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
        cardShowTimer = setTimeout(() => showHoverCard(cx, cy, link, false), config.hoverDelay || 160);
    });

    document.addEventListener('mouseout', (e) => {
        if (isCardPinned) return;
        const badgeHost = e.target && e.target.closest ? e.target.closest('.ls-ext-badge-host') : null;
        const link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!link && !badgeHost) return;
        const sourceLink = badgeHost ? badgeHost._lsLink : link;
        const rel = e.relatedTarget;
        if (rel) {
            if (rel === overlayHost && card.style.display === 'block') return;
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
                if (!isMouseOverCard && !isCardPinned) hideHoverCard();
            }, 380);
        } else {
            hoverRequestSeq++;
        }
    });

    // ---------------------------------------------------------------------------
    // Viewport-Batched Link Scanner (Zero Layout Thrashing)
    // ---------------------------------------------------------------------------
    let scanGen = 0;

    async function processLink(link) {
        if (!config.badgeEnabled || !link || !link.isConnected) return;
        if (link.dataset.lsProcessed) return;
        const myGen = scanGen;
        link.dataset.lsProcessed = 'true';

        const isStale = () => (
            myGen !== scanGen || !config.badgeEnabled || !link.isConnected || Boolean(link._lsBadgeHost && link._lsBadgeHost.isConnected)
        );
        if (isImpureVisualLink(link)) return;

        const rawHref = getLinkHref(link);
        const resolved = resolveUrlStatic(rawHref, {
            baseHref: window.location.href,
            unwrapRedirects: config.unwrapRedirects !== false,
            stripTrackers: config.stripTrackers !== false,
            expandedUrl: link.dataset?.expandedUrl || ''
        });
        if (isStale() || !resolved || !shouldProcessTarget(resolved.finalDomain)) return;
        resolved.rawUrl = rawHref;
        sanitizeLinkElement(link, resolved);

        if (config.filterVisual) {
            const block = link.closest('.MjjYud, .g, .tF2Cxc, article');
            if (block) {
                const norm = resolved.cleanUrl || resolved.finalUrl;
                if (block._lsSeenUrls && block._lsSeenUrls.has(norm)) return;
                if (!block._lsSeenUrls) block._lsSeenUrls = new Set();
                block._lsSeenUrls.add(norm);
            }
        }

        const bgRes = await sendBg({ type: 'LS_RESOLVE_DOMAIN', domain: resolved.finalDomain, enrichCity: false });
        if (isStale()) return;
        const info = bgRes?.ok ? bgRes.info : null;
        if (!info || !info.ip) return;

        domainCache.set(resolved.finalDomain, info);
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
        document.querySelectorAll('a[href]:not([data-ls-observed])').forEach(link => {
            link.dataset.lsObserved = 'true';
            pendingLinks.add(link);
        });
        if (pendingLinks.size > 0) scheduleIdleScan();
    }

    function refreshAllBadgesInPlace() {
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
        for (const host of badgeHosts) {
            if (!host.isConnected) { badgeHosts.delete(host); continue; }
            const info = domainCache.get(host._lsDomain);
            if (info) updateShadowBadgeHost(host, info);
        }
    }

    function resetAndRescan() {
        scanGen++;
        pendingLinks.clear();
        try { linkObserver.disconnect(); } catch (e) {}
        syncBadgeStyles();
        syncOverlayStyles();
        for (const host of Array.from(badgeHosts)) {
            if (host._lsLink && host._lsLink._lsBadgeHost === host) delete host._lsLink._lsBadgeHost;
            host.remove();
        }
        badgeHosts.clear();
        // Restore any rewritten links to their original href before re-evaluating under new config
        document.querySelectorAll('a[data-ls-orig-href]').forEach(a => {
            if (typeof a.href === 'string' && a.dataset.lsOrigHref && a.dataset.lsCleanHref && a.href === a.dataset.lsCleanHref) {
                a.href = a.dataset.lsOrigHref;
            }
            delete a.dataset.lsCleanHref;
        });
        document.querySelectorAll('a[data-ls-observed], a[data-ls-processed]').forEach(a => {
            delete a.dataset.lsObserved;
            delete a.dataset.lsProcessed;
            delete a._lsBadgeHost;
        });
        document.querySelectorAll('.MjjYud, .g, .tF2Cxc, article').forEach(el => delete el._lsSeenUrls);
        scanPageLinks();
    }

    // Listen for live config updates, rescan commands & context menu copy commands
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
                // Ignore LinkScope's own clean rewrite
                if (a.dataset.lsCleanHref && currentHref === a.dataset.lsCleanHref) continue;
                if (a.dataset.lsOrigHref && currentHref === a.dataset.lsOrigHref) continue;
                if (a._lsBadgeHost) {
                    badgeHosts.delete(a._lsBadgeHost);
                    a._lsBadgeHost.remove();
                    delete a._lsBadgeHost;
                }
                delete a.dataset.lsObserved;
                delete a.dataset.lsProcessed;
                delete a.dataset.lsOrigHref;
                delete a.dataset.lsCleanHref;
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

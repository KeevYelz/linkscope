// LinkScope MV3 Content Script Source (Bundled into apps/extension/src/content.bundle.js)
// - One-Way Capability-Negotiated Mutual-DLC Sentinel (0% webpage-spoofable inbound bridges!)
// - Translator-Exclusion Shield (translate="no", notranslate, skiptranslate — immune to Immersive Translate)
// - True Shadow DOM Inline Badges (100% immune to host-page CSS via shared adoptedStyleSheets)
// - Zero-Reflow Detached Overlay Kinetic Morphing Badge (0px layout shift, 0Hz oscillation)
// - Full 400px In-Page Shadow DOM 4-Tab Studio Drawer + Edge-Docked Floating Trigger + Onboarding Tip
// - Smart Hybrid Physical PoP GeoIP Reconciliation + Shortener->Badge Live Sync + Capture-Phase JIT Sanitization
// - Zero direct network calls from content script — 100% routed through MV3 Service Worker (zero webpage CSP issues!)

import {
    escHtml,
    safeHref,
    safeAccentColor,
    isSameSiteDomain,
    isBlacklistedDomain,
    isPrivateOrLocalIp,
    checkPhishing,
    computeLinkRisk,
    getRootDomain,
    RISKY_SHODAN_PORTS,
    renderCountryFlagSvg,
    CLOUD_PROVIDER_LINKS,
    detectCloudProvider,
    resolveUrlStatic,
    getDomainWhoisUrl,
    getIpWhoisUrl,
    getShodanHostUrl,
    getVirusTotalDomainUrl,
    getWaybackUrl,
    resolveContextualUtility,
    MORPH_PRESETS,
    computeBadgeMorphPlan,
    renderMorphBadgeHtml,
    hasBadgeMorphDelta,
    buildMorphBadgeCss,
    ACCENT_SWATCHES,
    DEFAULT_EXTENSION_CONFIG,
    normalizeExtensionConfig,
    getResolvedThemePalette,
    formatCountryName
} from '../../../packages/core/src/index.js';
import {
    QUICK_LANGS,
    isRtlLang,
    detectSmartAutoLang,
    buildFullLanguageList,
    createTranslator
} from './i18n.js';

(function initLinkScopeExtensionContent() {
    'use strict';
    if (window.top !== window.self) return;
    if (!document.body) return;
    if (document.contentType && /^(?:image\/svg\+xml|(?:application|text)\/(?:(?:rss|atom)\+)?xml|(?:application|text)\/(?:[a-z0-9.+-]+\+)?json)$/i.test(document.contentType)) return;
    if (window.__LINKSCOPE_EXT_MOUNTED__) return;
    window.__LINKSCOPE_EXT_MOUNTED__ = true;

    // One-Way Capability-Negotiated Mutual-DLC Sentinel — set SYNCHRONOUSLY before any await.
    // STRICT SECURITY RULE: Extension NEVER listens to webpage-spoofable window events to invoke SW fetch/storage!
    const EXT_VERSION = '2.3.0';
    const EXT_CAPABILITIES = Object.freeze([
        'badges', 'card', 'drawer', 'i18n-196', 'jit-sanitize', 'warroom', 'offline-geoip'
    ]);
    try {
        if (document.documentElement) {
            document.documentElement.dataset.linkscopeExt = 'active';
            document.documentElement.dataset.linkscopeExtVersion = EXT_VERSION;
            document.documentElement.dataset.linkscopeExtCaps = EXT_CAPABILITIES.join(',');
        }
        window.dispatchEvent(new CustomEvent('linkscope:ext-ready', {
            detail: { version: EXT_VERSION, capabilities: Array.from(EXT_CAPABILITIES) }
        }));
    } catch (e) {}

    const LOCAL_TRIGGER_POS_KEY = 'linkscope_ext_trigger_pos_v1';
    const LOCAL_ONBOARDING_KEY = 'linkscope_ext_onboarding_dismissed_v1';

    let config = { ...DEFAULT_EXTENSION_CONFIG };
    let i18n = createTranslator('auto');
    let i18nPackCount = 196;
    let swCacheCount = 0;
    let swDbRangeCount = 406000;
    let onboardingDismissed = false;
    const t = (k) => i18n.t(k);

    const domainCache = new Map();
    const shortenerCache = new Map();
    const cityEnrichInflight = new Set();
    const badgeHosts = new Set(); // tracks mounted Shadow DOM resting badge hosts
    const reportedQueue = [];
    let reportTimer = null;

    function applyNoTranslate(el) {
        if (!el) return el;
        try {
            el.setAttribute('translate', 'no');
            el.setAttribute('data-no-translation', 'true');
            el.classList.add('notranslate', 'skiptranslate');
        } catch (e) {}
        return el;
    }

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

    function getNavLangs() {
        try {
            if (Array.isArray(navigator.languages) && navigator.languages.length) {
                return Array.from(navigator.languages);
            }
            if (navigator.language) return [navigator.language];
        } catch (e) {}
        return ['en'];
    }

    function getDocLang() {
        try {
            return document.documentElement?.lang || '';
        } catch (e) {
            return '';
        }
    }

    function applyI18nPayload(payload) {
        if (payload && typeof payload === 'object' && payload.dict) {
            if (typeof payload.packLangCount === 'number' && payload.packLangCount > 1) {
                i18nPackCount = payload.packLangCount;
            }
            i18n = createTranslator(config.lang, getNavLangs(), payload.dict, {
                customLangInput: config.customLangInput,
                docLang: getDocLang()
            });
        } else {
            i18n = createTranslator(config.lang, getNavLangs(), null, {
                customLangInput: config.customLangInput,
                docLang: getDocLang()
            });
        }
        applyOverlayDirection();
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
                navigator.clipboard.writeText(text).catch(() => {});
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

    function downloadTextFile(filename, content, mime) {
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.style.display = 'none';
        (document.body || document.documentElement).appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2500);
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
    // Shadow DOM Overlay Host for Detached Morph Pill, Hover Card, 4-Tab Studio Drawer, Trigger & Toast
    // Mounted on document.documentElement so body transform/filter/contain never shifts fixed coords
    // ---------------------------------------------------------------------------
    const overlayHost = applyNoTranslate(document.createElement('div'));
    overlayHost.id = 'linkscope-ext-overlay';
    overlayHost.style.cssText = 'position:fixed; top:0; left:0; width:0; height:0; z-index:2147483647; pointer-events:none;';
    (document.documentElement || document.body).appendChild(overlayHost);

    const overlayShadow = overlayHost.attachShadow({ mode: 'open' });
    const overlayStyle = document.createElement('style');
    const morphOverlayStyle = document.createElement('style');
    overlayShadow.appendChild(overlayStyle);
    overlayShadow.appendChild(morphOverlayStyle);

    const uiWrap = applyNoTranslate(document.createElement('div'));
    uiWrap.id = 'ls-ext-wrap';
    overlayShadow.appendChild(uiWrap);

    const toastEl = applyNoTranslate(document.createElement('div'));
    toastEl.id = 'ls-toast';
    uiWrap.appendChild(toastEl);

    // Detached Floating Morph Overlay Pill (zero reflow, 0px resting box shift, 0Hz oscillation)
    const morphOverlayPill = applyNoTranslate(document.createElement('span'));
    morphOverlayPill.id = 'ls-morph-overlay-pill';
    morphOverlayPill.className = 'ls-badge ls-morph-overlay-pill ls-morph-overlay-hidden notranslate skiptranslate';
    morphOverlayPill.style.setProperty('display', 'none', 'important');
    uiWrap.appendChild(morphOverlayPill);

    const card = applyNoTranslate(document.createElement('div'));
    card.id = 'ls-card';
    uiWrap.appendChild(card);

    const drawer = applyNoTranslate(document.createElement('div'));
    drawer.id = 'ls-drawer';
    uiWrap.appendChild(drawer);

    const triggerEl = applyNoTranslate(document.createElement('div'));
    triggerEl.id = 'ls-trigger';
    uiWrap.appendChild(triggerEl);

    function applyOverlayDirection() {
        const isRtl = Boolean(i18n.rtl);
        const dir = isRtl ? 'rtl' : 'ltr';
        const align = isRtl ? 'right' : 'left';
        card.dir = dir;
        card.style.direction = dir;
        card.style.textAlign = align;
        drawer.dir = dir;
        drawer.style.direction = dir;
        drawer.style.textAlign = align;
        uiWrap.classList.toggle('ls-rtl', isRtl);
    }

    function syncBadgeStyles(cfg = config) {
        const darkPage = isHostPageDark();
        const css = buildMorphBadgeCss(cfg, { darkPage, shadowScoped: true });
        lastBadgeCssText = css;
        if (sharedBadgeSheet && typeof sharedBadgeSheet.replaceSync === 'function') {
            sharedBadgeSheet.replaceSync(css);
        } else {
            for (const host of badgeHosts) {
                if (host._lsFallbackStyle) host._lsFallbackStyle.textContent = css;
            }
        }
        morphOverlayStyle.textContent = buildMorphBadgeCss(cfg, { darkPage, shadowScoped: false });
    }

    let toastTimer = null;
    function showToast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2500);
    }

    function syncOverlayStyles(cfg = config) {
        const p = getResolvedThemePalette(cfg, isHostPageDark());
        const cardWidths = { compact: '310px', standard: '360px', wide: '410px' };
        const cardW = cardWidths[cfg.cardDensity] || '360px';
        const isCompact = cfg.cardDensity === 'compact';
        const isWide = cfg.cardDensity === 'wide';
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
            @keyframes lsDrawerIn {
                from { opacity: 0; transform: translateX(18px); }
                to { opacity: 1; transform: translateX(0); }
            }
            @keyframes lsDrawerInRtl {
                from { opacity: 0; transform: translateX(-18px); }
                to { opacity: 1; transform: translateX(0); }
            }
            .ls-flag-svg {
                display: inline-block; width: 16px; height: 11px; min-width: 16px; min-height: 11px;
                border-radius: 2px; overflow: hidden; flex: 0 0 auto; vertical-align: middle;
                box-shadow: 0 0 0 0.5px rgba(128,128,128,0.28), 0 1px 2px rgba(0,0,0,0.16);
            }
            .ls-flag-svg.ls-flag-sm { width: 15px; height: 10px; min-width: 15px; min-height: 10px; }
            #ls-card .ls-flag-svg.ls-flag-lg {
                width: 22px; height: 15px; min-width: 22px; min-height: 15px;
                border-radius: 2.5px;
                box-shadow: 0 0 0 0.5px rgba(128,128,128,0.32), 0 2px 5px rgba(0,0,0,0.22);
            }
            #ls-card {
                pointer-events: auto; position: fixed; z-index: 2147483646;
                background: ${p.bg}; backdrop-filter: blur(16px); color: ${p.fg};
                border: 1px solid ${p.border}; border-radius: 14px; box-shadow: ${p.cardShadow};
                font-size: 12px; font-variant-numeric: tabular-nums;
                padding: ${isCompact ? '12px 13px' : '14px 16px'}; width: ${cardW}; max-width: calc(100vw - 24px);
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
                background: ${p.bgSub}; border: 1px solid ${p.border}; border-inline-start: 3px solid ${p.accent};
                border-radius: 8px; padding: 6px 10px; margin-bottom: 8px; font-size: 11px;
                display: flex; flex-wrap: wrap; align-items: center; gap: 5px; word-break: break-all;
                direction: ltr; unicode-bidi: isolate;
            }
            #ls-card code { direction: ltr; unicode-bidi: isolate; }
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
                margin-inline-start: auto;
            }
            .ls-cve-danger { background: ${cveDangerBg}; border: 1px solid #ef4444; color: ${cveDangerFg}; }
            .ls-cve-safe { background: ${cveSafeBg}; border: 1px solid rgba(16, 185, 129, 0.45); color: ${cveSafeFg}; }
            .ls-risk-chip {
                display: inline-flex; align-items: center; gap: 3px; padding: 1px 6px;
                border-radius: 99px; font-size: 10px; font-weight: 700; white-space: nowrap;
            }
            .ls-offline-pill {
                display: inline-flex; align-items: center; gap: 3px; padding: 1px 6px;
                border-radius: 99px; font-size: 10px; font-weight: 600; white-space: nowrap;
                background: rgba(16, 185, 129, 0.14); color: ${cveSafeFg}; border: 1px solid rgba(16, 185, 129, 0.3);
            }
            .ls-ping-pill {
                font-size: 10.5px; font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums;
            }
            .ls-btn {
                background: ${p.bgSub}; border: 1px solid ${p.border}; color: ${p.fg};
                text-decoration: none; padding: ${isCompact ? '5px 4px' : '5.5px 7px'};
                border-radius: 6px; font-size: ${isCompact ? '10.3px' : '11px'}; font-weight: 500;
                cursor: pointer; transition: filter 0.14s ease, border-color 0.14s ease, background 0.14s ease;
                display: inline-flex; align-items: center; justify-content: center; gap: 4px;
                min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
            }
            .ls-btn:hover { border-color: ${p.accent}; filter: brightness(1.08); }
            .ls-btn-primary { background: ${p.accent}; border-color: ${p.accent}; color: #ffffff !important; font-weight: 600; }
            .ls-btn-direct { background: #059669; border-color: #10b981; color: #ffffff !important; font-weight: 600; }
            .ls-btn-danger:hover { border-color: #ef4444; color: #f87171; }
            .ls-actions-primary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; margin-top: 6px; }
            .ls-actions-osint { display: grid; grid-template-columns: ${isWide ? 'repeat(4, minmax(0, 1fr))' : 'repeat(2, minmax(0, 1fr))'}; gap: 5px; margin-top: 5px; }
            .ls-actions-copy { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; margin-top: 5px; }
            .ls-actions-hero { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; margin-top: 5px; }
            .ls-domain-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 3px; font-size: 11.5px; }
            .ls-domain-left { min-width: 0; word-break: break-word; }
            .ls-ssl-pill { white-space: nowrap; flex-shrink: 0; font-size: 10.5px; font-weight: 600; }
            .ls-context-bar {
                display: flex; align-items: center; justify-content: space-between; gap: 6px;
                margin-top: 7px; padding: 5.5px 8px; border-radius: 6px;
                background: ${p.bgSub}; border: 1px dashed ${p.border}; color: ${p.fgMuted};
                font-size: 10.5px; text-decoration: none; transition: border-color 0.15s ease, color 0.15s ease;
            }
            .ls-context-bar:hover { border-color: ${p.accent}; color: ${p.fg}; }

            /* ---- In-Page Shadow DOM 4-Tab Studio Drawer (400px) ---- */
            #ls-drawer {
                pointer-events: auto; position: fixed; top: 0; right: 0; bottom: 0;
                width: 400px; max-width: 100vw;
                background: ${p.bg}; color: ${p.fg}; backdrop-filter: blur(20px);
                border-left: 1px solid ${p.border}; box-shadow: -12px 0 36px rgba(0,0,0,0.38);
                z-index: 2147483647; display: none; flex-direction: column;
                font-size: 12px; font-variant-numeric: tabular-nums;
                animation: lsDrawerIn 160ms cubic-bezier(0.16, 1, 0.3, 1);
            }
            #ls-ext-wrap.ls-rtl #ls-drawer {
                right: auto; left: 0; border-left: none; border-right: 1px solid ${p.border};
                box-shadow: 12px 0 36px rgba(0,0,0,0.38);
                animation: lsDrawerInRtl 160ms cubic-bezier(0.16, 1, 0.3, 1);
            }
            .ls-drawer-header {
                display: flex; justify-content: space-between; align-items: center; gap: 8px;
                padding: 12px 16px; border-bottom: 1px solid ${p.border};
            }
            .ls-drawer-title-wrap { display: flex; align-items: center; gap: 8px; min-width: 0; }
            .ls-drawer-badge {
                font-size: 9.8px; font-weight: 700; padding: 1.5px 6px; border-radius: 99px;
                background: rgba(16, 185, 129, 0.14); color: ${cveSafeFg}; border: 1px solid rgba(16, 185, 129, 0.3);
                white-space: nowrap; direction: ltr; unicode-bidi: isolate;
            }
            .ls-onboard-card {
                margin: 8px 14px 2px; padding: 9px 11px; border-radius: 9px;
                background: linear-gradient(135deg, ${p.accent}18, ${p.bgSub});
                border: 1px solid ${p.accent}55; font-size: 11px; line-height: 1.45;
            }
            .ls-onboard-head {
                display: flex; align-items: center; justify-content: space-between; gap: 6px;
                font-weight: 700; color: ${p.accent}; margin-bottom: 5px; font-size: 11.2px;
            }
            .ls-onboard-list { margin: 0; padding-inline-start: 16px; display: flex; flex-direction: column; gap: 3px; color: ${p.fg}; }
            .ls-onboard-dismiss {
                margin-top: 7px; padding: 3px 9px; border-radius: 6px; border: 1px solid ${p.accent};
                background: ${p.accent}; color: #fff; font-size: 10.5px; font-weight: 600; cursor: pointer;
            }
            .ls-tabs {
                display: grid; grid-template-columns: repeat(4, 1fr);
                background: ${p.bgSub}; border: 1px solid ${p.border};
                padding: 3px; margin: 9px 14px 4px; border-radius: 9px; gap: 3px;
            }
            .ls-tab-btn {
                border: none; background: transparent; color: ${p.fgMuted};
                padding: 5.5px 4px; border-radius: 6px; font-size: 11px; font-weight: 600;
                cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
                transition: background 0.1s ease, color 0.1s ease;
            }
            .ls-tab-btn.active { background: ${p.accent}; color: #ffffff; box-shadow: 0 2px 6px rgba(0,0,0,0.2); }
            .ls-tab-panel { display: none; padding: 8px 16px 14px; flex: 1; overflow-y: auto; }
            .ls-tab-panel.active { display: block; }
            .ls-tab-panel::-webkit-scrollbar { width: 6px; }
            .ls-tab-panel::-webkit-scrollbar-thumb { background: rgba(148,163,184,0.28); border-radius: 99px; }
            .ls-sec-title {
                font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
                color: ${p.accent}; margin: 11px 0 6px;
            }
            .ls-sec-title:first-child { margin-top: 2px; }
            .ls-field { margin-bottom: 9px; }
            .ls-two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
            .ls-label { display: block; font-weight: 600; margin-bottom: 4px; font-size: 11.2px; color: ${p.fg}; }
            .ls-label-accent { color: ${p.accent}; }
            .ls-label-muted { color: ${p.fgMuted}; font-size: 10.8px; }
            .ls-input, .ls-select, .ls-textarea {
                width: 100%; padding: 6px 8px; border-radius: 7px; border: 1px solid ${p.border};
                background: ${p.bgInput}; color: ${p.fg}; font-size: 11.5px; outline: none;
            }
            .ls-textarea { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; resize: vertical; }
            .ls-input:focus, .ls-select:focus, .ls-textarea:focus { border-color: ${p.accent}; }
            .ls-chip-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; margin-bottom: 8px; }
            .ls-chip {
                display: flex; align-items: center; gap: 4.5px; padding: 4.5px 6px; border-radius: 6px;
                border: 1px solid ${p.border}; background: ${p.bgSub}; font-size: 10.8px;
                cursor: pointer; user-select: none; min-width: 0;
            }
            .ls-chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
            .ls-chip input { margin: 0; accent-color: ${p.accent}; flex-shrink: 0; }
            .ls-check-row {
                display: flex; align-items: flex-start; gap: 7px; padding: 4.5px 7px; margin-bottom: 5px;
                border-radius: 7px; border: 1px solid ${p.border}; background: ${p.bgSub};
                cursor: pointer; font-size: 11.3px; line-height: 1.38;
            }
            .ls-check-row input { margin-top: 2px; accent-color: ${p.accent}; flex-shrink: 0; }
            .ls-range-row { display: flex; align-items: center; gap: 8px; }
            .ls-range-row input[type="range"] { flex: 1; accent-color: ${p.accent}; }
            .ls-swatch-row { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
            .ls-swatch {
                width: 22px; height: 22px; border-radius: 50%; cursor: pointer;
                border: 2px solid transparent; transition: transform 0.14s ease;
            }
            .ls-swatch.active { border-color: ${p.fg}; transform: scale(1.14); }
            .ls-stage-box {
                background: ${p.bgSub}; border: 1px solid ${p.border}; border-radius: 9px;
                padding: 8px 10px; margin-bottom: 9px;
            }
            .ls-stage-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 6px; }
            .ls-stage-lbl { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: ${p.accent}; }
            .ls-stage-toggle {
                background: ${p.bgInput}; color: ${p.fg}; border: 1px solid ${p.border}; border-radius: 6px;
                padding: 2px 8px; font-size: 10.2px; font-weight: 600; cursor: pointer;
            }
            .ls-stage-toggle:hover, .ls-stage-toggle.active { border-color: ${p.accent}; color: ${p.accent}; }
            .ls-stage-canvas {
                display: flex; align-items: center; flex-wrap: nowrap; gap: 6px; height: 34px;
                padding: 0 9px; border-radius: 7px; background: ${p.bgInput}; border: 1px dashed ${p.border};
                overflow-x: auto; overflow-y: hidden; scrollbar-width: none;
            }
            .ls-stage-canvas::-webkit-scrollbar { display: none; }
            .ls-mock-link { color: ${isLight ? '#2563eb' : '#60a5fa'}; text-decoration: underline; font-size: 11.5px; font-weight: 500; flex-shrink: 0; }
            .ls-quick-langs { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 7px; }
            .ls-ql-btn {
                display: inline-flex; align-items: center; gap: 5px; padding: 3.5px 7.5px; border-radius: 6px;
                border: 1px solid ${p.border}; background: ${p.bgSub}; color: ${p.fg};
                font-size: 10.8px; font-weight: 500; cursor: pointer; transition: all 0.14s ease;
            }
            .ls-ql-btn:hover, .ls-ql-btn.active { border-color: ${p.accent}; background: ${p.accent}; color: #fff; }
            .ls-preview-box {
                background: ${p.bgSub}; border: 1px dashed ${p.border}; border-radius: 8px;
                padding: 7px 10px; margin: 7px 0; font-size: 11px;
            }
            .ls-lang-preview-row { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; }
            .ls-lang-sample { display: inline-flex; align-items: center; gap: 4px; }
            .ls-preset-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; margin-bottom: 8px; }
            .ls-preset-btn.active { border-color: ${p.accent}; background: ${p.accent}22; box-shadow: 0 0 0 1px ${p.accent}; }
            .ls-metrics-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; margin-bottom: 8px; }
            .ls-metric-tile {
                background: ${p.bgSub}; border: 1px solid ${p.border}; border-radius: 7px;
                padding: 5px 6px; text-align: center;
            }
            .ls-metric-val { font-size: 12px; font-weight: 700; color: ${p.accent}; direction: ltr; unicode-bidi: isolate; }
            .ls-metric-lbl { font-size: 9.5px; color: ${p.fgMuted}; margin-top: 1px; }
            .ls-ltr-iso { direction: ltr; unicode-bidi: isolate; }
            .ls-import-panel {
                display: none; background: ${p.bgSub}; border: 1px solid ${p.accent};
                border-radius: 8px; padding: 9px; margin-top: 8px;
            }
            .ls-import-panel.open { display: block; }
            .ls-drawer-footer {
                padding: 10px 16px; border-top: 1px solid ${p.border}; display: flex; gap: 8px;
            }

            /* ---- Draggable Floating Studio Trigger (dock default) ---- */
            #ls-trigger {
                pointer-events: auto; position: fixed; z-index: 2147483645;
                background: ${p.bg}; color: ${p.fg}; border: 1px solid ${p.border};
                box-shadow: 0 4px 16px rgba(0,0,0,0.3); backdrop-filter: blur(10px);
                cursor: pointer; user-select: none; white-space: nowrap;
                display: flex; align-items: center; gap: 5px;
                font-size: 11.5px; font-weight: 600; opacity: 0.86;
                transition: opacity 0.18s ease, transform 0.18s ease, border-color 0.18s ease;
            }
            #ls-trigger:hover { opacity: 1; border-color: ${p.accent}; }
            #ls-trigger.style-pill { padding: 6px 11px; border-radius: 99px; cursor: move; }
            #ls-trigger.style-dot { width: 32px; height: 32px; border-radius: 50%; justify-content: center; padding: 0; cursor: move; }
            #ls-trigger.style-dock {
                right: 0 !important; left: auto !important; bottom: 28px !important; top: auto !important;
                padding: 6px 8px 6px 9px; border-radius: 10px 0 0 10px; border-right: none;
                transform: translateX(52%);
            }
            #ls-trigger.style-dock:hover { transform: translateX(0); }
            #ls-ext-wrap.ls-rtl #ls-trigger.style-dock {
                left: 0 !important; right: auto !important;
                padding: 6px 9px 6px 8px; border-radius: 0 10px 10px 0; border-left: none; border-right: 1px solid ${p.border};
                transform: translateX(-52%);
            }
            #ls-ext-wrap.ls-rtl #ls-trigger.style-dock:hover { transform: translateX(0); }
            #ls-trigger.style-hidden { display: none !important; }

            #ls-toast {
                pointer-events: none; position: fixed; bottom: 24px; right: 24px; z-index: 2147483647;
                background: ${p.bg}; color: ${p.fg}; border: 1px solid ${p.accent};
                padding: 8px 14px; border-radius: 8px; font-size: 12px; font-weight: 500;
                box-shadow: 0 8px 24px rgba(0,0,0,0.35); opacity: 0; transform: translateY(8px);
                transition: opacity 0.2s ease, transform 0.2s ease;
            }
            #ls-toast.show { opacity: 1; transform: translateY(0); }
            #ls-ext-wrap .immersive-translate-target-wrapper,
            #ls-ext-wrap .immersive-translate-target-inner,
            #ls-ext-wrap [class*="immersive-translate"],
            #ls-ext-wrap [data-immersive-translate-translation-element-mark],
            #ls-ext-wrap [class*="kiss-translator"] { display: none !important; }
        `;
    }

    // ---------------------------------------------------------------------------
    // Link Sanitization (Capture-Phase JIT + rwt() strip + Direct Guard) & Telemetry
    // ---------------------------------------------------------------------------
    function restoreOriginalLinkHref(linkEl) {
        if (!linkEl || !linkEl.dataset) return;
        if (linkEl.dataset.lsExtOrigHref && typeof linkEl.href === 'string' && linkEl.dataset.lsExtCleanHref && linkEl.href === linkEl.dataset.lsExtCleanHref) {
            linkEl.href = linkEl.dataset.lsExtOrigHref;
        }
        delete linkEl.dataset.lsExtCleanHref;
    }

    function sanitizeLinkElement(linkEl, resolved) {
        if (!linkEl) return null;
        if (!linkEl.dataset) linkEl.dataset = {};
        const orig = getLinkHref(linkEl);
        if (!linkEl.dataset.lsExtOrigHref && orig) linkEl.dataset.lsExtOrigHref = orig;

        if (!config.rewriteLinks) {
            restoreOriginalLinkHref(linkEl);
            return resolved;
        }

        const shouldRewrite = Boolean(resolved && ((config.unwrapRedirects && resolved.isRedirect) || resolved.strippedCount > 0));
        if (shouldRewrite && resolved.finalUrl && /^https?:\/\//i.test(resolved.finalUrl) && typeof linkEl.href === 'string') {
            linkEl.dataset.lsExtCleanHref = resolved.finalUrl;
            linkEl.href = resolved.finalUrl;
        } else if (!shouldRewrite) {
            restoreOriginalLinkHref(linkEl);
        }

        if (resolved && typeof linkEl.hasAttribute === 'function') {
            if (linkEl.hasAttribute('ping')) linkEl.removeAttribute('ping');
            if (linkEl.hasAttribute('data-jsarwt')) linkEl.removeAttribute('data-jsarwt');
            const omd = linkEl.getAttribute('onmousedown');
            if (omd && /\brwt\s*\(/i.test(omd)) linkEl.removeAttribute('onmousedown');
        }

        if (shouldRewrite && !linkEl.dataset.lsExtDirectGuard && typeof linkEl.addEventListener === 'function') {
            linkEl.dataset.lsExtDirectGuard = 'true';
            linkEl.addEventListener('mousedown', () => {
                getLinkHref(linkEl);
                if (config.rewriteLinks && linkEl.dataset.lsExtCleanHref) {
                    linkEl.href = linkEl.dataset.lsExtCleanHref;
                }
            }, true);
        }
        return resolved;
    }

    function resolveLinkStaticFromEl(linkEl) {
        const rawHref = getLinkHref(linkEl);
        if (!rawHref) return null;
        const resolved = resolveUrlStatic(rawHref, {
            baseHref: window.location.href,
            unwrapRedirects: config.unwrapRedirects !== false,
            stripTrackers: config.stripTrackers !== false,
            expandedUrl: linkEl?.dataset?.expandedUrl || linkEl?.dataset?.fullUrl || '',
            pingAttr: typeof linkEl?.getAttribute === 'function' ? (linkEl.getAttribute('ping') || '') : '',
            pageHost: window.location.hostname || ''
        });
        if (resolved) resolved.rawUrl = rawHref;
        return resolved;
    }

    function sanitizeLinkSync(linkEl) {
        const resolved = resolveLinkStaticFromEl(linkEl);
        if (!resolved) return null;
        if (!shouldProcessTarget(resolved.finalDomain)) {
            restoreOriginalLinkHref(linkEl);
            return null;
        }
        return sanitizeLinkElement(linkEl, resolved);
    }

    // Capture-phase Just-In-Time (JIT) sanitization so clicks/middle-clicks/right-clicks are ALWAYS clean
    function handleJustInTimeLinkInteraction(e) {
        const link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!link || !link.href) return;
        getLinkHref(link);
        if (!link.dataset || !link.dataset.lsExtCleanHref) {
            sanitizeLinkSync(link);
        } else if (config.rewriteLinks) {
            link.href = link.dataset.lsExtCleanHref;
        }
    }
    document.addEventListener('mousedown', handleJustInTimeLinkInteraction, true);
    document.addEventListener('auxclick', handleJustInTimeLinkInteraction, true);
    document.addEventListener('contextmenu', handleJustInTimeLinkInteraction, true);

    function queueIntelReport(resolved, info) {
        if (!resolved || !info) return;
        const cleanUrl = resolved.cleanUrl || resolved.finalUrl;
        const enCountry = info.rawCountry || formatCountryName(info.code, '', { lang: 'en', nameFormat: 'en' });
        reportedQueue.push({
            rawUrl: resolved.rawUrl || cleanUrl,
            finalUrl: resolved.finalUrl,
            cleanUrl,
            finalDom: resolved.finalDomain,
            rootDom: info.rootDomain,
            ip: info.ip || '',
            code: (info.code || '').toUpperCase(),
            country: enCountry,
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
    // Smart Hybrid Physical PoP GeoIP & Domain-Wide Badge Broadcast
    // ---------------------------------------------------------------------------
    const CITY_RETRY_COOLDOWN_MS = 5 * 60 * 1000;

    function mergeDomainCacheEntry(domain, incoming) {
        if (!domain || !incoming || !incoming.ip) return incoming;
        const cleanDom = String(domain).trim().toLowerCase();
        const prev = domainCache.get(cleanDom);
        const merged = { ...incoming };
        if (prev) {
            const sameCountry = !merged.code || !prev.code || String(merged.code).toLowerCase() === String(prev.code).toLowerCase();
            // Only inherit prev city/rawCountry when country code matches (NEVER glue old country's city to a reconciled PoP!)
            if (sameCountry) {
                if ((!merged.city || merged.city === '-') && prev.city && prev.city !== '-') {
                    merged.city = prev.city;
                    if (prev.geoSource && prev.geoSource.includes('+city')) merged.geoSource = prev.geoSource;
                }
                if (!merged.rawCountry && prev.rawCountry) merged.rawCountry = prev.rawCountry;
            }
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
                if (activeMorphHost === host && isMorphOverlayVisible()) {
                    // Keep resting inline badge frozen (0.0px layout shift) while actively hovered;
                    // immediately show reconciled country/city inside the detached overlay pill, then sync resting pill on close.
                    host._lsPendingEnrichInfo = merged;
                    refreshActiveMorphOverlayContent(host, merged);
                } else {
                    host._lsPendingEnrichInfo = null;
                    updateShadowBadgeHost(host, merged);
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

        morphOverlayPill.className = 'ls-badge ls-morph-overlay-pill notranslate skiptranslate';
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
            void morphOverlayPill.offsetWidth;
            morphOverlayPill.classList.add('ls-morphed');
            syncMorphOverlayPosition();
            morphClampTimer = setTimeout(syncMorphOverlayPosition, 220);
        }
    }

    function closeMorphOverlay(immediate = false) {
        clearTimeout(morphCollapseTimer);
        clearTimeout(morphClampTimer);
        morphPinnedClick = false;
        isMouseOverMorphOverlay = false;
        if (!activeMorphHost && !isMorphOverlayVisible()) return;
        const closingHost = activeMorphHost;
        activeMorphHost = null;
        if (closingHost) {
            closingHost._lsClickExpanded = false;
            if (closingHost._lsPendingEnrichInfo && closingHost.isConnected) {
                const pendingInfo = closingHost._lsPendingEnrichInfo;
                closingHost._lsPendingEnrichInfo = null;
                updateShadowBadgeHost(closingHost, pendingInfo);
            }
        }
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
        badgeEl.className = 'ls-badge notranslate skiptranslate';
        badgeEl.setAttribute('translate', 'no');
        badgeEl.setAttribute('data-no-translation', 'true');
        if (host._lsIsRedirect) badgeEl.classList.add('ls-redirected');
        if (info.isPhish) badgeEl.classList.add('ls-phishing');
        badgeEl.dataset.morphTrigger = plan.trigger;
        badgeEl.dataset.morphStyle = plan.style;
        badgeEl.dataset.geoSource = info.geoSource || '';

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
        const host = applyNoTranslate(document.createElement('span'));
        host.className = 'ls-ext-badge-host notranslate skiptranslate';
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

        const badgeEl = applyNoTranslate(document.createElement('span'));
        badgeEl.className = 'ls-badge notranslate skiptranslate';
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

    function insertBadgeHostForLink(link, host) {
        const heading = link.querySelector('h1, h2, h3, h4');
        if (heading) {
            if (config.badgePosition === 'before') heading.prepend(host);
            else heading.appendChild(host);
        } else {
            // Google flipped container parity (scaleY(-1) compensation)
            const parentEl = link.parentElement;
            const needFlip = Boolean(
                parentEl &&
                window.location.hostname.includes('google.') &&
                (window.getComputedStyle(parentEl).transform || '').includes('-1')
            );
            if (needFlip) {
                host.style.setProperty('transform', 'scaleY(-1)', 'important');
            }
            if (config.badgePosition === 'before') link.before(host);
            else link.after(host);
        }
    }

    function isEditableTarget(e) {
        const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
        for (const node of path) {
            if (!node || typeof node !== 'object') continue;
            const tag = node.tagName ? String(node.tagName).toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
            if (node.isContentEditable) return true;
            if (typeof node.getAttribute === 'function') {
                const ce = node.getAttribute('contenteditable');
                if (ce !== null && ce !== 'false') return true;
            }
        }
        return false;
    }

    // Alt-key quick peek, Esc dismissal & Alt+S Studio Toggle (strictly ignored in editable fields!)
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
            if (drawer.style.display === 'flex') closeSettingsDrawer(true);
        }
        if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey && (e.key === 's' || e.key === 'S' || e.code === 'KeyS')) {
            if (isEditableTarget(e)) return;
            e.preventDefault();
            if (drawer.style.display === 'flex') closeSettingsDrawer(true);
            else openSettingsDrawer();
        }
    });
    document.addEventListener('keyup', (e) => {
        if (e.key === 'Alt') collapseAltHoverOverlay();
    });
    window.addEventListener('blur', collapseAltHoverOverlay);

    // ---------------------------------------------------------------------------
    // Hover Intelligence Card (Full Parity + Shortener->Badge Live Sync + RTL)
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
        const cardH = card.offsetHeight || 300;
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
            ? `<a href="${safeHref(getShodanHostUrl(ip))}" target="_blank" rel="noopener" class="ls-cve-badge ls-cve-danger" title="${vulns.slice(0, 6).map(escHtml).join(', ')}">🚨 ${vulns.length} CVE${vulns.length > 1 ? 's' : ''} ↗</a>`
            : `<span class="ls-cve-badge ls-cve-safe">✅ ${escHtml(t('shodanZeroCves'))}</span>`;
        return `<span style="font-weight:600;">📡 ${escHtml(t('shodanPortsLabel'))}:</span> ${portPills}${morePorts}${cveBadge}`;
    }

    async function showHoverCard(clientX, clientY, targetLink, forcePin = false) {
        if (config.hoverMode === 'disabled' && !forcePin) return;
        if (isCardPinned && isMouseOverCard && !forcePin) return;

        const mySeq = ++hoverRequestSeq;
        const rawHref = getLinkHref(targetLink);
        let resolved = resolveLinkStaticFromEl(targetLink);
        if (!resolved) return;

        if (resolved.unprobedShortener && config.probeShorteners !== false) {
            const cachedShort = shortenerCache.get(rawHref);
            if (cachedShort) {
                resolved = { ...cachedShort, rawUrl: rawHref };
            } else {
                const probedRes = await sendBg({ type: 'LS_PROBE_SHORTENER', url: rawHref });
                if (mySeq !== hoverRequestSeq) return;
                if (probedRes?.ok && probedRes.resolved) {
                    resolved = { ...probedRes.resolved, rawUrl: rawHref };
                    if (!resolved.unprobedShortener) shortenerCache.set(rawHref, resolved);
                }
            }
        }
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
        applyOverlayDirection();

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
        const rawInfo = bgRes?.ok ? bgRes.info : null;
        if (!rawInfo || !rawInfo.ip) {
            card.innerHTML = `<div style="color:#f87171;">❌ ${escHtml(t('resolveFailed'))}: ${escHtml(resolved.finalDomain)}</div>`;
            return;
        }
        const info = mergeDomainCacheEntry(resolved.finalDomain, rawInfo);
        const targetCleanUrl = resolved.cleanUrl || resolved.finalUrl;
        const isHttpTarget = /^http:\/\//i.test(targetCleanUrl);

        // BUG FIX #2: Shortener Hover -> Inline Badge Live Sync!
        if (targetLink._lsBadgeHost && targetLink._lsBadgeHost.isConnected) {
            const bh = targetLink._lsBadgeHost;
            bh._lsDomain = resolved.finalDomain;
            bh.setAttribute('data-ls-domain', resolved.finalDomain);
            bh._lsIsRedirect = Boolean(resolved.isRedirect);
            bh._lsIsHttp = isHttpTarget;
            if (activeMorphHost === bh && isMorphOverlayVisible()) {
                bh._lsPendingEnrichInfo = info;
                refreshActiveMorphOverlayContent(bh, info);
            } else {
                bh._lsPendingEnrichInfo = null;
                updateShadowBadgeHost(bh, info, { isHttp: isHttpTarget });
            }
        }
        applyEnrichedDomainInfo(resolved.finalDomain, info);
        queueIntelReport(resolved, info);

        const p = getResolvedThemePalette(config, isHostPageDark());
        const countryDisplay = formatBadgeCountry(info.code, info.rawCountry);
        const flagHtml = renderCountryFlagSvg(info.code, { width: 22, height: 15, className: 'ls-flag-svg ls-flag-lg' });

        const risk = computeLinkRisk({
            domain: resolved.finalDomain,
            url: targetCleanUrl,
            isPhish: info.isPhish,
            detectPhishing: config.detectPhishing !== false,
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

        const hasPing = typeof info.ping === 'number' && info.ping >= 0;
        const pingColor = !hasPing ? p.fgMuted : (info.ping < 80 ? (p.scheme === 'light' ? '#047857' : '#10b981') : (info.ping < 180 ? (p.scheme === 'light' ? '#b45309' : '#f59e0b') : '#ef4444'));
        const pingHtml = hasPing
            ? `<span class="ls-ping-pill" style="color:${pingColor};" title="${escHtml(t('ping'))}: ${escHtml(info.ping)}ms">⚡ ${escHtml(info.ping)}ms</span>`
            : '';

        const cloudUrl = info.provider ? (CLOUD_PROVIDER_LINKS[info.provider.name] || '') : '';
        const cloudBadge = info.provider
            ? (cloudUrl
                ? `<a href="${safeHref(cloudUrl)}" target="_blank" rel="noopener" title="${escHtml(t('cloudTip'))}" style="background:${p.bgSub}; color:${p.fg}; text-decoration:none; border:1px solid ${p.border}; padding:1px 6px; border-radius:4px; font-size:10px; margin-inline-start:6px; display:inline-flex; align-items:center; gap:3px;">${escHtml(info.provider.icon)} ${escHtml(info.provider.name)} ↗</a>`
                : `<span style="background:${p.bgSub}; color:${p.fg}; border:1px solid ${p.border}; padding:1px 6px; border-radius:4px; font-size:10px; margin-inline-start:6px; display:inline-flex; align-items:center; gap:3px;">${escHtml(info.provider.icon)} ${escHtml(info.provider.name)}</span>`)
            : '';

        const vtUrl = getVirusTotalDomainUrl(resolved.finalDomain);
        const phishBanner = info.isPhish
            ? `<a href="${safeHref(vtUrl)}" target="_blank" rel="noopener" style="display:block; text-decoration:none; background:#dc2626; color:#fff; padding:5px 8px; border-radius:6px; font-weight:600; margin-bottom:8px; font-size:11px;">${escHtml(t('phishingAlert'))} ↗</a>`
            : '';

        const isHttps = /^https:\/\//i.test(targetCleanUrl);
        const sslBadge = isHttps
            ? `<span class="ls-ssl-pill" style="color:#10b981;">🔒 HTTPS</span>`
            : `<a href="${safeHref('https://www.ssllabs.com/ssltest/analyze.html?d=' + encodeURIComponent(resolved.finalDomain))}" target="_blank" rel="noopener" title="${escHtml(t('encryptTip'))}" class="ls-ssl-pill" style="color:#ef4444; text-decoration:underline dotted;">🔓 HTTP ⚠️</a>`;

        const utility = resolveContextualUtility(info, resolved, i18n.locale, t);

        let hopChainHtml = '';
        if (config.cardShowHops && (resolved.isRedirect || resolved.strippedCount > 0)) {
            const hopsStr = (resolved.hops && resolved.hops.length > 1)
                ? resolved.hops.map((h, i) => i === resolved.hops.length - 1 ? `<b style="color:${p.accent};">${escHtml(h)}</b>` : `<span style="opacity:0.75;">${escHtml(h)}</span>`).join(` <span style="color:${p.accent};">➔</span> `)
                : `<b style="color:${p.accent};">${escHtml(resolved.finalDomain)}</b>`;
            const trackerTag = resolved.strippedCount > 0
                ? `<span style="font-size:10px; color:#10b981; margin-inline-start:auto; font-weight:600;">🧹 ${escHtml(t('trackersRemoved'))} (${resolved.strippedCount})</span>`
                : `<span style="font-size:10px; color:#10b981; margin-inline-start:auto;">[${escHtml(t('redirectUnwrapped'))}]</span>`;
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
                <a href="${safeHref(utility.btnUrl)}" target="_blank" rel="noopener" class="ls-btn ls-btn-primary" title="${escHtml(info.rootDomain)}">${escHtml(utility.btnLabel)}</a>
            </div>
            <div class="ls-actions-osint">
                <button id="ls-rdap-btn" class="ls-btn">${escHtml(t('rdapBtn'))}</button>
                <a href="${safeHref(vtUrl)}" target="_blank" rel="noopener" class="ls-btn">🛡️ ${escHtml(t('vtBtn'))}</a>
                <a href="${safeHref(getShodanHostUrl(info.ip))}" target="_blank" rel="noopener" class="ls-btn">📡 ${escHtml(t('shodanBtn'))}</a>
                <a href="${safeHref(getWaybackUrl(targetCleanUrl))}" target="_blank" rel="noopener" class="ls-btn">🏛️ ${escHtml(t('waybackBtn'))}</a>
            </div>
            <div class="ls-actions-copy">
                <button id="ls-copy-clean" class="ls-btn">📋 ${escHtml(t('copyClean'))}</button>
                <button id="ls-copy-ip" class="ls-btn">📋 ${escHtml(t('copyIp'))}</button>
                <button id="ls-copy-md" class="ls-btn">📝 ${escHtml(t('copyMarkdown'))}</button>
            </div>
            <div class="ls-actions-hero">
                <button id="ls-open-warroom" class="ls-btn ls-btn-primary">${escHtml(t('warRoomBtn'))}</button>
                <a href="${safeHref(resolved.finalUrl)}" target="_blank" rel="noopener" class="ls-btn ls-btn-direct">${escHtml(t('directBtn'))}</a>
            </div>
        ` : '';

        const contextBarHtml = config.cardShowTips !== false ? `
            <a href="${safeHref(utility.barUrl)}" target="_blank" rel="noopener" class="ls-context-bar">
                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(utility.barIcon)} ${escHtml(utility.barText)}</span>
            </a>
        ` : '';

        card.innerHTML = `
            ${phishBanner}
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid ${p.border}; padding-bottom:8px; margin-bottom:9px; gap:6px;">
                <span style="font-weight:700; font-size:13px; display:inline-flex; align-items:center; gap:7px; min-width:0;">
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
            <div style="font-size:11px; margin-bottom:3px; display:flex; align-items:center; flex-wrap:wrap; gap:6px;">
                <span><b>${escHtml(t('ip'))}:</b> <code style="background:${p.bgSub}; padding:1px 5px; border-radius:4px; font-family:monospace;">${escHtml(info.ip)}</code></span>
                <span style="color:${p.fgMuted};">(${escHtml(t('city'))}: ${escHtml(info.city || '-')})</span>
                ${pingHtml}
            </div>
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
        card.querySelector('#ls-copy-md')?.addEventListener('click', async () => {
            const mdRes = await sendBg({
                type: 'LS_BUILD_REPORT',
                format: 'markdown-card',
                info,
                resolved,
                shodan: latestShodan,
                lang: i18n.locale
            });
            if (mdRes?.ok && mdRes.content) {
                copyText(mdRes.content);
                showToast(`📝 ${t('markdownCopied')}`);
            }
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
                        detectPhishing: config.detectPhishing !== false,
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
    // In-Page Shadow DOM 4-Tab Studio Drawer (Staged Draft Preview + Esc Revert + Full-DOM Exports)
    // ---------------------------------------------------------------------------
    let activeStudioTab = 'general';
    let draftConfig = null;
    let draftDirty = false;
    const pendingStudioSaveIds = new Set();
    let studioSaveSeq = 0;
    let pendingSelectedLang = 'auto';
    let studioPreviewForcedMorphed = false;
    let studioPreviewHover = false;
    let studioPreviewCollapseTimer = null;

    const SAMPLE_PREVIEW_INFO = {
        code: 'us',
        rawCountry: 'United States',
        city: 'San Francisco',
        ip: '104.21.41.121',
        provider: { name: 'Cloudflare', icon: '🟧' },
        ping: 14,
        isPhish: false,
        shodan: { ports: [80, 443], vulns: [] }
    };

    function collectFullDomLinkRows() {
        const items = [];
        const seen = new Set();
        document.querySelectorAll('a[href]').forEach((a) => {
            const raw = getLinkHref(a);
            if (!raw || !/^https?:\/\//i.test(raw) || seen.has(raw)) return;
            seen.add(raw);
            const resolved = shortenerCache.get(raw) || resolveLinkStaticFromEl(a);
            if (!resolved || !resolved.finalDomain) return;
            const finalDom = resolved.finalDomain;
            const rootDom = getRootDomain(finalDom);
            const info = domainCache.get(finalDom) || domainCache.get('www.' + finalDom) || {};
            const provObj = info.provider || detectCloudProvider(info.isp, '', info.cname, finalDom);
            const cleanUrl = resolved.cleanUrl || resolved.finalUrl;
            items.push({
                rawUrl: raw,
                finalUrl: resolved.finalUrl,
                cleanUrl,
                finalDom,
                rootDom,
                ip: info.ip || '',
                code: (info.code || '').toUpperCase(),
                country: info.rawCountry || (info.code ? formatCountryName(info.code, '', { lang: 'en', nameFormat: 'en' }) : ''),
                city: info.city || '',
                isp: info.isp || '',
                provider: provObj ? provObj.name : '',
                ports: info.shodan?.ports || [],
                vulns: info.shodan?.vulns || [],
                isHttps: /^https:\/\//i.test(cleanUrl),
                isPhish: checkPhishing(finalDom, config.detectPhishing !== false),
                isRedirect: Boolean(resolved.isRedirect),
                hops: resolved.hops || [finalDom],
                strippedCount: resolved.strippedCount || 0,
                geoSource: info.geoSource || ''
            });
        });
        return items;
    }

    async function exportPageReport(format = 'html') {
        const items = collectFullDomLinkRows();
        const host = window.location.hostname || 'page';
        const res = await sendBg({ type: 'LS_BUILD_REPORT', format, items, host });
        if (res?.ok && res.content) {
            downloadTextFile(res.filename, res.content, res.mime);
            const toastKey = format === 'csv' ? 'toastExportedCsv' : 'toastExportedHtml';
            showToast(`${format === 'csv' ? '📊' : '📄'} ${t(toastKey)} (${res.count ?? items.length})`);
        }
    }

    async function dismissOnboardingTip() {
        onboardingDismissed = true;
        drawer.querySelector('#ls-onboard-banner')?.remove();
        try {
            if (chrome.storage?.local) {
                await chrome.storage.local.set({ [LOCAL_ONBOARDING_KEY]: true });
            }
        } catch (e) {}
    }

    function updateTriggerElement(cfg = config) {
        const style = cfg.triggerStyle || 'dock';
        triggerEl.className = `style-${style} notranslate skiptranslate`;
        triggerEl.title = `${t('studioTitle')} (Alt+S)`;
        if (style === 'dot') {
            triggerEl.innerHTML = '<span>🌐</span>';
        } else if (style === 'dock') {
            triggerEl.innerHTML = '<span>🌐</span><span>⚙️</span>';
        } else {
            triggerEl.innerHTML = `<span>🌐 LinkScope</span><span style="opacity:0.35;">|</span><span>⚙️</span>`;
        }
        if (style === 'pill' || style === 'dot') {
            clampTriggerToViewport();
        }
    }

    function closeSettingsDrawer(revertPreview = true) {
        drawer.style.display = 'none';
        studioPreviewForcedMorphed = false;
        studioPreviewHover = false;
        clearTimeout(studioPreviewCollapseTimer);
        draftDirty = false;
        if (revertPreview) {
            draftConfig = null;
            syncOverlayStyles(config);
            syncBadgeStyles(config);
            updateTriggerElement(config);
        }
    }

    function renderStageHtml(stageSuffix) {
        return `
            <div class="ls-stage-box">
                <div class="ls-stage-top">
                    <span class="ls-stage-lbl">${escHtml(t('liveMorphPreview'))}</span>
                    <button type="button" class="ls-stage-toggle" data-stage-toggle="${stageSuffix}">${escHtml(t('previewToggleBtn'))}</button>
                </div>
                <div class="ls-stage-canvas" data-stage-canvas="${stageSuffix}">
                    <span class="ls-mock-link">cloudflare.com</span>
                    <span class="ls-badge ls-redirected notranslate skiptranslate" translate="no" data-stage-badge="${stageSuffix}"></span>
                </div>
            </div>
        `;
    }

    function renderSettingsDrawer() {
        draftConfig = { ...config };
        draftDirty = false;
        pendingSelectedLang = draftConfig.lang || 'auto';
        syncOverlayStyles(draftConfig);
        applyOverlayDirection();

        const currentHost = window.location.hostname || '';
        const excluded = Boolean(currentHost && isBlacklistedDomain(currentHost, draftConfig.blacklist));
        const ALL_LANG_ITEMS = buildFullLanguageList(i18n.locale, getNavLangs(), getDocLang());
        const kBgp = Math.round((swDbRangeCount || 406000) / 1000);

        const onboardHtml = !onboardingDismissed ? `
            <div class="ls-onboard-card" id="ls-onboard-banner">
                <div class="ls-onboard-head">
                    <span>✨ ${escHtml(t('onboardTitle'))}</span>
                    <span id="ls-onboard-x" style="cursor:pointer; opacity:0.75;">✕</span>
                </div>
                <ol class="ls-onboard-list">
                    <li>${escHtml(t('onboardTip1'))}</li>
                    <li>${escHtml(t('onboardTip2'))}</li>
                    <li>${escHtml(t('onboardTip3'))}</li>
                </ol>
                <button type="button" id="ls-onboard-ok" class="ls-onboard-dismiss">${escHtml(t('onboardDismiss'))}</button>
            </div>
        ` : '';

        drawer.innerHTML = `
            <div class="ls-drawer-header">
                <div class="ls-drawer-title-wrap">
                    <span style="font-size:16px;">🌐</span>
                    <b style="font-size:13.5px;">${escHtml(t('studioTitle'))}</b>
                    <span class="ls-drawer-badge">⚡ 0ms · ${kBgp}K BGP</span>
                </div>
                <span id="ls-close-drawer" class="ls-icon-btn" style="font-size:15px; opacity:0.75;">✕</span>
            </div>

            ${onboardHtml}

            <div class="ls-tabs" role="tablist">
                <button type="button" class="ls-tab-btn ${activeStudioTab === 'general' ? 'active' : ''}" data-tab="general">${escHtml(t('tabMorph'))}</button>
                <button type="button" class="ls-tab-btn ${activeStudioTab === 'appearance' ? 'active' : ''}" data-tab="appearance">${escHtml(t('tabStyle'))}</button>
                <button type="button" class="ls-tab-btn ${activeStudioTab === 'network' ? 'active' : ''}" data-tab="network">${escHtml(t('tabSecurity'))}</button>
                <button type="button" class="ls-tab-btn ${activeStudioTab === 'lang' ? 'active' : ''}" data-tab="lang">${escHtml(t('tabLangData'))}</button>
            </div>

            <!-- TAB 1: DISPLAY, MORPH & HOVER CARD -->
            <div class="ls-tab-panel ${activeStudioTab === 'general' ? 'active' : ''}" id="panel-general">
                ${renderStageHtml('tab1')}

                <label class="ls-check-row" style="font-weight:600;">
                    <input type="checkbox" id="cfg-badge-enable" />
                    <span>${escHtml(t('chkBadgeEnable'))}</span>
                </label>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('morphPresetLabel'))}</label>
                    <div class="ls-preset-grid">
                        <button type="button" class="ls-btn ls-preset-btn" data-preset="stealth_full">✨ ${escHtml(t('presetStealthFull'))}</button>
                        <button type="button" class="ls-btn ls-preset-btn" data-preset="country_telemetry">🌍 ${escHtml(t('presetCountryTelemetry'))}</button>
                        <button type="button" class="ls-btn ls-preset-btn" data-preset="cyber_swap">⚡ ${escHtml(t('presetCyberSwap'))}</button>
                        <button type="button" class="ls-btn ls-preset-btn" data-preset="classic_static">📌 ${escHtml(t('presetClassicStatic'))}</button>
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('normalModeFields'))}</label>
                    <div class="ls-chip-grid">
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-flag" /> <span>${escHtml(t('fldFlag'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-country" /> <span>${escHtml(t('fldCountry'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-city" /> <span>${escHtml(t('fldCity'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-ip" /> <span>${escHtml(t('fldIp'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-cloud" /> <span>${escHtml(t('fldCloud'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-ping" /> <span>${escHtml(t('fldPing'))}</span></label>
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label ls-label-accent">✦ ${escHtml(t('expandedModeFields'))}</label>
                    <div class="ls-chip-grid">
                        <label class="ls-chip"><input type="checkbox" id="cfg-bef-flag" /> <span>${escHtml(t('fldFlag'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bef-country" /> <span>${escHtml(t('fldCountry'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bef-city" /> <span>${escHtml(t('fldCity'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bef-ip" /> <span>${escHtml(t('fldIp'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bef-cloud" /> <span>${escHtml(t('fldCloud'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bef-ping" /> <span>${escHtml(t('fldPing'))}</span></label>
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('morphTriggerLabel'))}</label>
                    <select class="ls-select" id="cfg-morph-trigger">
                        <option value="hover_badge">${escHtml(t('trigHoverBadge'))}</option>
                        <option value="hover_link">${escHtml(t('trigHoverLink'))}</option>
                        <option value="alt_hover">${escHtml(t('trigAltHover'))}</option>
                        <option value="click_toggle">${escHtml(t('trigClickToggle'))}</option>
                        <option value="always_expanded">${escHtml(t('trigAlwaysExpanded'))}</option>
                        <option value="off">${escHtml(t('trigOff'))}</option>
                    </select>
                </div>

                <div class="ls-two-col">
                    <div class="ls-field">
                        <label class="ls-label">${escHtml(t('morphAnimLabel'))}</label>
                        <select class="ls-select" id="cfg-morph-anim">
                            <option value="glide">${escHtml(t('animGlide'))}</option>
                            <option value="snap">${escHtml(t('animSnap'))}</option>
                            <option value="cinematic">${escHtml(t('animCinematic'))}</option>
                            <option value="instant">${escHtml(t('animInstant'))}</option>
                        </select>
                    </div>
                    <div class="ls-field">
                        <label class="ls-label">${escHtml(t('morphStyleLabel'))}</label>
                        <select class="ls-select" id="cfg-morph-style">
                            <option value="aurora">${escHtml(t('styleAurora'))}</option>
                            <option value="prism">${escHtml(t('stylePrism'))}</option>
                            <option value="neon">${escHtml(t('styleNeon'))}</option>
                            <option value="minimal">${escHtml(t('styleMinimal'))}</option>
                        </select>
                    </div>
                </div>

                <div class="ls-two-col">
                    <div class="ls-field">
                        <label class="ls-label">${escHtml(t('badgePosLabel'))}</label>
                        <select class="ls-select" id="cfg-badge-pos">
                            <option value="after">${escHtml(t('optPosAfter'))}</option>
                            <option value="before">${escHtml(t('optPosBefore'))}</option>
                        </select>
                    </div>
                    <div class="ls-field">
                        <label class="ls-label">${escHtml(t('cardDensityLabel'))}</label>
                        <select class="ls-select" id="cfg-card-density">
                            <option value="compact">${escHtml(t('optDensityCompact'))}</option>
                            <option value="standard">${escHtml(t('optDensityStandard'))}</option>
                            <option value="wide">${escHtml(t('optDensityWide'))}</option>
                        </select>
                    </div>
                </div>

                <div class="ls-sec-title">${escHtml(t('hoverCardSection'))}</div>
                <div class="ls-two-col">
                    <div class="ls-field">
                        <label class="ls-label">${escHtml(t('hoverModeLabel'))}</label>
                        <select class="ls-select" id="cfg-hover-mode">
                            <option value="always">${escHtml(t('optHoverAlways'))}</option>
                            <option value="badge_only">${escHtml(t('optHoverBadge'))}</option>
                            <option value="alt_only">${escHtml(t('optHoverAlt'))}</option>
                            <option value="disabled">${escHtml(t('optHoverDisabled'))}</option>
                        </select>
                    </div>
                    <div class="ls-field">
                        <label class="ls-label">${escHtml(t('hoverDelayLabel'))}: <span id="val-hover-delay">${escHtml(draftConfig.hoverDelay)}</span>ms</label>
                        <div class="ls-range-row"><input type="range" id="cfg-hover-delay" min="0" max="1000" step="20" value="${escHtml(draftConfig.hoverDelay)}" /></div>
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('cardModulesLabel'))}</label>
                    <div class="ls-chip-grid">
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-hops" /> <span>${escHtml(t('modHops'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-cname" /> <span>${escHtml(t('modCname'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-isp" /> <span>${escHtml(t('modIsp'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-shodan" /> <span>${escHtml(t('modShodan'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-actions" /> <span>${escHtml(t('modActions'))}</span></label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-tips" /> <span>${escHtml(t('modTips'))}</span></label>
                    </div>
                </div>
            </div>

            <!-- TAB 2: THEMES & VISUALS (INCLUDES LIVE MORPH PREVIEW!) -->
            <div class="ls-tab-panel ${activeStudioTab === 'appearance' ? 'active' : ''}" id="panel-appearance">
                ${renderStageHtml('tab2')}

                <div class="ls-two-col">
                    <div class="ls-field">
                        <label class="ls-label">${escHtml(t('uiThemeLabel'))}</label>
                        <select class="ls-select" id="cfg-ui-theme">
                            <option value="auto">${escHtml(t('optThemeAuto'))}</option>
                            <option value="obsidian">${escHtml(t('optThemeObsidian'))}</option>
                            <option value="frosted">${escHtml(t('optThemeFrosted'))}</option>
                            <option value="cyber">${escHtml(t('optThemeCyber'))}</option>
                            <option value="minimal">${escHtml(t('optThemeMinimal'))}</option>
                        </select>
                    </div>
                    <div class="ls-field">
                        <label class="ls-label">${escHtml(t('badgeThemeLabel'))}</label>
                        <select class="ls-select" id="cfg-badge-theme">
                            <option value="auto">${escHtml(t('optBadgeAuto'))}</option>
                            <option value="dark">${escHtml(t('optBadgeDark'))}</option>
                            <option value="light">${escHtml(t('optBadgeLight'))}</option>
                            <option value="glass">${escHtml(t('optBadgeGlass'))}</option>
                        </select>
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('accentLabel'))}</label>
                    <div class="ls-swatch-row">
                        ${ACCENT_SWATCHES.map(c => `<span class="ls-swatch ${draftConfig.accentColor.toLowerCase() === c.toLowerCase() ? 'active' : ''}" data-color="${c}" style="background:${c};"></span>`).join('')}
                        <input type="color" id="cfg-accent-custom" value="${escHtml(draftConfig.accentColor)}" style="width:26px; height:24px; border:none; background:transparent; cursor:pointer;" />
                    </div>
                </div>

                <div class="ls-two-col">
                    <div class="ls-field">
                        <label class="ls-label">${escHtml(t('fontSizeLabel'))}: <span id="val-badge-size">${escHtml(draftConfig.badgeFontSize)}</span>px</label>
                        <div class="ls-range-row"><input type="range" id="cfg-badge-size" min="10" max="14" step="0.5" value="${escHtml(draftConfig.badgeFontSize)}" /></div>
                    </div>
                    <div class="ls-field">
                        <label class="ls-label">${escHtml(t('radiusLabel'))}: <span id="val-badge-radius">${escHtml(draftConfig.badgeRadius)}</span>px</label>
                        <div class="ls-range-row"><input type="range" id="cfg-badge-radius" min="0" max="14" step="1" value="${escHtml(draftConfig.badgeRadius)}" /></div>
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('opacityLabel'))}: <span id="val-badge-opacity">${Math.round((draftConfig.badgeOpacity ?? 0.95) * 100)}</span>%</label>
                    <div class="ls-range-row"><input type="range" id="cfg-badge-opacity" min="40" max="100" step="5" value="${Math.round((draftConfig.badgeOpacity ?? 0.95) * 100)}" /></div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('triggerStyleLabel'))}</label>
                    <select class="ls-select" id="cfg-trigger-style">
                        <option value="dock">${escHtml(t('optTrigDock'))}</option>
                        <option value="pill">${escHtml(t('optTrigPill'))}</option>
                        <option value="dot">${escHtml(t('optTrigDot'))}</option>
                        <option value="hidden">${escHtml(t('optTrigHidden'))}</option>
                    </select>
                </div>
            </div>

            <!-- TAB 3: SECURITY, REDIRECTS & EXCLUSIONS -->
            <div class="ls-tab-panel ${activeStudioTab === 'network' ? 'active' : ''}" id="panel-network">
                <label class="ls-check-row"><input type="checkbox" id="cfg-unwrap" /> <span>${escHtml(t('chkUnwrap'))}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-probe-shorteners" /> <span>${escHtml(t('chkProbeShorteners'))}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-strip-trackers" /> <span>${escHtml(t('chkStripTrackers'))}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-rewrite" /> <span>${escHtml(t('chkRewrite'))}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-filter-visual" /> <span>${escHtml(t('chkFilterVisual'))}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-external" /> <span>${escHtml(t('chkExternal'))}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-phish" /> <span>${escHtml(t('chkPhish'))}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-enrich-city" /> <span>${escHtml(t('chkEnrichCity'))}</span></label>

                <div class="ls-field" style="margin-top:8px;">
                    <label class="ls-label">${escHtml(t('dohLabel'))}</label>
                    <select class="ls-select" id="cfg-doh">
                        <option value="google">Google Public DoH (dns.google)</option>
                        <option value="cloudflare">Cloudflare 1.1.1.1 (cloudflare-dns.com)</option>
                        <option value="dohpub">DNSPod Public DoH (doh.pub)</option>
                    </select>
                </div>

                <div class="ls-field">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
                        <label class="ls-label" style="margin:0;">${escHtml(t('blacklistLabel'))}</label>
                        <button type="button" id="ls-toggle-site-btn" class="ls-stage-toggle">${escHtml(excluded ? t('btnEnableCurrent') : t('btnExcludeCurrent'))}</button>
                    </div>
                    <textarea class="ls-textarea" id="cfg-black" rows="3" placeholder="${escHtml(t('blacklistPlaceholder'))}"></textarea>
                </div>
            </div>

            <!-- TAB 4: 196+ LANGUAGE & DATA / FULL-DOM WAR-ROOM EXPORTS -->
            <div class="ls-tab-panel ${activeStudioTab === 'lang' ? 'active' : ''}" id="panel-lang">
                <div class="ls-sec-title">${escHtml(t('langLabel'))}</div>
                <div class="ls-quick-langs">
                    ${QUICK_LANGS.map(q => `<button type="button" class="ls-ql-btn ${pendingSelectedLang === q.code && !draftConfig.customLangInput ? 'active' : ''}" data-lang="${q.code}">${q.flag ? renderCountryFlagSvg(q.flag, { width: 15, height: 10, className: 'ls-flag-svg ls-flag-sm' }) : '🌐'}<span>${escHtml(q.label)}</span></button>`).join('')}
                </div>

                <input type="text" class="ls-input" id="cfg-lang-search" placeholder="${escHtml(t('langSearchPlaceholder'))}" style="margin-bottom:5px;" />
                <select class="ls-select" id="cfg-lang" size="5" style="margin-bottom:7px;"></select>

                <div class="ls-two-col">
                    <div class="ls-field">
                        <label class="ls-label ls-label-muted">${escHtml(t('customLangLabel'))}</label>
                        <input type="text" class="ls-input" id="cfg-custom-lang" placeholder="${escHtml(t('customLangPlaceholder'))}" />
                    </div>
                    <div class="ls-field">
                        <label class="ls-label ls-label-muted">${escHtml(t('nameFormatLabel'))}</label>
                        <select class="ls-select" id="cfg-format">
                            <option value="local">${escHtml(t('optFmtLocal'))}</option>
                            <option value="bilingual">${escHtml(t('optFmtBilingual'))}</option>
                            <option value="en">${escHtml(t('optFmtEn'))}</option>
                            <option value="code">${escHtml(t('optFmtCode'))}</option>
                        </select>
                    </div>
                </div>

                <div id="ls-lang-preview" class="ls-preview-box"></div>

                <details style="margin-bottom:8px;">
                    <summary style="cursor:pointer; font-size:10.5px; opacity:0.75; user-select:none;">⚙️ ${escHtml(t('i18nRelayLabel'))}</summary>
                    <input type="url" class="ls-input" id="cfg-i18n-relay" placeholder="${escHtml(t('i18nRelayPlaceholder'))}" style="margin-top:5px;" />
                </details>

                <div class="ls-sec-title">${escHtml(t('dataMgmtLabel'))}</div>
                <div class="ls-metrics-row">
                    <div class="ls-metric-tile"><div class="ls-metric-val">${kBgp}K</div><div class="ls-metric-lbl">${escHtml(t('offlineDbLabel'))}</div></div>
                    <div class="ls-metric-tile"><div class="ls-metric-val">${i18nPackCount}+</div><div class="ls-metric-lbl ls-ltr-iso">Offline i18n</div></div>
                    <div class="ls-metric-tile"><div class="ls-metric-val" id="ls-studio-cache-val">${Math.max(domainCache.size, swCacheCount)}</div><div class="ls-metric-lbl">${escHtml(t('cacheStatsLabel'))}</div></div>
                </div>

                <div style="display:grid; grid-template-columns:1fr; gap:5px; margin-bottom:6px;">
                    <button type="button" id="ls-studio-warroom-btn" class="ls-btn ls-btn-primary">🛡️ ${escHtml(t('openWarRoom'))}</button>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:5px; margin-bottom:6px;">
                    <button type="button" id="ls-export-html-btn" class="ls-btn ls-btn-direct">📄 ${escHtml(t('btnExportHtml'))}</button>
                    <button type="button" id="ls-export-csv-btn" class="ls-btn ls-btn-primary">📊 ${escHtml(t('btnExportCsv'))}</button>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:5px;">
                    <button type="button" id="ls-clear-cache-btn" class="ls-btn">🧹 ${escHtml(t('btnClearCache'))}</button>
                    <button type="button" id="ls-export-cfg-btn" class="ls-btn">📤 ${escHtml(t('btnExportCfg'))}</button>
                    <button type="button" id="ls-import-cfg-btn" class="ls-btn">📥 ${escHtml(t('btnImportCfg'))}</button>
                    <button type="button" id="ls-reset-cfg-btn" class="ls-btn ls-btn-danger">🔄 ${escHtml(t('btnResetCfg'))}</button>
                </div>

                <div id="ls-import-panel" class="ls-import-panel">
                    <label class="ls-label" style="font-size:11px;">${escHtml(t('importModalTitle'))}</label>
                    <textarea id="ls-import-json-ta" class="ls-textarea" rows="4" placeholder="${escHtml(t('importModalPlaceholder'))}"></textarea>
                    <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:5px; margin-top:6px;">
                        <button type="button" id="ls-import-apply-btn" class="ls-btn ls-btn-primary">${escHtml(t('importApplyBtn'))}</button>
                        <button type="button" id="ls-import-file-btn" class="ls-btn">📁 ${escHtml(t('importFileBtn'))}</button>
                        <button type="button" id="ls-import-cancel-btn" class="ls-btn">${escHtml(t('importCancelBtn'))}</button>
                    </div>
                    <input type="file" id="ls-import-file-input" accept="application/json,.json" style="display:none;" />
                </div>
            </div>

            <div class="ls-drawer-footer">
                <button type="button" id="ls-save-btn" class="ls-btn ls-btn-primary" style="flex:1; padding:8px; font-size:12px; font-weight:700;">
                    💾 ${escHtml(t('saveApplyBtn'))}
                </button>
            </div>
        `;

        // Onboarding dismissal
        drawer.querySelector('#ls-onboard-ok')?.addEventListener('click', dismissOnboardingTip);
        drawer.querySelector('#ls-onboard-x')?.addEventListener('click', dismissOnboardingTip);

        // Tabs
        drawer.querySelectorAll('.ls-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                activeStudioTab = btn.dataset.tab;
                drawer.querySelectorAll('.ls-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === activeStudioTab));
                drawer.querySelectorAll('.ls-tab-panel').forEach(pnl => pnl.classList.toggle('active', pnl.id === `panel-${activeStudioTab}`));
            });
        });

        // Populate staged controls from draftConfig
        const badgeEnableChk = drawer.querySelector('#cfg-badge-enable');
        const hoverModeSel = drawer.querySelector('#cfg-hover-mode');
        badgeEnableChk.checked = draftConfig.badgeEnabled;
        drawer.querySelector('#cfg-bf-flag').checked = draftConfig.badgeFlag;
        drawer.querySelector('#cfg-bf-country').checked = draftConfig.badgeCountry;
        drawer.querySelector('#cfg-bf-city').checked = draftConfig.badgeCity;
        drawer.querySelector('#cfg-bf-ip').checked = draftConfig.badgeIp;
        drawer.querySelector('#cfg-bf-cloud').checked = draftConfig.badgeCloud;
        drawer.querySelector('#cfg-bf-ping').checked = draftConfig.badgePing;
        drawer.querySelector('#cfg-bef-flag').checked = draftConfig.badgeExpandFlag;
        drawer.querySelector('#cfg-bef-country').checked = draftConfig.badgeExpandCountry;
        drawer.querySelector('#cfg-bef-city').checked = draftConfig.badgeExpandCity;
        drawer.querySelector('#cfg-bef-ip').checked = draftConfig.badgeExpandIp;
        drawer.querySelector('#cfg-bef-cloud').checked = draftConfig.badgeExpandCloud;
        drawer.querySelector('#cfg-bef-ping').checked = draftConfig.badgeExpandPing;
        drawer.querySelector('#cfg-morph-trigger').value = draftConfig.badgeMorphTrigger;
        drawer.querySelector('#cfg-morph-anim').value = draftConfig.badgeMorphAnim;
        drawer.querySelector('#cfg-morph-style').value = draftConfig.badgeMorphStyle;
        drawer.querySelector('#cfg-badge-pos').value = draftConfig.badgePosition;
        drawer.querySelector('#cfg-card-density').value = draftConfig.cardDensity;
        hoverModeSel.value = draftConfig.hoverMode;
        drawer.querySelector('#cfg-cm-hops').checked = draftConfig.cardShowHops;
        drawer.querySelector('#cfg-cm-cname').checked = draftConfig.cardShowCname;
        drawer.querySelector('#cfg-cm-isp').checked = draftConfig.cardShowIsp;
        drawer.querySelector('#cfg-cm-shodan').checked = draftConfig.cardShowShodan !== false;
        drawer.querySelector('#cfg-cm-actions').checked = draftConfig.cardShowActions;
        drawer.querySelector('#cfg-cm-tips').checked = draftConfig.cardShowTips !== false;

        drawer.querySelector('#cfg-ui-theme').value = draftConfig.uiTheme;
        drawer.querySelector('#cfg-badge-theme').value = draftConfig.badgeTheme;
        drawer.querySelector('#cfg-trigger-style').value = draftConfig.triggerStyle || 'dock';

        drawer.querySelector('#cfg-unwrap').checked = draftConfig.unwrapRedirects;
        drawer.querySelector('#cfg-probe-shorteners').checked = draftConfig.probeShorteners !== false;
        drawer.querySelector('#cfg-strip-trackers').checked = draftConfig.stripTrackers;
        drawer.querySelector('#cfg-rewrite').checked = draftConfig.rewriteLinks;
        drawer.querySelector('#cfg-filter-visual').checked = draftConfig.filterVisual;
        drawer.querySelector('#cfg-external').checked = draftConfig.externalOnly;
        drawer.querySelector('#cfg-phish').checked = draftConfig.detectPhishing;
        drawer.querySelector('#cfg-enrich-city').checked = draftConfig.enrichCityOnline !== false;
        drawer.querySelector('#cfg-doh').value = draftConfig.dohProvider || 'google';
        drawer.querySelector('#cfg-black').value = draftConfig.blacklist || '';

        const langSelect = drawer.querySelector('#cfg-lang');
        const customLangInput = drawer.querySelector('#cfg-custom-lang');
        const relayInput = drawer.querySelector('#cfg-i18n-relay');
        const formatSel = drawer.querySelector('#cfg-format');
        const previewEl = drawer.querySelector('#ls-lang-preview');
        customLangInput.value = draftConfig.customLangInput || '';
        relayInput.value = draftConfig.i18nRelayUrl || '';
        formatSel.value = draftConfig.nameFormat || 'local';

        function syncDeadlockGuard() {
            const badgeOnlyOpt = hoverModeSel.querySelector('option[value="badge_only"]');
            if (!badgeEnableChk.checked) {
                if (badgeOnlyOpt) badgeOnlyOpt.disabled = true;
                if (hoverModeSel.value === 'badge_only') hoverModeSel.value = 'always';
            } else if (badgeOnlyOpt) {
                badgeOnlyOpt.disabled = false;
            }
        }
        badgeEnableChk.addEventListener('change', () => {
            draftDirty = true;
            syncDeadlockGuard();
        });
        syncDeadlockGuard();

        const customColorInput = drawer.querySelector('#cfg-accent-custom');

        function syncAllStudioPreviewBadges() {
            const c = draftConfig || config;
            const plan = computeBadgeMorphPlan(c);
            const shouldExpand = plan.trigger === 'always_expanded' || studioPreviewForcedMorphed || (plan.canMorph && studioPreviewHover);
            drawer.querySelectorAll('[data-stage-badge]').forEach(el => {
                if (shouldExpand) {
                    const rw = Math.ceil(el.getBoundingClientRect().width || 0);
                    if (rw > 0 && !el.classList.contains('ls-morphed')) el.style.minWidth = `${rw}px`;
                    el.classList.add('ls-morphed');
                } else {
                    el.classList.remove('ls-morphed');
                    el.style.minWidth = '';
                }
            });
            drawer.querySelectorAll('[data-stage-toggle]').forEach(btn => {
                btn.classList.toggle('active', studioPreviewForcedMorphed);
            });
        }

        function updateLiveVisualPreview(markDirty = true) {
            if (!draftConfig) draftConfig = { ...config };
            if (markDirty) draftDirty = true;
            draftConfig.badgeFlag = drawer.querySelector('#cfg-bf-flag').checked;
            draftConfig.badgeCountry = drawer.querySelector('#cfg-bf-country').checked;
            draftConfig.badgeCity = drawer.querySelector('#cfg-bf-city').checked;
            draftConfig.badgeIp = drawer.querySelector('#cfg-bf-ip').checked;
            draftConfig.badgeCloud = drawer.querySelector('#cfg-bf-cloud').checked;
            draftConfig.badgePing = drawer.querySelector('#cfg-bf-ping').checked;
            draftConfig.badgeExpandFlag = drawer.querySelector('#cfg-bef-flag').checked;
            draftConfig.badgeExpandCountry = drawer.querySelector('#cfg-bef-country').checked;
            draftConfig.badgeExpandCity = drawer.querySelector('#cfg-bef-city').checked;
            draftConfig.badgeExpandIp = drawer.querySelector('#cfg-bef-ip').checked;
            draftConfig.badgeExpandCloud = drawer.querySelector('#cfg-bef-cloud').checked;
            draftConfig.badgeExpandPing = drawer.querySelector('#cfg-bef-ping').checked;
            draftConfig.badgeMorphTrigger = drawer.querySelector('#cfg-morph-trigger').value;
            draftConfig.badgeMorphAnim = drawer.querySelector('#cfg-morph-anim').value;
            draftConfig.badgeMorphStyle = drawer.querySelector('#cfg-morph-style').value;
            draftConfig.cardDensity = drawer.querySelector('#cfg-card-density').value;
            draftConfig.uiTheme = drawer.querySelector('#cfg-ui-theme').value;
            draftConfig.accentColor = safeAccentColor(customColorInput.value);
            draftConfig.badgeTheme = drawer.querySelector('#cfg-badge-theme').value;
            const parsedFont = parseFloat(drawer.querySelector('#cfg-badge-size').value);
            draftConfig.badgeFontSize = Number.isFinite(parsedFont) ? parsedFont : 11;
            const parsedRad = parseInt(drawer.querySelector('#cfg-badge-radius').value, 10);
            draftConfig.badgeRadius = Number.isFinite(parsedRad) ? parsedRad : 6;
            const parsedOp = parseInt(drawer.querySelector('#cfg-badge-opacity').value, 10);
            draftConfig.badgeOpacity = Number.isFinite(parsedOp) ? parsedOp / 100 : 0.95;
            draftConfig.triggerStyle = drawer.querySelector('#cfg-trigger-style').value;

            // Highlight matching preset button
            drawer.querySelectorAll('.ls-preset-btn').forEach(btn => {
                const preset = MORPH_PRESETS[btn.dataset.preset];
                const matches = preset && Object.keys(preset).every(k => k === 'id' || draftConfig[k] === preset[k]);
                btn.classList.toggle('active', Boolean(matches));
            });

            syncOverlayStyles(draftConfig);
            syncBadgeStyles(draftConfig);
            updateTriggerElement(draftConfig);

            const html = renderMorphBadgeHtml(SAMPLE_PREVIEW_INFO, draftConfig, {
                renderState: 'dual',
                isHttp: false,
                formatCountry: (code, raw) => formatCountryName(code, raw, { lang: i18n.locale, nameFormat: formatSel.value || draftConfig.nameFormat })
            });
            drawer.querySelectorAll('[data-stage-badge]').forEach(el => {
                el.className = 'ls-badge ls-redirected notranslate skiptranslate';
                el.style.minWidth = '';
                el.innerHTML = html;
            });
            syncAllStudioPreviewBadges();
        }

        drawer.querySelectorAll('[data-stage-toggle]').forEach(btn => {
            btn.addEventListener('click', () => {
                studioPreviewForcedMorphed = !studioPreviewForcedMorphed;
                syncAllStudioPreviewBadges();
            });
        });
        drawer.querySelectorAll('[data-stage-canvas]').forEach(cv => {
            cv.addEventListener('mouseenter', () => {
                clearTimeout(studioPreviewCollapseTimer);
                studioPreviewHover = true;
                syncAllStudioPreviewBadges();
            });
            cv.addEventListener('mouseleave', () => {
                clearTimeout(studioPreviewCollapseTimer);
                studioPreviewCollapseTimer = setTimeout(() => {
                    studioPreviewHover = false;
                    syncAllStudioPreviewBadges();
                }, 120);
            });
        });
        drawer.querySelectorAll('[data-stage-badge]').forEach(b => {
            b.addEventListener('click', () => {
                studioPreviewForcedMorphed = !studioPreviewForcedMorphed;
                syncAllStudioPreviewBadges();
            });
        });

        drawer.querySelectorAll('.ls-preset-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const preset = MORPH_PRESETS[btn.dataset.preset];
                if (!preset) return;
                Object.assign(draftConfig, preset);
                drawer.querySelector('#cfg-bf-flag').checked = draftConfig.badgeFlag;
                drawer.querySelector('#cfg-bf-country').checked = draftConfig.badgeCountry;
                drawer.querySelector('#cfg-bf-city').checked = draftConfig.badgeCity;
                drawer.querySelector('#cfg-bf-ip').checked = draftConfig.badgeIp;
                drawer.querySelector('#cfg-bf-cloud').checked = draftConfig.badgeCloud;
                drawer.querySelector('#cfg-bf-ping').checked = draftConfig.badgePing;
                drawer.querySelector('#cfg-bef-flag').checked = draftConfig.badgeExpandFlag;
                drawer.querySelector('#cfg-bef-country').checked = draftConfig.badgeExpandCountry;
                drawer.querySelector('#cfg-bef-city').checked = draftConfig.badgeExpandCity;
                drawer.querySelector('#cfg-bef-ip').checked = draftConfig.badgeExpandIp;
                drawer.querySelector('#cfg-bef-cloud').checked = draftConfig.badgeExpandCloud;
                drawer.querySelector('#cfg-bef-ping').checked = draftConfig.badgeExpandPing;
                drawer.querySelector('#cfg-morph-trigger').value = draftConfig.badgeMorphTrigger;
                drawer.querySelector('#cfg-morph-anim').value = draftConfig.badgeMorphAnim;
                drawer.querySelector('#cfg-morph-style').value = draftConfig.badgeMorphStyle;
                studioPreviewForcedMorphed = false;
                updateLiveVisualPreview();
            });
        });

        const bindRange = (id, valId) => {
            const r = drawer.querySelector(id);
            const v = drawer.querySelector(valId);
            r.addEventListener('input', () => {
                v.textContent = r.value;
                updateLiveVisualPreview();
            });
        };
        bindRange('#cfg-hover-delay', '#val-hover-delay');
        bindRange('#cfg-badge-size', '#val-badge-size');
        bindRange('#cfg-badge-radius', '#val-badge-radius');
        bindRange('#cfg-badge-opacity', '#val-badge-opacity');

        ['#cfg-bf-flag', '#cfg-bf-country', '#cfg-bf-city', '#cfg-bf-ip', '#cfg-bf-cloud', '#cfg-bf-ping',
         '#cfg-bef-flag', '#cfg-bef-country', '#cfg-bef-city', '#cfg-bef-ip', '#cfg-bef-cloud', '#cfg-bef-ping',
         '#cfg-ui-theme', '#cfg-badge-theme', '#cfg-morph-trigger', '#cfg-morph-anim', '#cfg-morph-style', '#cfg-card-density', '#cfg-trigger-style'].forEach(sel => {
            drawer.querySelector(sel)?.addEventListener('change', () => updateLiveVisualPreview(true));
        });
        customColorInput.addEventListener('input', () => updateLiveVisualPreview(true));

        drawer.querySelectorAll('.ls-swatch').forEach(sw => {
            sw.addEventListener('click', () => {
                customColorInput.value = sw.dataset.color;
                drawer.querySelectorAll('.ls-swatch').forEach(s => s.classList.toggle('active', s === sw));
                updateLiveVisualPreview(true);
            });
        });
        updateLiveVisualPreview(false);

        // Mark draft dirty for ALL non-visual controls (Tab 1 card/position, Tab 3 security/blacklist, Tab 4 relay)
        ['#cfg-badge-pos', '#cfg-hover-mode', '#cfg-cm-hops', '#cfg-cm-cname', '#cfg-cm-isp', '#cfg-cm-shodan', '#cfg-cm-actions', '#cfg-cm-tips',
         '#cfg-unwrap', '#cfg-probe-shorteners', '#cfg-strip-trackers', '#cfg-rewrite', '#cfg-filter-visual', '#cfg-external', '#cfg-phish', '#cfg-enrich-city', '#cfg-doh'].forEach(sel => {
            drawer.querySelector(sel)?.addEventListener('change', () => { draftDirty = true; });
        });
        drawer.querySelector('#cfg-black')?.addEventListener('input', () => { draftDirty = true; });
        relayInput.addEventListener('input', () => { draftDirty = true; });

        // Site exclude toggle
        drawer.querySelector('#ls-toggle-site-btn')?.addEventListener('click', () => {
            draftDirty = true;
            const ta = drawer.querySelector('#cfg-black');
            const lines = ta.value.split('\n').map(s => s.trim()).filter(Boolean);
            const idx = lines.findIndex(l => l.toLowerCase() === currentHost.toLowerCase());
            if (idx >= 0) lines.splice(idx, 1);
            else if (currentHost) lines.push(currentHost);
            ta.value = lines.join('\n');
            const nowEx = Boolean(currentHost && isBlacklistedDomain(currentHost, ta.value));
            drawer.querySelector('#ls-toggle-site-btn').textContent = nowEx ? t('btnEnableCurrent') : t('btnExcludeCurrent');
        });

        // 196+ Language Search & Live Country Preview
        function updateLangPreview() {
            const rawCode = customLangInput.value.trim() || pendingSelectedLang || 'auto';
            const effCode = rawCode === 'auto' ? detectSmartAutoLang(getNavLangs(), getDocLang()) : rawCode;
            const fmt = formatSel.value || 'local';
            const rtlTag = isRtlLang(effCode) ? ' <span style="padding:0 5px; border-radius:4px; background:rgba(245,158,11,0.18); color:#f59e0b; font-size:9.5px; font-weight:700;">RTL</span>' : '';
            const samples = [
                { code: 'TW', raw: 'Taiwan' },
                { code: 'US', raw: 'United States' },
                { code: 'JP', raw: 'Japan' }
            ];
            previewEl.innerHTML = `<div class="ls-lang-preview-row"><b>${escHtml(t('localePreviewLabel'))} (${escHtml(effCode)})${rtlTag}:</b>` +
                samples.map(s => `<span class="ls-lang-sample">${renderCountryFlagSvg(s.code, { width: 16, height: 11, className: 'ls-flag-svg' })}<span>${escHtml(formatCountryName(s.code, s.raw, { lang: effCode, nameFormat: fmt }))}</span></span>`).join('<span style="opacity:0.4;">·</span>') +
                `</div>`;
            drawer.querySelectorAll('.ls-ql-btn').forEach(b => {
                b.classList.toggle('active', b.dataset.lang === pendingSelectedLang && !customLangInput.value.trim());
            });
        }

        function populateLanguages(filterText = '') {
            langSelect.innerHTML = '';
            const ft = filterText.trim().toLowerCase();
            ALL_LANG_ITEMS.filter(l => !ft || l.search.includes(ft) || l.name.toLowerCase().includes(ft)).forEach(l => {
                const opt = document.createElement('option');
                opt.value = l.code;
                opt.textContent = l.name;
                if (l.code === pendingSelectedLang) opt.selected = true;
                langSelect.appendChild(opt);
            });
            updateLangPreview();
        }
        populateLanguages();

        drawer.querySelector('#cfg-lang-search').addEventListener('input', (e) => populateLanguages(e.target.value));
        langSelect.addEventListener('change', () => {
            if (langSelect.value) {
                pendingSelectedLang = langSelect.value;
                customLangInput.value = '';
                draftDirty = true;
                updateLangPreview();
            }
        });
        customLangInput.addEventListener('input', () => { draftDirty = true; updateLangPreview(); });
        formatSel.addEventListener('change', () => {
            updateLangPreview();
            updateLiveVisualPreview(true);
        });
        drawer.querySelectorAll('.ls-ql-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                pendingSelectedLang = btn.dataset.lang;
                customLangInput.value = '';
                draftDirty = true;
                populateLanguages(drawer.querySelector('#cfg-lang-search').value);
            });
        });

        // Close without save cleanly reverts staged preview
        drawer.querySelector('#ls-close-drawer')?.addEventListener('click', () => closeSettingsDrawer(true));

        // Tab 4 War-Room & Data Actions
        drawer.querySelector('#ls-studio-warroom-btn')?.addEventListener('click', async () => {
            const res = await sendBg({ type: 'LS_OPEN_WAR_ROOM' });
            if (!res?.opened) showToast(`🛡️ ${t('warRoomPinToast')}`);
        });
        drawer.querySelector('#ls-export-html-btn')?.addEventListener('click', () => exportPageReport('html'));
        drawer.querySelector('#ls-export-csv-btn')?.addEventListener('click', () => exportPageReport('csv'));

        drawer.querySelector('#ls-clear-cache-btn')?.addEventListener('click', async () => {
            const res = await sendBg({ type: 'LS_CLEAR_CACHE' });
            swCacheCount = res?.cacheCount ?? 0;
            const cv = drawer.querySelector('#ls-studio-cache-val');
            if (cv) cv.textContent = '0';
            showToast(`🧹 ${t('toastCacheCleared')}`);
        });

        drawer.querySelector('#ls-export-cfg-btn')?.addEventListener('click', () => {
            const json = JSON.stringify(config, null, 2);
            copyText(json);
            downloadTextFile(`linkscope-config-${new Date().toISOString().slice(0, 10)}.json`, json, 'application/json;charset=utf-8');
            showToast(`📤 ${t('toastConfigCopied')}`);
        });

        const importPanel = drawer.querySelector('#ls-import-panel');
        const importTa = drawer.querySelector('#ls-import-json-ta');
        const importFileInp = drawer.querySelector('#ls-import-file-input');

        async function applyImportedJsonText(rawText) {
            const saveId = `studio-${Date.now()}-${++studioSaveSeq}`;
            pendingStudioSaveIds.add(saveId);
            setTimeout(() => pendingStudioSaveIds.delete(saveId), 4000);
            try {
                const parsed = JSON.parse(rawText);
                if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid');
                const normalized = normalizeExtensionConfig(parsed);
                const res = await sendBg({
                    type: 'LS_SET_CONFIG',
                    config: normalized,
                    navLangs: getNavLangs(),
                    docLang: getDocLang(),
                    originSaveId: saveId
                });
                if (res?.ok && res.config) {
                    config = normalizeExtensionConfig(res.config);
                    applyI18nPayload(res.i18n);
                    draftConfig = null;
                    renderSettingsDrawer();
                    resetAndRescan();
                    showToast(`📥 ${t('toastConfigImported')}`);
                }
            } catch (err) {
                pendingStudioSaveIds.delete(saveId);
                showToast(`⚠️ ${t('toastConfigInvalid')}`);
            }
        }

        drawer.querySelector('#ls-import-cfg-btn')?.addEventListener('click', () => {
            importPanel?.classList.toggle('open');
            if (importPanel?.classList.contains('open')) importTa?.focus();
        });
        drawer.querySelector('#ls-import-cancel-btn')?.addEventListener('click', () => {
            importPanel?.classList.remove('open');
        });
        drawer.querySelector('#ls-import-apply-btn')?.addEventListener('click', () => {
            if (importTa?.value?.trim()) applyImportedJsonText(importTa.value);
        });
        drawer.querySelector('#ls-import-file-btn')?.addEventListener('click', () => {
            importFileInp?.click();
        });
        importFileInp?.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
                const txt = await file.text();
                await applyImportedJsonText(txt);
            } finally {
                importFileInp.value = '';
            }
        });

        drawer.querySelector('#ls-reset-cfg-btn')?.addEventListener('click', async () => {
            const saveId = `studio-${Date.now()}-${++studioSaveSeq}`;
            pendingStudioSaveIds.add(saveId);
            setTimeout(() => pendingStudioSaveIds.delete(saveId), 4000);
            const res = await sendBg({
                type: 'LS_SET_CONFIG',
                config: { ...DEFAULT_EXTENSION_CONFIG },
                navLangs: getNavLangs(),
                docLang: getDocLang(),
                originSaveId: saveId
            });
            if (res?.ok && res.config) {
                config = normalizeExtensionConfig(res.config);
                applyI18nPayload(res.i18n);
                draftConfig = null;
                renderSettingsDrawer();
                resetAndRescan();
                showToast(`🔄 ${t('toastConfigReset')}`);
            } else {
                pendingStudioSaveIds.delete(saveId);
            }
        });

        // Explicit Save & Apply
        drawer.querySelector('#ls-save-btn')?.addEventListener('click', async () => {
            const prevStruct = `${config.badgeEnabled}|${config.badgePosition}|${config.externalOnly}|${config.filterVisual}|${config.unwrapRedirects}|${config.rewriteLinks}|${config.stripTrackers}|${config.blacklist}`;
            const hoverDelayParsed = parseInt(drawer.querySelector('#cfg-hover-delay').value, 10);
            const fontParsed = parseFloat(drawer.querySelector('#cfg-badge-size').value);
            const radiusParsed = parseInt(drawer.querySelector('#cfg-badge-radius').value, 10);
            const opacityParsed = parseInt(drawer.querySelector('#cfg-badge-opacity').value, 10);

            const nextCfg = normalizeExtensionConfig({
                ...config,
                badgeEnabled: badgeEnableChk.checked,
                badgeFlag: drawer.querySelector('#cfg-bf-flag').checked,
                badgeCountry: drawer.querySelector('#cfg-bf-country').checked,
                badgeCity: drawer.querySelector('#cfg-bf-city').checked,
                badgeIp: drawer.querySelector('#cfg-bf-ip').checked,
                badgeCloud: drawer.querySelector('#cfg-bf-cloud').checked,
                badgePing: drawer.querySelector('#cfg-bf-ping').checked,
                badgeExpandFlag: drawer.querySelector('#cfg-bef-flag').checked,
                badgeExpandCountry: drawer.querySelector('#cfg-bef-country').checked,
                badgeExpandCity: drawer.querySelector('#cfg-bef-city').checked,
                badgeExpandIp: drawer.querySelector('#cfg-bef-ip').checked,
                badgeExpandCloud: drawer.querySelector('#cfg-bef-cloud').checked,
                badgeExpandPing: drawer.querySelector('#cfg-bef-ping').checked,
                badgeMorphTrigger: drawer.querySelector('#cfg-morph-trigger').value,
                badgeMorphAnim: drawer.querySelector('#cfg-morph-anim').value,
                badgeMorphStyle: drawer.querySelector('#cfg-morph-style').value,
                badgePosition: drawer.querySelector('#cfg-badge-pos').value,
                hoverMode: hoverModeSel.value,
                hoverDelay: Number.isFinite(hoverDelayParsed) ? hoverDelayParsed : 160,
                cardDensity: drawer.querySelector('#cfg-card-density').value,
                cardShowHops: drawer.querySelector('#cfg-cm-hops').checked,
                cardShowCname: drawer.querySelector('#cfg-cm-cname').checked,
                cardShowIsp: drawer.querySelector('#cfg-cm-isp').checked,
                cardShowShodan: drawer.querySelector('#cfg-cm-shodan').checked,
                cardShowActions: drawer.querySelector('#cfg-cm-actions').checked,
                cardShowTips: drawer.querySelector('#cfg-cm-tips').checked,
                uiTheme: drawer.querySelector('#cfg-ui-theme').value,
                accentColor: safeAccentColor(customColorInput.value),
                badgeTheme: drawer.querySelector('#cfg-badge-theme').value,
                badgeFontSize: Number.isFinite(fontParsed) ? fontParsed : 11,
                badgeRadius: Number.isFinite(radiusParsed) ? radiusParsed : 6,
                badgeOpacity: Number.isFinite(opacityParsed) ? opacityParsed / 100 : 0.95,
                triggerStyle: drawer.querySelector('#cfg-trigger-style').value,
                unwrapRedirects: drawer.querySelector('#cfg-unwrap').checked,
                probeShorteners: drawer.querySelector('#cfg-probe-shorteners').checked,
                stripTrackers: drawer.querySelector('#cfg-strip-trackers').checked,
                rewriteLinks: drawer.querySelector('#cfg-rewrite').checked,
                filterVisual: drawer.querySelector('#cfg-filter-visual').checked,
                externalOnly: drawer.querySelector('#cfg-external').checked,
                detectPhishing: drawer.querySelector('#cfg-phish').checked,
                enrichCityOnline: drawer.querySelector('#cfg-enrich-city').checked,
                dohProvider: drawer.querySelector('#cfg-doh').value,
                blacklist: drawer.querySelector('#cfg-black').value,
                lang: pendingSelectedLang || 'auto',
                customLangInput: customLangInput.value.trim(),
                nameFormat: formatSel.value,
                i18nRelayUrl: relayInput.value.trim()
            });

            draftConfig = null;
            draftDirty = false;
            const saveId = `studio-${Date.now()}-${++studioSaveSeq}`;
            pendingStudioSaveIds.add(saveId);
            setTimeout(() => pendingStudioSaveIds.delete(saveId), 4000);
            const res = await sendBg({
                type: 'LS_SET_CONFIG',
                config: nextCfg,
                navLangs: getNavLangs(),
                docLang: getDocLang(),
                originSaveId: saveId
            });
            config = res?.ok && res.config ? normalizeExtensionConfig(res.config) : nextCfg;
            if (res?.i18n) {
                applyI18nPayload(res.i18n);
            } else {
                const i18nRes = await sendBg({ type: 'LS_GET_I18N_DICT', lang: config.lang, customLangInput: config.customLangInput, navLangs: getNavLangs(), docLang: getDocLang() });
                if (i18nRes?.ok && i18nRes.i18n) applyI18nPayload(i18nRes.i18n);
            }
            closeSettingsDrawer(false);
            syncOverlayStyles(config);
            syncBadgeStyles(config);
            updateTriggerElement(config);

            const nextStruct = `${config.badgeEnabled}|${config.badgePosition}|${config.externalOnly}|${config.filterVisual}|${config.unwrapRedirects}|${config.rewriteLinks}|${config.stripTrackers}|${config.blacklist}`;
            if (prevStruct !== nextStruct) resetAndRescan();
            else refreshAllBadgesInPlace();

            showToast(`✅ ${t('toastSettingsSaved')} (${i18n.locale})`);
        });
    }

    function openSettingsDrawer() {
        renderSettingsDrawer();
        drawer.style.display = 'flex';
        // Lazily refresh SW cache stats so the Cached Domains tile never stays stale across tabs
        sendBg({ type: 'LS_GET_CONFIG', navLangs: getNavLangs(), docLang: getDocLang() }).then((res) => {
            if (typeof res?.cacheCount === 'number') {
                swCacheCount = res.cacheCount;
                const cv = drawer.querySelector('#ls-studio-cache-val');
                if (cv && drawer.style.display === 'flex') {
                    cv.textContent = String(Math.max(domainCache.size, swCacheCount));
                }
            }
        });
    }

    // Draggable Floating Trigger (`chrome.storage.local` persistence — NEVER sync!)
    let isDraggingTrigger = false;
    let dragStartX = 0, dragStartY = 0, initialLeft = 0, initialTop = 0, hasMovedTrigger = false;
    let suppressNextTriggerClick = false;
    let suppressClickTimer = null;

    function getTriggerClampBounds() {
        const vw = Math.min(window.innerWidth || 0, document.documentElement?.clientWidth || window.innerWidth || 0) || window.innerWidth;
        const vh = Math.min(window.innerHeight || 0, document.documentElement?.clientHeight || window.innerHeight || 0) || window.innerHeight;
        const r = triggerEl.getBoundingClientRect();
        const w = Math.ceil(r.width || triggerEl.offsetWidth || 110);
        const h = Math.ceil(r.height || triggerEl.offsetHeight || 32);
        return {
            maxX: Math.max(8, vw - w - 8),
            maxY: Math.max(8, vh - h - 8)
        };
    }

    function clampTriggerToViewport() {
        if (triggerEl.classList.contains('style-dock') || triggerEl.classList.contains('style-hidden')) return;
        const leftPx = parseFloat(triggerEl.style.left);
        const topPx = parseFloat(triggerEl.style.top);
        if (!Number.isFinite(leftPx) || !Number.isFinite(topPx)) return;
        const { maxX, maxY } = getTriggerClampBounds();
        const clampedX = Math.max(8, Math.min(maxX, leftPx));
        const clampedY = Math.max(8, Math.min(maxY, topPx));
        triggerEl.style.left = `${Math.floor(clampedX)}px`;
        triggerEl.style.top = `${Math.floor(clampedY)}px`;
        triggerEl.style.right = 'auto';
        triggerEl.style.bottom = 'auto';
    }

    async function hydrateTriggerPosAndOnboarding() {
        try {
            if (chrome.storage?.local) {
                const res = await chrome.storage.local.get([LOCAL_TRIGGER_POS_KEY, LOCAL_ONBOARDING_KEY]);
                const pos = res && res[LOCAL_TRIGGER_POS_KEY];
                if (pos && pos.left && pos.top) {
                    const lx = parseFloat(pos.left);
                    const ty = parseFloat(pos.top);
                    if (Number.isFinite(lx) && Number.isFinite(ty)) {
                        triggerEl.style.left = `${Math.round(lx)}px`;
                        triggerEl.style.top = `${Math.round(ty)}px`;
                        triggerEl.style.right = 'auto';
                        triggerEl.style.bottom = 'auto';
                    } else {
                        triggerEl.style.right = '20px';
                        triggerEl.style.bottom = '20px';
                    }
                } else {
                    triggerEl.style.right = '20px';
                    triggerEl.style.bottom = '20px';
                }
                onboardingDismissed = Boolean(res && res[LOCAL_ONBOARDING_KEY]);
                return;
            }
        } catch (e) {}
        triggerEl.style.right = '20px';
        triggerEl.style.bottom = '20px';
    }

    function finishTriggerDrag(persist = true) {
        if (!isDraggingTrigger) return;
        isDraggingTrigger = false;
        triggerEl.style.transition = 'opacity 0.18s ease, transform 0.18s ease, border-color 0.18s ease';
        if (hasMovedTrigger) {
            suppressNextTriggerClick = true;
            clearTimeout(suppressClickTimer);
            suppressClickTimer = setTimeout(() => { suppressNextTriggerClick = false; }, 60);
            if (persist) {
                try {
                    if (chrome.storage?.local) {
                        chrome.storage.local.set({
                            [LOCAL_TRIGGER_POS_KEY]: { left: triggerEl.style.left, top: triggerEl.style.top }
                        });
                    }
                } catch (e) {}
            }
        }
        hasMovedTrigger = false;
    }

    triggerEl.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        if (triggerEl.classList.contains('style-dock') || triggerEl.classList.contains('style-hidden')) return;
        e.preventDefault();
        isDraggingTrigger = true;
        hasMovedTrigger = false;
        suppressNextTriggerClick = false;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        const rect = triggerEl.getBoundingClientRect();
        const { dx, dy } = getOverlayViewportOffset();
        initialLeft = rect.left - dx;
        initialTop = rect.top - dy;
        triggerEl.style.transition = 'none';
    });

    window.addEventListener('mousemove', (e) => {
        if (!isDraggingTrigger) return;
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) hasMovedTrigger = true;
        if (!hasMovedTrigger) return;
        const { maxX, maxY } = getTriggerClampBounds();
        const newX = Math.max(8, Math.min(maxX, initialLeft + dx));
        const newY = Math.max(8, Math.min(maxY, initialTop + dy));
        triggerEl.style.left = `${Math.floor(newX)}px`;
        triggerEl.style.top = `${Math.floor(newY)}px`;
        triggerEl.style.right = 'auto';
        triggerEl.style.bottom = 'auto';
    });

    window.addEventListener('mouseup', () => finishTriggerDrag(true));
    window.addEventListener('blur', () => finishTriggerDrag(true));
    window.addEventListener('resize', clampTriggerToViewport, { passive: true });

    triggerEl.addEventListener('click', () => {
        if (suppressNextTriggerClick) {
            suppressNextTriggerClick = false;
            clearTimeout(suppressClickTimer);
            return;
        }
        if (drawer.style.display === 'flex') closeSettingsDrawer(true);
        else openSettingsDrawer();
    });

    // ---------------------------------------------------------------------------
    // Viewport-Batched Link Scanner (Bug Fix #4: Decoupled from badgeEnabled=false!)
    // ---------------------------------------------------------------------------
    let scanGen = 0;

    async function processLink(link) {
        if (!link || !link.isConnected) return;
        if (link.dataset.lsExtProcessed) return;
        const myGen = scanGen;
        link.dataset.lsExtProcessed = 'true';

        const isStale = () => (myGen !== scanGen || !link.isConnected);
        const resolved = resolveLinkStaticFromEl(link);
        if (isStale() || !resolved || !shouldProcessTarget(resolved.finalDomain)) return;

        // Always sanitize links (even impure visual links & even when badgeEnabled === false!)
        sanitizeLinkElement(link, resolved);

        const isImpure = isImpureVisualLink(link);
        let seenBlock = null;
        let seenNorm = '';
        let skipBadgeDuplicate = false;

        if (!isImpure && config.filterVisual) {
            const block = link.closest('.MjjYud, .g, .tF2Cxc, article');
            if (block) {
                const norm = resolved.cleanUrl || resolved.finalUrl;
                if (block._lsExtSeenUrls && block._lsExtSeenUrls.has(norm)) {
                    skipBadgeDuplicate = true;
                } else {
                    if (!block._lsExtSeenUrls) block._lsExtSeenUrls = new Set();
                    block._lsExtSeenUrls.add(norm);
                    seenBlock = block;
                    seenNorm = norm;
                }
            }
        }

        // Skip redundant DoH/SW resolution for duplicate visual links inside the same card if already cached
        if (isImpure && !config.badgeEnabled && domainCache.has(resolved.finalDomain)) {
            queueIntelReport(resolved, domainCache.get(resolved.finalDomain));
            return;
        }

        const bgRes = await sendBg({ type: 'LS_RESOLVE_DOMAIN', domain: resolved.finalDomain, enrichCity: false });
        if (isStale()) return;
        const rawInfo = bgRes?.ok ? bgRes.info : null;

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

        const info = mergeDomainCacheEntry(resolved.finalDomain, rawInfo);
        // Always feed War-Room & Toolbar telemetry even when badgeEnabled === false!
        queueIntelReport(resolved, info);

        // Only mount inline Shadow DOM badge when badgeEnabled is true, link is visually pure, not duplicate, and has country code
        if (!config.badgeEnabled || isImpure || skipBadgeDuplicate || !info.code) return;
        if (link._lsBadgeHost && link._lsBadgeHost.isConnected) return;

        const host = createShadowBadgeHost(link, resolved, info);
        insertBadgeHostForLink(link, host);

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
        document.querySelectorAll('a[href]:not([data-ls-ext-observed])').forEach(link => {
            link.dataset.lsExtObserved = 'true';
            pendingLinks.add(link);
        });
        if (pendingLinks.size > 0) scheduleIdleScan();
    }

    function refreshAllBadgesInPlace() {
        closeMorphOverlay(true);
        syncBadgeStyles(config);
        syncOverlayStyles(config);
        updateTriggerElement(config);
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
        syncBadgeStyles(config);
        syncOverlayStyles(config);
        updateTriggerElement(config);
        for (const host of Array.from(badgeHosts)) {
            if (host._lsLink && host._lsLink._lsBadgeHost === host) delete host._lsLink._lsBadgeHost;
            host.remove();
        }
        badgeHosts.clear();
        document.querySelectorAll('a[data-ls-ext-orig-href]').forEach(a => {
            restoreOriginalLinkHref(a);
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

    // Listen ONLY to privileged Extension Service Worker / Popup messages (NEVER webpage window events!)
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
        if (!msg || typeof msg !== 'object') return false;
        if (msg.type === 'LS_CONFIG_UPDATED' && msg.config) {
            if (msg.originSaveId && pendingStudioSaveIds.has(msg.originSaveId)) {
                pendingStudioSaveIds.delete(msg.originSaveId);
                sendResponse({ ok: true });
                return false;
            }
            const prevStruct = `${config.badgeEnabled}|${config.badgePosition}|${config.externalOnly}|${config.filterVisual}|${config.unwrapRedirects}|${config.rewriteLinks}|${config.stripTrackers}|${config.blacklist}`;
            config = normalizeExtensionConfig(msg.config);
            if (msg.i18n) {
                applyI18nPayload(msg.i18n);
            } else {
                sendBg({ type: 'LS_GET_I18N_DICT', lang: config.lang, customLangInput: config.customLangInput, navLangs: getNavLangs(), docLang: getDocLang() })
                    .then(r => { if (r?.ok && r.i18n) { applyI18nPayload(r.i18n); refreshAllBadgesInPlace(); } });
            }
            const nextStruct = `${config.badgeEnabled}|${config.badgePosition}|${config.externalOnly}|${config.filterVisual}|${config.unwrapRedirects}|${config.rewriteLinks}|${config.stripTrackers}|${config.blacklist}`;
            if (prevStruct !== nextStruct) resetAndRescan();
            else refreshAllBadgesInPlace();
            if (drawer.style.display === 'flex' && !draftDirty) renderSettingsDrawer();
            sendResponse({ ok: true });
        } else if (msg.type === 'LS_I18N_UPDATED' && msg.i18n) {
            applyI18nPayload(msg.i18n);
            refreshAllBadgesInPlace();
            if (drawer.style.display === 'flex' && !draftDirty) renderSettingsDrawer();
            sendResponse({ ok: true });
        } else if (msg.type === 'LS_DOMAIN_ENRICHED' && msg.domain && msg.info) {
            applyEnrichedDomainInfo(msg.domain, msg.info);
            sendResponse({ ok: true });
        } else if (msg.type === 'LS_CLEAR_PAGE_CACHE') {
            // BUG FIX #3: Cross-tab full page cache invalidation & rescan!
            domainCache.clear();
            shortenerCache.clear();
            cityEnrichInflight.clear();
            swCacheCount = 0;
            const cv = drawer.querySelector('#ls-studio-cache-val');
            if (cv && drawer.style.display === 'flex') cv.textContent = '0';
            resetAndRescan();
            sendResponse({ ok: true });
        } else if (msg.type === 'LS_RESCAN') {
            resetAndRescan();
            sendResponse({ ok: true });
        } else if (msg.type === 'LS_OPEN_STUDIO') {
            openSettingsDrawer();
            sendResponse({ ok: true });
        } else if (msg.type === 'LS_TOGGLE_STUDIO') {
            if (drawer.style.display === 'flex') closeSettingsDrawer(true);
            else openSettingsDrawer();
            sendResponse({ ok: true });
        } else if (msg.type === 'LS_EXPORT_HTML_WARROOM') {
            exportPageReport('html');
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
        await hydrateTriggerPosAndOnboarding();
        const res = await sendBg({
            type: 'LS_GET_CONFIG',
            navLangs: getNavLangs(),
            docLang: getDocLang()
        });
        if (res?.ok && res.config) {
            config = normalizeExtensionConfig(res.config);
        }
        if (res?.dbStats?.rangeCount) swDbRangeCount = res.dbStats.rangeCount;
        if (typeof res?.cacheCount === 'number') swCacheCount = res.cacheCount;
        applyI18nPayload(res?.i18n || null);
        syncBadgeStyles(config);
        syncOverlayStyles(config);
        updateTriggerElement(config);
        scanPageLinks();
        domObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
    })();
})();

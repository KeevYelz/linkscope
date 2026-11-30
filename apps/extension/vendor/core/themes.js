// LinkScope Core — 5 Themes, Palette Resolver, Localization Helpers & Default Extension Config

import { safeAccentColor } from './security.js';
import { DEFAULT_MORPH_CONFIG, normalizeMorphConfig } from './badge-morph.js';

export const ACCENT_SWATCHES = Object.freeze([
    '#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4'
]);

export const DEFAULT_EXTENSION_CONFIG = Object.freeze({
    // Inline badge settings + Kinetic Adaptive Morphing Badge
    badgeEnabled: true,
    badgePosition: 'after',
    ...DEFAULT_MORPH_CONFIG,

    // Hover card settings
    hoverMode: 'always',          // 'always' | 'badge_only' | 'alt_only' | 'disabled'
    hoverDelay: 160,
    cardDensity: 'standard',      // 'compact' | 'standard' | 'wide'
    cardShowHops: true,
    cardShowCname: true,
    cardShowIsp: true,
    cardShowShodan: true,
    cardShowActions: true,
    cardShowTips: true,

    // Theme & visual customization
    uiTheme: 'auto',              // 'auto' | 'obsidian' | 'frosted' | 'cyber' | 'minimal'
    accentColor: '#3b82f6',
    badgeTheme: 'auto',           // 'auto' | 'dark' | 'light' | 'glass'
    badgeFontSize: 11,
    badgeRadius: 6,
    badgeOpacity: 0.95,
    triggerStyle: 'dock',         // 'dock' | 'pill' | 'dot' | 'hidden'

    // Redirects, network & security
    dohProvider: 'google',        // 'google' | 'cloudflare' | 'dohpub'
    unwrapRedirects: true,
    probeShorteners: true,
    rewriteLinks: true,
    stripTrackers: true,
    filterVisual: true,
    externalOnly: true,
    detectPhishing: true,
    enrichCityOnline: true,       // Offline 0ms first; optional on-hover city/Shodan enrichment
    blacklist: 'facebook.com',

    // Localization
    lang: 'auto',
    customLangInput: '',          // Optional custom BCP-47 tag (e.g. zh-HK, ar-EG, gsw)
    nameFormat: 'local',          // 'local' | 'bilingual' | 'en' | 'code'
    i18nRelayUrl: ''              // Optional user-configured HTTPS translation relay URL (Phase 3 / custom dialects)
});

export function safeHttpsRelayUrl(url) {
    if (typeof url !== 'string') return '';
    const trimmed = url.trim().slice(0, 256);
    if (!trimmed) return '';
    try {
        const u = new URL(trimmed);
        if (u.protocol !== 'https:') return '';
        return u.toString();
    } catch (e) {
        return '';
    }
}

export function normalizeExtensionConfig(raw) {
    const safeRaw = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    const merged = { ...DEFAULT_EXTENSION_CONFIG };
    for (const key of Object.keys(DEFAULT_EXTENSION_CONFIG)) {
        if (Object.prototype.hasOwnProperty.call(safeRaw, key) && safeRaw[key] !== undefined) {
            merged[key] = safeRaw[key];
        }
    }
    Object.assign(merged, normalizeMorphConfig(merged));
    if (merged.dohProvider === 'quad9') merged.dohProvider = 'dohpub';
    if (!['google', 'cloudflare', 'dohpub'].includes(merged.dohProvider)) merged.dohProvider = 'google';
    if (!['after', 'before'].includes(merged.badgePosition)) merged.badgePosition = 'after';
    if (!['always', 'badge_only', 'alt_only', 'disabled'].includes(merged.hoverMode)) merged.hoverMode = 'always';
    if (!['compact', 'standard', 'wide'].includes(merged.cardDensity)) merged.cardDensity = 'standard';
    if (!['local', 'bilingual', 'en', 'code'].includes(merged.nameFormat)) merged.nameFormat = 'local';
    if (!['auto', 'obsidian', 'frosted', 'cyber', 'minimal'].includes(merged.uiTheme)) merged.uiTheme = 'auto';
    if (!['auto', 'dark', 'light', 'glass'].includes(merged.badgeTheme)) merged.badgeTheme = 'auto';
    if (!['dock', 'pill', 'dot', 'hidden'].includes(merged.triggerStyle)) merged.triggerStyle = 'dock';
    if (!merged.badgeEnabled && merged.hoverMode === 'badge_only') merged.hoverMode = 'always';
    if (typeof merged.blacklist !== 'string') merged.blacklist = DEFAULT_EXTENSION_CONFIG.blacklist;
    if (typeof merged.lang !== 'string' || !merged.lang.trim()) merged.lang = 'auto';
    else {
        const cleanedLang = merged.lang.trim().replace(/_/g, '-').slice(0, 32);
        merged.lang = /^(?:auto|[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*)$/.test(cleanedLang) ? cleanedLang : 'auto';
    }
    if (typeof merged.customLangInput !== 'string') merged.customLangInput = '';
    else {
        const cleanedCustom = merged.customLangInput.trim().replace(/_/g, '-').slice(0, 32);
        merged.customLangInput = /^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(cleanedCustom) ? cleanedCustom : '';
    }
    merged.i18nRelayUrl = safeHttpsRelayUrl(merged.i18nRelayUrl);
    merged.accentColor = safeAccentColor(merged.accentColor);

    const numDelay = Number(merged.hoverDelay);
    merged.hoverDelay = Math.min(1000, Math.max(0, Number.isFinite(numDelay) ? numDelay : 160));
    const numFont = Number(merged.badgeFontSize);
    merged.badgeFontSize = Math.min(16, Math.max(9, Number.isFinite(numFont) ? numFont : 11));
    const numRadius = Number(merged.badgeRadius);
    merged.badgeRadius = Math.min(16, Math.max(0, Number.isFinite(numRadius) ? numRadius : 6));
    const numOpacity = Number(merged.badgeOpacity);
    merged.badgeOpacity = Math.min(1, Math.max(0.4, Number.isFinite(numOpacity) ? numOpacity : 0.95));
    return merged;
}

export function getResolvedThemePalette(cfg = {}, isDarkHint = true) {
    let theme = cfg.uiTheme || 'auto';
    if (theme === 'auto') {
        theme = isDarkHint ? 'obsidian' : 'frosted';
    }
    const accent = safeAccentColor(cfg.accentColor);
    if (theme === 'frosted') {
        return {
            name: 'frosted',
            bg: 'rgba(255, 255, 255, 0.96)',
            bgSub: '#f1f5f9',
            bgInput: '#ffffff',
            fg: '#0f172a',
            fgMuted: '#475569',
            border: '#cbd5e1',
            cardShadow: '0 18px 42px rgba(15, 23, 42, 0.16)',
            accent,
            scheme: 'light'
        };
    }
    if (theme === 'cyber') {
        return {
            name: 'cyber',
            bg: 'rgba(10, 11, 26, 0.97)',
            bgSub: 'rgba(23, 25, 54, 0.92)',
            bgInput: '#12142b',
            fg: '#e2e8f0',
            fgMuted: '#94a3b8',
            border: 'rgba(139, 92, 246, 0.42)',
            cardShadow: '0 0 28px rgba(139, 92, 246, 0.25), 0 20px 48px rgba(0,0,0,0.65)',
            accent,
            scheme: 'dark'
        };
    }
    if (theme === 'minimal') {
        return {
            name: 'minimal',
            bg: '#18181b',
            bgSub: '#27272a',
            bgInput: '#27272a',
            fg: '#f4f4f5',
            fgMuted: '#a1a1aa',
            border: '#3f3f46',
            cardShadow: '0 16px 36px rgba(0,0,0,0.5)',
            accent,
            scheme: 'dark'
        };
    }
    return {
        name: 'obsidian',
        bg: 'rgba(15, 23, 42, 0.97)',
        bgSub: 'rgba(30, 41, 59, 0.88)',
        bgInput: '#1e293b',
        fg: '#f8fafc',
        fgMuted: '#94a3b8',
        border: 'rgba(255, 255, 255, 0.14)',
        cardShadow: '0 20px 50px rgba(0, 0, 0, 0.55)',
        accent,
        scheme: 'dark'
    };
}

const regionMemo = new Map();
export function getRegionDisplayName(lang, upperCode) {
    const key = String(lang || 'en');
    let resolver = regionMemo.get(key);
    if (resolver === undefined) {
        try { resolver = new Intl.DisplayNames([key], { type: 'region' }); } catch (e) { resolver = null; }
        regionMemo.set(key, resolver);
    }
    if (!resolver) return '';
    try { return resolver.of(upperCode) || ''; } catch (e) { return ''; }
}

export function formatCountryName(code, rawCountryEn = '', { lang = 'en', nameFormat = 'local', unknownLabel = 'Unknown' } = {}) {
    if (!code) return rawCountryEn || unknownLabel;
    const upper = String(code).trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(upper)) return rawCountryEn || unknownLabel;
    if (nameFormat === 'code') return upper;
    const enName = getRegionDisplayName('en', upper) || rawCountryEn || upper;
    if (nameFormat === 'en') return enName;
    const localName = getRegionDisplayName(lang, upper) || enName;
    if (nameFormat === 'bilingual' && enName && enName.toLowerCase() !== localName.toLowerCase()) {
        return `${localName} (${enName})`;
    }
    return localName;
}

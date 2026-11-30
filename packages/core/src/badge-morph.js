// LinkScope Core — Kinetic Adaptive Morphing Badge Engine (Normal Mode <-> Expanded Mode)
// Solves long inline badge clutter with two-state configurable fields, triggers, spring animations & aesthetics.

import { escHtml, safeAccentColor } from './security.js';
import { renderCountryFlagSvg } from './flags.js';

export const BADGE_FIELD_KEYS = ['flag', 'country', 'city', 'ip', 'cloud', 'ping'];

export const MORPH_TRIGGERS = ['hover_badge', 'hover_link', 'alt_hover', 'click_toggle', 'always_expanded', 'off'];
export const MORPH_ANIMS = ['glide', 'snap', 'cinematic', 'instant'];
export const MORPH_STYLES = ['aurora', 'prism', 'neon', 'minimal'];

export const DEFAULT_MORPH_CONFIG = Object.freeze({
    // Normal (resting) mode segments
    badgeFlag: true,
    badgeCountry: true,
    badgeCity: false,
    badgeIp: false,
    badgeCloud: false,
    badgePing: false,

    // Expanded (morphed) mode segments
    badgeExpandFlag: true,
    badgeExpandCountry: true,
    badgeExpandCity: true,
    badgeExpandIp: true,
    badgeExpandCloud: true,
    badgeExpandPing: true,

    // Trigger condition, animation curve & aesthetic
    badgeMorphTrigger: 'hover_badge', // 'hover_badge' | 'hover_link' | 'alt_hover' | 'click_toggle' | 'always_expanded' | 'off'
    badgeMorphAnim: 'glide',          // 'glide' | 'snap' | 'cinematic' | 'instant'
    badgeMorphStyle: 'aurora'         // 'aurora' | 'prism' | 'neon' | 'minimal'
});

export const MORPH_PRESETS = Object.freeze({
    stealth_full: {
        id: 'stealth_full',
        badgeFlag: true, badgeCountry: false, badgeCity: false, badgeIp: false, badgeCloud: false, badgePing: false,
        badgeExpandFlag: true, badgeExpandCountry: true, badgeExpandCity: true, badgeExpandIp: true, badgeExpandCloud: true, badgeExpandPing: true,
        badgeMorphTrigger: 'hover_badge',
        badgeMorphAnim: 'glide',
        badgeMorphStyle: 'aurora'
    },
    country_telemetry: {
        id: 'country_telemetry',
        badgeFlag: true, badgeCountry: true, badgeCity: false, badgeIp: false, badgeCloud: false, badgePing: false,
        badgeExpandFlag: true, badgeExpandCountry: true, badgeExpandCity: true, badgeExpandIp: true, badgeExpandCloud: true, badgeExpandPing: true,
        badgeMorphTrigger: 'hover_badge',
        badgeMorphAnim: 'glide',
        badgeMorphStyle: 'prism'
    },
    cyber_swap: {
        id: 'cyber_swap',
        badgeFlag: true, badgeCountry: true, badgeCity: false, badgeIp: false, badgeCloud: false, badgePing: false,
        badgeExpandFlag: true, badgeExpandCountry: false, badgeExpandCity: false, badgeExpandIp: true, badgeExpandCloud: true, badgeExpandPing: true,
        badgeMorphTrigger: 'hover_link',
        badgeMorphAnim: 'snap',
        badgeMorphStyle: 'neon'
    },
    classic_static: {
        id: 'classic_static',
        badgeFlag: true, badgeCountry: true, badgeCity: false, badgeIp: false, badgeCloud: false, badgePing: false,
        badgeExpandFlag: true, badgeExpandCountry: true, badgeExpandCity: false, badgeExpandIp: false, badgeExpandCloud: false, badgeExpandPing: false,
        badgeMorphTrigger: 'off',
        badgeMorphAnim: 'instant',
        badgeMorphStyle: 'minimal'
    }
});

export function normalizeMorphConfig(cfg = {}) {
    const out = Object.assign({}, DEFAULT_MORPH_CONFIG, cfg || {});
    if (!MORPH_TRIGGERS.includes(out.badgeMorphTrigger)) out.badgeMorphTrigger = DEFAULT_MORPH_CONFIG.badgeMorphTrigger;
    if (!MORPH_ANIMS.includes(out.badgeMorphAnim)) out.badgeMorphAnim = DEFAULT_MORPH_CONFIG.badgeMorphAnim;
    if (!MORPH_STYLES.includes(out.badgeMorphStyle)) out.badgeMorphStyle = DEFAULT_MORPH_CONFIG.badgeMorphStyle;
    return out;
}

/**
 * Compute exact diff plan between Normal Mode fields and Expanded Mode fields.
 * Guarantees mathematically zero orphan separators across all 4,096 combinations.
 */
export function computeBadgeMorphPlan(cfg = {}) {
    const c = normalizeMorphConfig(cfg);
    const trigger = c.badgeMorphTrigger;

    const normalSet = {
        flag: Boolean(c.badgeFlag),
        country: Boolean(c.badgeCountry),
        city: Boolean(c.badgeCity),
        ip: Boolean(c.badgeIp),
        cloud: Boolean(c.badgeCloud),
        ping: Boolean(c.badgePing)
    };
    const expandSet = {
        flag: Boolean(c.badgeExpandFlag),
        country: Boolean(c.badgeExpandCountry),
        city: Boolean(c.badgeExpandCity),
        ip: Boolean(c.badgeExpandIp),
        cloud: Boolean(c.badgeExpandCloud),
        ping: Boolean(c.badgeExpandPing)
    };

    // Fallback if user unchecked every single normal field
    if (!BADGE_FIELD_KEYS.some(k => normalSet[k])) normalSet.flag = true;
    if (!BADGE_FIELD_KEYS.some(k => expandSet[k])) expandSet.flag = true;

    const activeNormal = trigger === 'always_expanded' ? expandSet : normalSet;
    const activeExpand = trigger === 'off' ? normalSet : expandSet;

    const states = {};
    let hasDelta = false;
    for (const k of BADGE_FIELD_KEYS) {
        const inN = activeNormal[k];
        const inE = activeExpand[k];
        if (inN && inE) states[k] = 'shared';
        else if (inN && !inE) { states[k] = 'normal'; hasDelta = true; }
        else if (!inN && inE) { states[k] = 'expand'; hasDelta = true; }
        else states[k] = 'none';
    }

    return {
        trigger,
        anim: c.badgeMorphAnim,
        style: c.badgeMorphStyle,
        canMorph: trigger !== 'off' && trigger !== 'always_expanded' && hasDelta,
        states
    };
}

/**
 * Render Kinetic Adaptive Morphing Badge HTML.
 * - opts.renderState === 'resting': renders ONLY the static resting-state inline pill
 *   (mathematically 0px reflow in document flow; expanded state renders in detached floating overlay).
 * - opts.renderState === 'dual' (default): renders dual-state CSS Grid 0fr <-> 1fr tracks
 *   (used inside the detached floating overlay pill for smooth glide/snap/cinematic morphing,
 *   and for interactive sandbox previews).
 */
export function renderMorphBadgeHtml(info, cfg = {}, opts = {}) {
    if (!info || !info.code) return '';
    const plan = computeBadgeMorphPlan(cfg);
    const renderState = opts.renderState || 'dual';
    const isRestingOnly = renderState === 'resting';
    const formatCountry = typeof opts.formatCountry === 'function'
        ? opts.formatCountry
        : (code, raw) => raw || String(code || '').toUpperCase();
    const encryptTip = opts.encryptTip || 'Unencrypted HTTP link';
    const isHttp = Boolean(opts.isHttp);
    const flagW = opts.flagWidth || 16;
    const flagH = opts.flagHeight || 11;

    const flagSvg = renderCountryFlagSvg(info.code, { width: flagW, height: flagH, className: 'ls-flag-svg' });

    // Resolve concrete text values for each text field (auto-deduplicate city-states in any locale, e.g., 新加坡 · Singapore)
    const countryStr = formatCountry(info.code, info.rawCountry);
    const rawCity = (info.city && info.city !== '-') ? String(info.city).trim() : '';
    const countryVisibleInSameMode = plan.states.country !== 'none' && (plan.states.country === 'shared' || plan.states.country === plan.states.city);
    const cityLower = rawCity.toLowerCase();
    const matchesLocalizedCountry = Boolean(countryStr && cityLower === String(countryStr).trim().toLowerCase());
    const matchesRawCountry = Boolean(info.rawCountry && cityLower === String(info.rawCountry).trim().toLowerCase());
    const cityStr = (rawCity && !(countryVisibleInSameMode && (matchesLocalizedCountry || matchesRawCountry))) ? rawCity : '';

    const allTextEntries = [
        { key: 'country', val: countryStr, cls: 'ls-seg-country' },
        { key: 'city', val: cityStr, cls: 'ls-seg-city' },
        { key: 'ip', val: info.ip || '', cls: 'ls-seg-ip' },
        { key: 'cloud', val: info.provider ? info.provider.name : '', cls: 'ls-seg-cloud' },
        { key: 'ping', val: (typeof info.ping === 'number' && info.ping >= 0) ? `${info.ping}ms` : '', cls: 'ls-seg-ping' }
    ].filter(entry => entry.val && plan.states[entry.key] !== 'none');

    const flagState = plan.states.flag;
    const hasActualMorphDelta = (flagState === 'normal' || flagState === 'expand') ||
        allTextEntries.some(e => plan.states[e.key] === 'normal' || plan.states[e.key] === 'expand');

    const parts = [];

    if (isRestingOnly) {
        // Static resting-state pill — zero expandable tracks, 100% immutable geometry in host flow
        const showFlag = flagState === 'shared' || flagState === 'normal';
        const restingTextEntries = allTextEntries.filter(e => plan.states[e.key] === 'shared' || plan.states[e.key] === 'normal');

        if (showFlag) {
            parts.push(`<span class="ls-flag-slot">${flagSvg}</span>`);
        }
        if (restingTextEntries.length > 0) {
            const segHtml = restingTextEntries.map((entry, idx) => {
                const sep = idx > 0 ? '<span class="ls-sep notranslate" translate="no">·</span>' : '';
                return `${sep}<span class="ls-seg ${entry.cls} notranslate" translate="no">${escHtml(entry.val)}</span>`;
            });
            const textWrapCls = showFlag ? 'ls-badge-text notranslate' : 'ls-badge-text ls-badge-text-no-gap notranslate';
            parts.push(`<span class="${textWrapCls}" translate="no">${segHtml.join('')}</span>`);
        }
    } else {
        // Dual-state tracks (used inside detached floating overlay pill for smooth morph animation)
        if (flagState === 'shared') {
            parts.push(`<span class="ls-flag-slot">${flagSvg}</span>`);
        } else if (flagState === 'normal') {
            parts.push(`<span class="ls-mtrack ls-mtrack-normal ls-flag-track"><span class="ls-mtrack-inner"><span class="ls-flag-slot">${flagSvg}</span></span></span>`);
        } else if (flagState === 'expand') {
            parts.push(`<span class="ls-mtrack ls-mtrack-expand ls-flag-track"><span class="ls-mtrack-inner"><span class="ls-flag-slot">${flagSvg}</span></span></span>`);
        }

        // Text segments with zero-orphan separator logic
        if (allTextEntries.length > 0) {
            let seenNormalText = false;
            let seenExpandText = false;
            const segHtml = [];

            for (const entry of allTextEntries) {
                const st = plan.states[entry.key];
                const needSepInNormal = seenNormalText;
                const needSepInExpand = seenExpandText;
                const escapedVal = escHtml(entry.val);

                if (st === 'shared') {
                    let sepPrefix = '';
                    if (needSepInNormal && needSepInExpand) {
                        sepPrefix = '<span class="ls-sep notranslate" translate="no">·</span>';
                    } else if (!needSepInNormal && needSepInExpand) {
                        sepPrefix = '<span class="ls-mtrack ls-mtrack-expand"><span class="ls-mtrack-inner"><span class="ls-sep notranslate" translate="no">·</span></span></span>';
                    } else if (needSepInNormal && !needSepInExpand) {
                        sepPrefix = '<span class="ls-mtrack ls-mtrack-normal"><span class="ls-mtrack-inner"><span class="ls-sep notranslate" translate="no">·</span></span></span>';
                    }
                    segHtml.push(`${sepPrefix}<span class="ls-seg ${entry.cls} notranslate" translate="no">${escapedVal}</span>`);
                    seenNormalText = true;
                    seenExpandText = true;
                } else if (st === 'normal') {
                    const sep = needSepInNormal ? '<span class="ls-sep notranslate" translate="no">·</span>' : '';
                    segHtml.push(`<span class="ls-mtrack ls-mtrack-normal"><span class="ls-mtrack-inner">${sep}<span class="ls-seg ${entry.cls} notranslate" translate="no">${escapedVal}</span></span></span>`);
                    seenNormalText = true;
                } else if (st === 'expand') {
                    const sep = needSepInExpand ? '<span class="ls-sep notranslate" translate="no">·</span>' : '';
                    segHtml.push(`<span class="ls-mtrack ls-mtrack-expand"><span class="ls-mtrack-inner">${sep}<span class="ls-seg ${entry.cls} notranslate" translate="no">${escapedVal}</span></span></span>`);
                    seenExpandText = true;
                }
            }

            // Exact flag-to-text gap across all 16 combinations of (flagState x hasNormalText x hasExpandText)
            const hasNormalText = allTextEntries.some(e => plan.states[e.key] === 'shared' || plan.states[e.key] === 'normal');
            const hasExpandText = allTextEntries.some(e => plan.states[e.key] === 'shared' || plan.states[e.key] === 'expand');
            const gapNormal = hasNormalText && (flagState === 'shared' || flagState === 'normal');
            const gapExpand = hasExpandText && (flagState === 'shared' || flagState === 'expand');
            let textWrapCls = 'ls-badge-text notranslate';
            if (gapNormal && !gapExpand) textWrapCls = 'ls-badge-text ls-badge-text-normal-only notranslate';
            else if (!gapNormal && gapExpand) textWrapCls = 'ls-badge-text ls-badge-text-expand-only notranslate';
            else if (!gapNormal && !gapExpand) textWrapCls = 'ls-badge-text ls-badge-text-no-gap notranslate';
            parts.push(`<span class="${textWrapCls}" translate="no">${segHtml.join('')}</span>`);
        }
    }

    if (isHttp) {
        parts.push(`<span class="ls-http-warn notranslate" translate="no" title="${escHtml(encryptTip)}">🔓</span>`);
    }

    const cveCount = info.shodan && Array.isArray(info.shodan.vulns) ? info.shodan.vulns.length : 0;
    if (cveCount > 0) {
        parts.push(`<span class="ls-cve-dot" title="${cveCount} Shodan CVE(s)"></span>`);
    }

    if (plan.canMorph && hasActualMorphDelta && !opts.hideMorphAffordance) {
        parts.push(`<span class="ls-morph-cue" aria-hidden="true">›</span>`);
    }

    if (parts.length === 0) {
        parts.push(`<span class="ls-flag-slot">${flagSvg}</span>`);
    }

    return parts.join('');
}

/**
 * Returns true if morphing this specific badge info under cfg produces any visible field delta
 * (or if city enrichment is pending for an expanded-mode city field).
 */
export function hasBadgeMorphDelta(info, cfg = {}, opts = {}) {
    if (!info || !info.code) return false;
    const plan = computeBadgeMorphPlan(cfg);
    if (!plan.canMorph) return false;
    if (plan.states.flag === 'normal' || plan.states.flag === 'expand') return true;
    const formatCountry = typeof opts.formatCountry === 'function'
        ? opts.formatCountry
        : (code, raw) => raw || String(code || '').toUpperCase();
    const countryStr = formatCountry(info.code, info.rawCountry);
    const rawCity = (info.city && info.city !== '-') ? String(info.city).trim() : '';
    const countryVisibleInSameMode = plan.states.country !== 'none' && (plan.states.country === 'shared' || plan.states.country === plan.states.city);
    const cityLower = rawCity.toLowerCase();
    const matchesLocalizedCountry = Boolean(countryStr && cityLower === String(countryStr).trim().toLowerCase());
    const matchesRawCountry = Boolean(info.rawCountry && cityLower === String(info.rawCountry).trim().toLowerCase());
    const cityStr = (rawCity && !(countryVisibleInSameMode && (matchesLocalizedCountry || matchesRawCountry))) ? rawCity : '';
    const values = {
        country: countryStr,
        city: cityStr,
        ip: info.ip || '',
        cloud: info.provider ? info.provider.name : '',
        ping: (typeof info.ping === 'number' && info.ping >= 0) ? `${info.ping}ms` : ''
    };
    for (const k of ['country', 'city', 'ip', 'cloud', 'ping']) {
        if ((plan.states[k] === 'normal' || plan.states[k] === 'expand') && values[k]) return true;
    }
    return false;
}

export function getMorphAnimTokens(anim = 'glide') {
    switch (anim) {
        case 'snap':
            return { dur: '185ms', ease: 'cubic-bezier(0.34, 1.48, 0.64, 1)', opDur: '140ms' };
        case 'cinematic':
            return { dur: '380ms', ease: 'cubic-bezier(0.16, 1, 0.3, 1)', opDur: '280ms' };
        case 'instant':
            return { dur: '0ms', ease: 'linear', opDur: '0ms' };
        case 'glide':
        default:
            return { dur: '260ms', ease: 'cubic-bezier(0.22, 1, 0.36, 1)', opDur: '200ms' };
    }
}

/**
 * Generate full inline badge CSS including Kinetic Morphing tracks, 4 animations, and 4 aesthetics.
 * Works identically inside Shadow DOM (MV3 Extension) or Light DOM (UserScript).
 */
export function buildMorphBadgeCss(cfg = {}, { darkPage = true, shadowScoped = false } = {}) {
    const c = normalizeMorphConfig(cfg);
    const mode = c.badgeTheme === 'auto' ? (darkPage ? 'dark' : 'light') : (c.badgeTheme || 'dark');
    const accent = safeAccentColor(c.accentColor);
    const numFont = Number(c.badgeFontSize);
    const fontSize = Math.min(16, Math.max(9, Number.isFinite(numFont) ? numFont : 11));
    const numRad = Number(c.badgeRadius);
    const radius = Math.min(16, Math.max(0, Number.isFinite(numRad) ? numRad : 5));
    const numOp = Number(c.badgeOpacity);
    const opacity = Math.min(1, Math.max(0.4, Number.isFinite(numOp) ? numOp : 0.95));
    const anim = getMorphAnimTokens(c.badgeMorphAnim);
    const style = c.badgeMorphStyle || 'aurora';
    const imp = shadowScoped ? '' : ' !important';

    let bg = '#f8fafc', fg = '#1e293b', border = '#cbd5e1', hoverBg = '#eef2f6';
    if (mode === 'dark') {
        bg = '#1e293b';
        fg = '#e2e8f0';
        border = '#334155';
        hoverBg = '#283548';
    } else if (mode === 'glass') {
        bg = darkPage ? 'rgba(30, 41, 59, 0.68)' : 'rgba(248, 250, 252, 0.78)';
        fg = darkPage ? '#f1f5f9' : '#0f172a';
        border = darkPage ? 'rgba(148, 163, 184, 0.32)' : 'rgba(100, 116, 139, 0.32)';
        hoverBg = darkPage ? 'rgba(30, 41, 59, 0.92)' : 'rgba(255, 255, 255, 0.95)';
    }

    // Aesthetic morphed state styling
    let morphedStyleCss = `
        border-color: ${accent}${imp};
        background: ${hoverBg}${imp};
        box-shadow: 0 4px 14px rgba(0,0,0,0.22), 0 0 0 1px ${accent}55, inset 0 1px 0 rgba(255,255,255,0.14)${imp};
    `;
    if (style === 'prism') {
        // Use inset box-shadow instead of border-left: 3px so border-box geometry never shifts by 2px
        morphedStyleCss = `
            border-color: ${accent}bb${imp};
            background: ${hoverBg}${imp};
            box-shadow: inset 3px 0 0 ${accent}, 0 5px 16px rgba(0,0,0,0.24), 0 0 0 1px ${accent}33${imp};
        `;
    } else if (style === 'neon') {
        morphedStyleCss = `
            border-color: ${accent}${imp};
            background: ${mode === 'light' ? '#ffffff' : '#0f172a'}${imp};
            box-shadow: 0 0 12px ${accent}66, 0 0 0 1px ${accent}aa, 0 4px 12px rgba(0,0,0,0.28)${imp};
        `;
    } else if (style === 'minimal') {
        morphedStyleCss = `
            border-color: ${accent}99${imp};
            background: ${hoverBg}${imp};
            box-shadow: 0 2px 6px rgba(0,0,0,0.12)${imp};
        `;
    }

    return `
        ${shadowScoped ? ':host { display: inline-flex; vertical-align: middle; align-items: center; line-height: 1; margin: 0 4px; direction: ltr; unicode-bidi: isolate; }' : ''}
        .ls-badge {
            display: inline-flex${imp};
            direction: ltr${imp};
            unicode-bidi: isolate${imp};
            align-items: center${imp};
            align-self: center${imp};
            flex: 0 0 auto${imp};
            width: auto${imp};
            height: auto${imp};
            max-height: 28px${imp};
            gap: 0px${imp};
            font-size: ${fontSize}px${imp};
            font-weight: 500${imp};
            font-style: normal${imp};
            font-variant-numeric: tabular-nums${imp};
            text-transform: none${imp};
            text-shadow: none${imp};
            text-indent: 0${imp};
            letter-spacing: 0.01em${imp};
            word-spacing: normal${imp};
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif${imp};
            padding: 2px 7px 2px 5.5px${imp};
            margin: ${shadowScoped ? '0' : '0 4px'}${imp};
            background: ${bg}${imp};
            color: ${fg}${imp};
            -webkit-text-fill-color: currentColor${imp};
            border-radius: ${radius}px${imp};
            border: 1px solid ${border}${imp};
            opacity: ${opacity}${imp};
            filter: none${imp};
            vertical-align: middle${imp};
            line-height: 1.3${imp};
            white-space: nowrap${imp};
            cursor: pointer${imp};
            user-select: none${imp};
            box-sizing: border-box${imp};
            box-shadow: 0 1px 2px rgba(0,0,0,0.08)${imp};
            backdrop-filter: ${mode === 'glass' ? 'blur(8px)' : 'none'}${imp};
            transition: opacity 150ms ease, background 180ms ease, border-color 180ms ease, box-shadow 200ms ease, padding ${anim.dur} ${anim.ease}${imp};
            text-decoration: none${imp};
            position: static${imp};
            float: none${imp};
            z-index: 2${imp};
        }
        .ls-badge:hover {
            opacity: 1${imp};
            border-color: ${accent}${imp};
            background: ${hoverBg}${imp};
            box-shadow: 0 3px 8px rgba(0,0,0,0.16), 0 0 0 1px ${accent}44${imp};
        }
        .ls-badge.ls-morphed,
        .ls-badge.ls-morph-hover-badge:hover {
            opacity: 1${imp};
            ${morphedStyleCss}
        }
        .ls-badge.ls-morph-overlay-pill {
            position: fixed${imp};
            margin: 0${imp};
            z-index: 2147483645${imp};
            pointer-events: auto${imp};
            will-change: transform, opacity${imp};
        }
        .ls-badge.ls-morph-overlay-pill.ls-morph-overlay-hidden {
            display: none${imp};
            pointer-events: none${imp};
        }
        .ls-badge.ls-redirected {
            border-left: 2.5px solid ${accent}${imp};
        }
        .ls-badge.ls-phishing {
            background: #fee2e2${imp};
            border-color: #ef4444${imp};
            color: #b91c1c${imp};
            font-weight: 700${imp};
        }
        .ls-badge .ls-flag-slot {
            display: inline-flex${imp};
            align-items: center${imp};
            margin: 0${imp};
            padding: 0${imp};
        }
        .ls-badge .ls-flag-svg {
            display: inline-block${imp};
            width: 16px${imp};
            height: 11px${imp};
            min-width: 16px${imp};
            max-width: 16px${imp};
            min-height: 11px${imp};
            max-height: 11px${imp};
            flex: 0 0 auto${imp};
            vertical-align: middle${imp};
            border-radius: 2px${imp};
            overflow: hidden${imp};
            box-shadow: 0 0 0 0.5px rgba(128,128,128,0.24), 0 1px 2px rgba(0,0,0,0.14)${imp};
            margin: 0${imp};
            padding: 0${imp};
            border: none${imp};
            outline: none${imp};
            background: transparent${imp};
            box-sizing: border-box${imp};
            transform: none${imp};
            filter: none${imp};
            opacity: 1${imp};
            stroke: none${imp};
            stroke-width: 0${imp};
            stroke-dasharray: none${imp};
            stroke-dashoffset: 0${imp};
            fill: none${imp};
            fill-opacity: 1${imp};
            stroke-opacity: 1${imp};
            position: static${imp};
            float: none${imp};
            visibility: visible${imp};
            clip-path: none${imp};
            mask: none${imp};
        }
        .ls-badge .ls-badge-text {
            display: inline-flex${imp};
            align-items: center${imp};
            gap: 0px${imp};
            font-variant-numeric: tabular-nums${imp};
            line-height: 1.25${imp};
            margin: 0 0 0 5px${imp};
            padding: 0${imp};
            transition: margin ${anim.dur} ${anim.ease}${imp};
        }
        .ls-badge .ls-badge-text.ls-badge-text-no-gap {
            margin: 0${imp};
        }
        .ls-badge .ls-badge-text.ls-badge-text-normal-only {
            margin: 0 0 0 5px${imp};
        }
        .ls-badge.ls-morphed .ls-badge-text.ls-badge-text-normal-only,
        .ls-badge.ls-morph-hover-badge:hover .ls-badge-text.ls-badge-text-normal-only {
            margin: 0${imp};
        }
        .ls-badge .ls-badge-text.ls-badge-text-expand-only {
            margin: 0${imp};
        }
        .ls-badge.ls-morphed .ls-badge-text.ls-badge-text-expand-only,
        .ls-badge.ls-morph-hover-badge:hover .ls-badge-text.ls-badge-text-expand-only {
            margin: 0 0 0 5px${imp};
        }
        .ls-badge .ls-seg {
            display: inline-flex${imp};
            align-items: center${imp};
            white-space: nowrap${imp};
        }
        .ls-badge .ls-seg-ip {
            font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace${imp};
            font-size: 0.94em${imp};
            opacity: 0.92${imp};
        }
        .ls-badge .ls-seg-ping {
            font-variant-numeric: tabular-nums${imp};
            opacity: 0.84${imp};
        }
        .ls-badge .ls-sep {
            display: inline-block${imp};
            opacity: 0.42${imp};
            font-size: 0.9em${imp};
            margin: 0 4px${imp};
            user-select: none${imp};
        }
        .ls-badge .ls-mtrack {
            display: inline-grid${imp};
            grid-template-columns: 0fr${imp};
            align-items: center${imp};
            opacity: 0${imp};
            transition: grid-template-columns ${anim.dur} ${anim.ease}, opacity ${anim.opDur} ease${imp};
            margin: 0${imp};
            padding: 0${imp};
        }
        .ls-badge .ls-mtrack-inner {
            overflow: hidden${imp};
            min-width: 0${imp};
            display: inline-flex${imp};
            align-items: center${imp};
            white-space: nowrap${imp};
            transform: translateX(-3px)${imp};
            transition: transform ${anim.dur} ${anim.ease}${imp};
        }
        .ls-badge .ls-mtrack-normal {
            grid-template-columns: 1fr${imp};
            opacity: 1${imp};
        }
        .ls-badge .ls-mtrack-normal > .ls-mtrack-inner {
            transform: translateX(0)${imp};
        }
        .ls-badge.ls-morphed .ls-mtrack-expand,
        .ls-badge.ls-morph-hover-badge:hover .ls-mtrack-expand {
            grid-template-columns: 1fr${imp};
            opacity: 1${imp};
        }
        .ls-badge.ls-morphed .ls-mtrack-expand > .ls-mtrack-inner,
        .ls-badge.ls-morph-hover-badge:hover .ls-mtrack-expand > .ls-mtrack-inner {
            transform: translateX(0)${imp};
        }
        .ls-badge.ls-morphed .ls-mtrack-normal,
        .ls-badge.ls-morph-hover-badge:hover .ls-mtrack-normal {
            grid-template-columns: 0fr${imp};
            opacity: 0${imp};
        }
        .ls-badge.ls-morphed .ls-mtrack-normal > .ls-mtrack-inner,
        .ls-badge.ls-morph-hover-badge:hover .ls-mtrack-normal > .ls-mtrack-inner {
            transform: translateX(-3px)${imp};
        }
        .ls-badge .ls-morph-cue {
            display: inline-flex${imp};
            align-items: center${imp};
            justify-content: center${imp};
            font-size: 0.95em${imp};
            font-weight: 700${imp};
            color: ${accent}${imp};
            opacity: 0.65${imp};
            margin-left: 4px${imp};
            width: 6px${imp};
            overflow: hidden${imp};
            transition: opacity 160ms ease, width ${anim.dur} ${anim.ease}, margin ${anim.dur} ${anim.ease}, transform ${anim.dur} ${anim.ease}${imp};
        }
        .ls-badge.ls-morphed .ls-morph-cue,
        .ls-badge.ls-morph-hover-badge:hover .ls-morph-cue {
            opacity: 0${imp};
            width: 0px${imp};
            margin-left: 0px${imp};
            transform: translateX(3px)${imp};
        }
        .ls-badge .ls-http-warn {
            display: inline-flex${imp};
            align-items: center${imp};
            font-size: 0.88em${imp};
            color: #f59e0b${imp};
            line-height: 1${imp};
            margin: 0 0 0 4px${imp};
            padding: 0${imp};
        }
        .ls-badge .ls-cve-dot {
            display: inline-block${imp};
            width: 6px${imp};
            height: 6px${imp};
            border-radius: 50%${imp};
            background: #ef4444${imp};
            box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.28)${imp};
            margin: 0 0 0 4px${imp};
            flex: 0 0 auto${imp};
        }
        /* Shield LinkScope badge telemetry from external bilingual translator extensions (e.g., Immersive Translate / Kiss Translator) */
        ${shadowScoped ? ':host > [class*="immersive-translate"], :host > [data-immersive-translate-translation-element-mark], :host > [class*="kiss-translator"],' : ''}
        .ls-badge .immersive-translate-target-wrapper,
        .ls-badge .immersive-translate-target-inner,
        .ls-badge [class*="immersive-translate"],
        .ls-badge [data-immersive-translate-translation-element-mark],
        .ls-badge [class*="kiss-translator"],
        .ls-badge font[class*="translate"] {
            display: none !important;
        }
        @media (prefers-reduced-motion: reduce) {
            .ls-badge, .ls-badge .ls-mtrack, .ls-badge .ls-mtrack-inner, .ls-badge .ls-morph-cue, .ls-badge .ls-badge-text {
                transition-duration: 0ms${imp};
            }
        }
    `;
}

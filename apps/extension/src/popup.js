// LinkScope MV3 Popup Command Deck — Full 4-Tab Studio + 196+ Language Picker + Tab 1&2 Live Morph Sandbox + Paste JSON Import

import {
    escHtml,
    ACCENT_SWATCHES,
    DEFAULT_EXTENSION_CONFIG,
    normalizeExtensionConfig,
    MORPH_PRESETS,
    computeBadgeMorphPlan,
    renderMorphBadgeHtml,
    buildMorphBadgeCss,
    renderCountryFlagSvg,
    formatCountryName,
    isBlacklistedDomain
} from '../vendor/core/index.js';
import {
    SUPPORTED_EXT_LANGS,
    QUICK_LANGS,
    isRtlLang,
    buildFullLanguageList,
    createTranslator
} from './i18n.js';

const LOCAL_ONBOARDING_KEY = 'linkscope_ext_onboarding_dismissed_v1';

let config = { ...DEFAULT_EXTENSION_CONFIG };
let currentTab = null;
let currentHost = '';
let activeTabName = 'morph';
let previewForcedMorphed = false;
let previewHoverActive = false;
let previewCollapseTimer = null;
let i18n = createTranslator('auto');
let activeDict = null;
let persistDebounceTimer = null;
let swatchesMounted = false;
let quickLangsMounted = false;
let langSearchFilter = '';
let toastTimer = null;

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

function getNavLangs() {
    if (Array.isArray(navigator.languages) && navigator.languages.length) return Array.from(navigator.languages);
    return [navigator.language || 'en'];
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

function showToast(msg) {
    const el = document.getElementById('popup-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// Mount isolated Shadow DOM preview badge inside #morph-preview-host
const previewHostEl = document.getElementById('morph-preview-host');
const previewShadow = previewHostEl.attachShadow({ mode: 'open' });
const previewStyleEl = document.createElement('style');
const previewBadgeEl = document.createElement('span');
previewBadgeEl.className = 'ls-badge notranslate';
previewBadgeEl.setAttribute('translate', 'no');
previewShadow.appendChild(previewStyleEl);
previewShadow.appendChild(previewBadgeEl);

function syncSharedMorphStageVisibility() {
    const stage = document.getElementById('shared-morph-stage');
    if (!stage) return;
    stage.style.display = (activeTabName === 'morph' || activeTabName === 'style') ? 'block' : 'none';
}

function renderQuickLangChips() {
    const wrap = document.getElementById('popup-quick-langs');
    if (!wrap) return;
    if (!quickLangsMounted) {
        quickLangsMounted = true;
        wrap.innerHTML = QUICK_LANGS.map(q =>
            `<button type="button" class="ql-chip" data-lang="${q.code}">${q.flag ? renderCountryFlagSvg(q.flag, { width: 15, height: 10, className: 'ls-flag-svg' }) : '🌐'}<span>${q.label}</span></button>`
        ).join('');
        wrap.querySelectorAll('.ql-chip').forEach(btn => {
            btn.addEventListener('click', () => {
                config.lang = btn.dataset.lang;
                config.customLangInput = '';
                const customEl = document.getElementById('cfg-customLangInput');
                if (customEl) customEl.value = '';
                persistAndRefresh(false);
            });
        });
    }
    wrap.querySelectorAll('.ql-chip').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.lang === config.lang && !(config.customLangInput || '').trim());
    });
}

function populateLanguageSelects() {
    // 1. Header compact quick-lang select
    const ql = document.getElementById('quick-lang');
    if (ql) {
        const list = [...SUPPORTED_EXT_LANGS];
        if (config.lang && !list.some(l => l.code === config.lang)) {
            list.push({ code: config.lang, label: config.lang });
        }
        ql.innerHTML = list.map(l => `<option value="${escHtml(l.code)}">${escHtml(l.label)}</option>`).join('');
        ql.value = config.lang || 'auto';
    }

    // 2. Tab 4 full 196+ searchable multi-row listbox
    const cl = document.getElementById('cfg-lang');
    if (cl) {
        const allLangs = buildFullLanguageList(i18n.locale, getNavLangs());
        const ft = langSearchFilter.trim().toLowerCase();
        const filtered = allLangs.filter(l => !ft || l.search.includes(ft) || l.name.toLowerCase().includes(ft));
        cl.innerHTML = '';
        for (const l of filtered) {
            const opt = document.createElement('option');
            opt.value = l.code;
            opt.textContent = l.name;
            if (l.code === (config.lang || 'auto')) opt.selected = true;
            cl.appendChild(opt);
        }
    }

    renderQuickLangChips();
}

function applyI18nBundle(bundle) {
    if (bundle && typeof bundle === 'object' && bundle.dict) {
        activeDict = bundle.dict;
    }
    i18n = createTranslator(config.lang, getNavLangs(), activeDict, {
        customLangInput: config.customLangInput
    });
    document.documentElement.dir = i18n.rtl ? 'rtl' : 'ltr';
    document.documentElement.lang = i18n.locale || 'en';
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (key) el.textContent = i18n.t(key);
    });
    const hostEl = document.getElementById('current-host');
    if (hostEl) hostEl.textContent = currentHost || i18n.t('activeTabFallback');
    const rescanBtn = document.getElementById('btn-rescan');
    if (rescanBtn) rescanBtn.title = i18n.t('rescanPage');
    const studioBtn = document.getElementById('btn-open-studio');
    if (studioBtn) studioBtn.title = `${i18n.t('openInPageStudio')} (Alt+S)`;
    const blTa = document.getElementById('cfg-blacklist');
    if (blTa) blTa.placeholder = i18n.t('blacklistPlaceholder');
    const searchInp = document.getElementById('cfg-lang-search');
    if (searchInp) searchInp.placeholder = i18n.t('langSearchPlaceholder');
    const customInp = document.getElementById('cfg-customLangInput');
    if (customInp) customInp.placeholder = i18n.t('customLangPlaceholder');
    const relayInp = document.getElementById('cfg-i18nRelayUrl');
    if (relayInp) relayInp.placeholder = i18n.t('i18nRelayPlaceholder');
    const importTa = document.getElementById('import-json-textarea');
    if (importTa) importTa.placeholder = i18n.t('importModalPlaceholder');
    renderLocalePreview();
}

function renderLocalePreview() {
    const row = document.getElementById('locale-preview-row');
    const lbl = document.getElementById('locale-preview-label');
    const rtlTag = isRtlLang(i18n.locale) ? '<span class="rtl-tag">RTL</span>' : '';
    if (lbl) lbl.innerHTML = `${escHtml(i18n.t('localePreviewLabel'))} (${escHtml(i18n.locale)})${rtlTag}`;
    if (!row) return;
    const samples = [
        { code: 'TW', raw: 'Taiwan' },
        { code: 'US', raw: 'United States' },
        { code: 'JP', raw: 'Japan' }
    ];
    row.innerHTML = samples.map(s => {
        const flag = renderCountryFlagSvg(s.code, { width: 16, height: 11, className: 'ls-flag-svg' });
        const name = formatCountryName(s.code, s.raw, { lang: i18n.locale, nameFormat: config.nameFormat });
        return `<span class="locale-chip">${flag}<span>${escHtml(name)}</span></span>`;
    }).join('');
}

function applyTheme() {
    let th = config.uiTheme || 'auto';
    if (th === 'auto') {
        th = window.matchMedia('(prefers-color-scheme: light)').matches ? 'frosted' : 'obsidian';
    }
    document.body.className = `theme-${th} notranslate`;
    document.documentElement.style.setProperty('--accent', config.accentColor || '#3b82f6');
}

function syncPreviewMorphedClass() {
    const plan = computeBadgeMorphPlan(config);
    const shouldExpand = plan.trigger === 'always_expanded' || previewForcedMorphed || (plan.canMorph && previewHoverActive);
    if (shouldExpand) {
        const restW = Math.ceil(previewBadgeEl.getBoundingClientRect().width || 0);
        if (restW > 0 && !previewBadgeEl.classList.contains('ls-morphed')) {
            previewBadgeEl.style.minWidth = `${restW}px`;
        }
        previewBadgeEl.classList.add('ls-morphed');
    } else {
        previewBadgeEl.classList.remove('ls-morphed');
        previewBadgeEl.style.minWidth = '';
    }
}

function renderMorphPreview() {
    const isLight = document.body.classList.contains('theme-frosted');
    previewStyleEl.textContent = buildMorphBadgeCss(config, { darkPage: !isLight, shadowScoped: true });
    const plan = computeBadgeMorphPlan(config);

    previewBadgeEl.className = 'ls-badge ls-redirected notranslate';
    previewBadgeEl.style.minWidth = '';
    previewBadgeEl.innerHTML = renderMorphBadgeHtml(SAMPLE_PREVIEW_INFO, config, {
        renderState: 'dual',
        isHttp: false,
        formatCountry: (code, raw) => formatCountryName(code, raw, { lang: i18n.locale, nameFormat: config.nameFormat })
    });

    if (plan.trigger === 'always_expanded' || previewForcedMorphed || (plan.canMorph && previewHoverActive)) {
        previewBadgeEl.classList.add('ls-morphed');
    }

    const toggleBtn = document.getElementById('btn-preview-morph');
    if (toggleBtn) toggleBtn.classList.toggle('active', previewForcedMorphed);
}

function syncDeadlockGuard() {
    const hoverModeSel = document.getElementById('cfg-hoverMode');
    if (!hoverModeSel) return;
    const badgeOnlyOpt = hoverModeSel.querySelector('option[value="badge_only"]');
    if (!config.badgeEnabled) {
        if (badgeOnlyOpt) badgeOnlyOpt.disabled = true;
        if (config.hoverMode === 'badge_only') {
            config.hoverMode = 'always';
            hoverModeSel.value = 'always';
        }
    } else if (badgeOnlyOpt) {
        badgeOnlyOpt.disabled = false;
    }
}

function populateControls() {
    applyTheme();
    applyI18nBundle(null);
    populateLanguageSelects();

    const checkIds = [
        'badgeFlag', 'badgeCountry', 'badgeCity', 'badgeIp', 'badgeCloud', 'badgePing',
        'badgeExpandFlag', 'badgeExpandCountry', 'badgeExpandCity', 'badgeExpandIp', 'badgeExpandCloud', 'badgeExpandPing',
        'badgeEnabled', 'cardShowHops', 'cardShowCname', 'cardShowIsp', 'cardShowShodan', 'cardShowActions', 'cardShowTips',
        'unwrapRedirects', 'probeShorteners', 'stripTrackers', 'rewriteLinks', 'filterVisual', 'externalOnly', 'detectPhishing', 'enrichCityOnline'
    ];
    for (const k of checkIds) {
        const el = document.getElementById(`cfg-${k}`);
        if (el) el.checked = Boolean(config[k]);
    }
    const selectIds = [
        'badgeMorphTrigger', 'badgeMorphAnim', 'badgeMorphStyle', 'badgePosition', 'cardDensity',
        'uiTheme', 'badgeTheme', 'triggerStyle', 'hoverMode', 'dohProvider', 'nameFormat'
    ];
    for (const k of selectIds) {
        const el = document.getElementById(`cfg-${k}`);
        if (el) el.value = config[k];
    }

    const delayInp = document.getElementById('cfg-hoverDelay');
    if (delayInp) {
        delayInp.value = String(config.hoverDelay ?? 160);
        document.getElementById('val-delay').textContent = String(config.hoverDelay ?? 160);
    }
    const fontInp = document.getElementById('cfg-badgeFontSize');
    if (fontInp) {
        fontInp.value = String(config.badgeFontSize);
        document.getElementById('val-font').textContent = String(config.badgeFontSize);
    }
    const radInp = document.getElementById('cfg-badgeRadius');
    if (radInp) {
        radInp.value = String(config.badgeRadius);
        document.getElementById('val-radius').textContent = String(config.badgeRadius);
    }
    const opInp = document.getElementById('cfg-badgeOpacity');
    if (opInp) {
        const pct = Math.round((config.badgeOpacity ?? 0.95) * 100);
        opInp.value = String(pct);
        document.getElementById('val-opacity').textContent = String(pct);
    }
    const blEl = document.getElementById('cfg-blacklist');
    if (blEl && document.activeElement !== blEl) {
        blEl.value = config.blacklist || '';
    }
    const customLangEl = document.getElementById('cfg-customLangInput');
    if (customLangEl && document.activeElement !== customLangEl) {
        customLangEl.value = config.customLangInput || '';
    }
    const relayEl = document.getElementById('cfg-i18nRelayUrl');
    if (relayEl && document.activeElement !== relayEl) {
        relayEl.value = config.i18nRelayUrl || '';
    }

    syncDeadlockGuard();

    document.querySelectorAll('.preset-btn').forEach(btn => {
        const preset = MORPH_PRESETS[btn.dataset.preset];
        const matches = preset && Object.keys(preset).every(k => k === 'id' || config[k] === preset[k]);
        btn.classList.toggle('active', Boolean(matches));
    });

    const swWrap = document.getElementById('accent-swatches');
    if (!swatchesMounted && swWrap) {
        swatchesMounted = true;
        swWrap.innerHTML = ACCENT_SWATCHES.map(c =>
            `<button type="button" class="swatch" data-color="${escHtml(c)}" style="background:${escHtml(c)};" aria-label="${escHtml(c)}"></button>`
        ).join('') + `<input type="color" id="cfg-accent-picker" value="${escHtml(config.accentColor)}" style="width:24px;height:24px;border:none;background:transparent;cursor:pointer;" />`;

        swWrap.querySelectorAll('.swatch').forEach(btn => {
            btn.addEventListener('click', () => {
                config.accentColor = btn.dataset.color;
                persistAndRefresh(false);
            });
        });
        swWrap.querySelector('#cfg-accent-picker')?.addEventListener('input', (e) => {
            config.accentColor = e.target.value;
            persistAndRefresh(true);
        });
    }
    swWrap?.querySelectorAll('.swatch').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.color.toLowerCase() === String(config.accentColor || '').toLowerCase());
    });
    const picker = swWrap?.querySelector('#cfg-accent-picker');
    if (picker && picker.value.toLowerCase() !== String(config.accentColor || '').toLowerCase()) {
        picker.value = config.accentColor;
    }

    const excluded = Boolean(currentHost && isBlacklistedDomain(currentHost, config.blacklist));
    const exBtn = document.getElementById('btn-toggle-site');
    if (exBtn) {
        exBtn.classList.toggle('active-excluded', excluded);
        exBtn.title = excluded ? i18n.t('siteExcluded') : i18n.t('toggleSiteExclude');
    }
    const inlineExBtn = document.getElementById('btn-exclude-current-inline');
    if (inlineExBtn) {
        inlineExBtn.textContent = excluded ? i18n.t('btnEnableCurrent') : i18n.t('btnExcludeCurrent');
        inlineExBtn.disabled = !currentHost;
    }

    syncSharedMorphStageVisibility();
    renderMorphPreview();
}

async function persistAndRefresh(debounced = false) {
    config = normalizeExtensionConfig(config);
    populateControls();
    clearTimeout(persistDebounceTimer);
    const doSave = async () => {
        const res = await sendBg({ type: 'LS_SET_CONFIG', config, navLangs: getNavLangs() });
        if (res?.ok && res.i18n) {
            applyI18nBundle(res.i18n);
            populateControls();
        }
        return res;
    };
    if (debounced) {
        persistDebounceTimer = setTimeout(doSave, 160);
        return;
    }
    return doSave();
}

function renderTabStats(intel) {
    const items = intel?.items || [];
    const countries = new Set(items.map(x => x.code).filter(Boolean)).size;
    const clouds = items.filter(x => x.provider).length;
    const risks = items.filter(x => (x.risk?.score || 0) >= 20 || x.isPhish || !x.isHttps || (x.vulns && x.vulns.length > 0)).length;

    document.getElementById('stat-links').textContent = String(items.length);
    document.getElementById('stat-countries').textContent = String(countries);
    document.getElementById('stat-cloud').textContent = String(clouds);
    const riskEl = document.getElementById('stat-risks');
    riskEl.textContent = String(risks);
    riskEl.classList.toggle('has-risk', risks > 0);

    if (intel?.dbStats?.rangeCount) {
        const k = Math.round(intel.dbStats.rangeCount / 1000);
        document.getElementById('db-pill').textContent = `⚡ 0ms · ${k}K BGP`;
        const dbStatEl = document.getElementById('stat-db-count');
        if (dbStatEl) dbStatEl.textContent = `${k}K BGP`;
    }
}

function toggleCurrentSiteExcluded() {
    if (!currentHost) return;
    const lines = String(config.blacklist || '').split('\n').map(s => s.trim()).filter(Boolean);
    const idx = lines.findIndex(l => l.toLowerCase() === currentHost.toLowerCase());
    if (idx >= 0) lines.splice(idx, 1);
    else lines.push(currentHost);
    config.blacklist = lines.join('\n');
    const blEl = document.getElementById('cfg-blacklist');
    if (blEl) blEl.value = config.blacklist;
    return persistAndRefresh(false);
}

async function dismissOnboarding() {
    const banner = document.getElementById('popup-onboard');
    if (banner) banner.style.display = 'none';
    try {
        if (chrome.storage?.local) {
            await chrome.storage.local.set({ [LOCAL_ONBOARDING_KEY]: true });
        }
    } catch (e) {}
}

function bindEvents() {
    document.getElementById('btn-onboard-ok')?.addEventListener('click', dismissOnboarding);
    document.getElementById('btn-onboard-close')?.addEventListener('click', dismissOnboarding);

    // 4 Tabs (Shared Morph Preview stays visible on BOTH Display & Themes!)
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            activeTabName = btn.dataset.tab;
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
            document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `panel-${activeTabName}`));
            syncSharedMorphStageVisibility();
        });
    });

    // Zero-oscillation Live Morph Preview
    document.getElementById('btn-preview-morph').addEventListener('click', () => {
        previewForcedMorphed = !previewForcedMorphed;
        renderMorphPreview();
    });
    const stageCanvas = document.getElementById('morph-preview-stage');
    stageCanvas.addEventListener('mouseenter', (e) => {
        clearTimeout(previewCollapseTimer);
        const trig = config.badgeMorphTrigger;
        if (trig === 'hover_badge' || trig === 'hover_link' || (trig === 'alt_hover' && e.altKey)) {
            previewHoverActive = true;
            syncPreviewMorphedClass();
        }
    });
    stageCanvas.addEventListener('mouseleave', () => {
        clearTimeout(previewCollapseTimer);
        previewCollapseTimer = setTimeout(() => {
            previewHoverActive = false;
            syncPreviewMorphedClass();
        }, 120);
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Alt' && config.badgeMorphTrigger === 'alt_hover') {
            previewHoverActive = true;
            syncPreviewMorphedClass();
        }
    });
    document.addEventListener('keyup', (e) => {
        if (e.key === 'Alt' && config.badgeMorphTrigger === 'alt_hover') {
            previewHoverActive = false;
            syncPreviewMorphedClass();
        }
    });
    window.addEventListener('blur', () => {
        if (config.badgeMorphTrigger === 'alt_hover') {
            previewHoverActive = false;
            syncPreviewMorphedClass();
        }
    });
    previewBadgeEl.addEventListener('click', () => {
        previewForcedMorphed = !previewForcedMorphed;
        renderMorphPreview();
    });

    // Presets
    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const preset = MORPH_PRESETS[btn.dataset.preset];
            if (!preset) return;
            Object.assign(config, preset);
            previewForcedMorphed = false;
            persistAndRefresh(false);
        });
    });

    // Checkboxes, selects & range sliders
    document.querySelectorAll('input[id^="cfg-"], select[id^="cfg-"]').forEach(el => {
        const key = el.id.replace(/^cfg-/, '');
        if (key === 'accent-picker' || key === 'lang-search' || key === 'customLangInput' || key === 'i18nRelayUrl') return;
        const isRange = el.type === 'range';
        const ev = isRange ? 'input' : 'change';
        el.addEventListener(ev, () => {
            if (el.type === 'checkbox') config[key] = el.checked;
            else if (key === 'badgeOpacity') config.badgeOpacity = Number(el.value) / 100;
            else if (isRange) config[key] = Number(el.value);
            else config[key] = el.value;
            if (key === 'lang') {
                config.customLangInput = '';
                const customEl = document.getElementById('cfg-customLangInput');
                if (customEl) customEl.value = '';
            }
            persistAndRefresh(isRange);
        });
    });

    document.getElementById('cfg-lang-search')?.addEventListener('input', (e) => {
        langSearchFilter = e.target.value;
        populateLanguageSelects();
    });

    document.getElementById('cfg-customLangInput')?.addEventListener('input', (e) => {
        config.customLangInput = e.target.value.trim();
        persistAndRefresh(true);
    });

    document.getElementById('cfg-i18nRelayUrl')?.addEventListener('change', (e) => {
        config.i18nRelayUrl = e.target.value.trim();
        persistAndRefresh(false);
    });

    document.getElementById('cfg-blacklist')?.addEventListener('input', (e) => {
        config.blacklist = e.target.value;
        persistAndRefresh(true);
    });

    document.getElementById('quick-lang').addEventListener('change', (e) => {
        config.lang = e.target.value;
        config.customLangInput = '';
        const customEl = document.getElementById('cfg-customLangInput');
        if (customEl) customEl.value = '';
        persistAndRefresh(false);
    });

    // Open Side Panel War-Room (with Firefox Android tab fallback via SW!)
    document.getElementById('btn-open-warroom').addEventListener('click', async () => {
        try {
            if (currentTab?.id && chrome.sidePanel && typeof chrome.sidePanel.open === 'function') {
                await chrome.sidePanel.open({ tabId: currentTab.id });
                window.close();
                return;
            }
            if (typeof browser !== 'undefined' && browser.sidebarAction?.open) {
                await browser.sidebarAction.open();
                window.close();
                return;
            }
        } catch (e) {}
        const res = await sendBg({ type: 'LS_OPEN_WAR_ROOM', tabId: currentTab?.id });
        if (res?.opened) {
            try { window.close(); } catch (e) {}
        }
    });

    // Open In-Page Shadow DOM Studio Drawer on active tab
    document.getElementById('btn-open-studio')?.addEventListener('click', async () => {
        await sendBg({ type: 'LS_OPEN_INPAGE_STUDIO', tabId: currentTab?.id });
        try { window.close(); } catch (e) {}
    });

    // Rescan
    document.getElementById('btn-rescan').addEventListener('click', async () => {
        await sendBg({ type: 'LS_RESCAN_TAB', tabId: currentTab?.id });
        showToast(`🔄 ${i18n.t('toastRescanning')}`);
        setTimeout(async () => {
            const intelRes = await sendBg({ type: 'LS_GET_TAB_INTEL', tabId: currentTab?.id });
            if (intelRes?.ok) renderTabStats(intelRes.intel);
        }, 400);
    });

    document.getElementById('btn-toggle-site').addEventListener('click', toggleCurrentSiteExcluded);
    document.getElementById('btn-exclude-current-inline')?.addEventListener('click', toggleCurrentSiteExcluded);

    // Tab 4 Data Management: Clear Cache / Export JSON / Paste JSON Import Modal / Reset Defaults
    document.getElementById('btn-clear-cache')?.addEventListener('click', async () => {
        const res = await sendBg({ type: 'LS_CLEAR_CACHE' });
        const el = document.getElementById('stat-cache-count');
        if (el) el.textContent = String(res?.cacheCount ?? 0);
        showToast(`🧹 ${i18n.t('toastCacheCleared')}`);
    });

    document.getElementById('btn-export-cfg')?.addEventListener('click', () => {
        const json = JSON.stringify(config, null, 2);
        try { navigator.clipboard?.writeText?.(json).catch(() => {}); } catch (e) {}
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `linkscope-config-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2500);
        showToast(`📤 ${i18n.t('toastConfigExported')}`);
    });

    // BUG FIX #5: Reliable Focus-Safe Paste JSON Modal in Popup
    const importModal = document.getElementById('import-modal');
    const importTextarea = document.getElementById('import-json-textarea');
    document.getElementById('btn-import-cfg')?.addEventListener('click', () => {
        if (!importModal) return;
        const nextVis = importModal.style.display === 'none' ? 'flex' : 'none';
        importModal.style.display = nextVis;
        if (nextVis === 'flex') importTextarea?.focus();
    });
    document.getElementById('btn-import-cancel')?.addEventListener('click', () => {
        if (importModal) importModal.style.display = 'none';
    });
    document.getElementById('btn-import-apply')?.addEventListener('click', async () => {
        const txt = importTextarea?.value?.trim() || '';
        if (!txt) return;
        try {
            const parsed = JSON.parse(txt);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid object');
            config = normalizeExtensionConfig(parsed);
            await persistAndRefresh(false);
            if (importModal) importModal.style.display = 'none';
            if (importTextarea) importTextarea.value = '';
            showToast(`📥 ${i18n.t('toastConfigImported')}`);
        } catch (err) {
            showToast(`⚠️ ${i18n.t('toastConfigInvalid')}`);
        }
    });

    document.getElementById('btn-reset-cfg')?.addEventListener('click', async () => {
        config = normalizeExtensionConfig({ ...DEFAULT_EXTENSION_CONFIG });
        previewForcedMorphed = false;
        await persistAndRefresh(false);
        showToast(`🔄 ${i18n.t('toastConfigReset')}`);
    });

    chrome.runtime?.onMessage?.addListener((msg) => {
        if (msg?.type === 'LS_I18N_UPDATED' && msg.i18n) {
            applyI18nBundle(msg.i18n);
            populateControls();
        }
    });
}

async function init() {
    bindEvents();
    try {
        if (chrome.storage?.local) {
            const ob = await chrome.storage.local.get(LOCAL_ONBOARDING_KEY);
            const banner = document.getElementById('popup-onboard');
            if (banner && !ob?.[LOCAL_ONBOARDING_KEY]) {
                banner.style.display = 'block';
            }
        }
    } catch (e) {}

    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        currentTab = tab || null;
        if (tab?.url && /^https?:\/\//i.test(tab.url)) {
            currentHost = new URL(tab.url).hostname;
            document.getElementById('current-host').textContent = currentHost;
        }
    } catch (e) {}

    const cfgRes = await sendBg({ type: 'LS_GET_CONFIG', navLangs: getNavLangs() });
    if (cfgRes?.ok && cfgRes.config) {
        config = normalizeExtensionConfig(cfgRes.config);
        if (cfgRes.i18n) activeDict = cfgRes.i18n.dict;
        if (cfgRes.dbStats?.rangeCount) {
            const k = Math.round(cfgRes.dbStats.rangeCount / 1000);
            document.getElementById('db-pill').textContent = `⚡ 0ms · ${k}K BGP`;
            const dbStatEl = document.getElementById('stat-db-count');
            if (dbStatEl) dbStatEl.textContent = `${k}K BGP`;
        }
        const cacheEl = document.getElementById('stat-cache-count');
        if (cacheEl && typeof cfgRes.cacheCount === 'number') {
            cacheEl.textContent = String(cfgRes.cacheCount);
        }
    }
    populateControls();

    const intelRes = await sendBg({ type: 'LS_GET_TAB_INTEL', tabId: currentTab?.id });
    if (intelRes?.ok && intelRes.intel) {
        renderTabStats(intelRes.intel);
    }
}

init();

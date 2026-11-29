// LinkScope MV3 Popup Command Deck + Kinetic Morph Badge Studio

import {
    ACCENT_SWATCHES,
    DEFAULT_EXTENSION_CONFIG,
    normalizeExtensionConfig,
    MORPH_PRESETS,
    computeBadgeMorphPlan,
    renderMorphBadgeHtml,
    buildMorphBadgeCss,
    formatCountryName,
    isBlacklistedDomain
} from '../vendor/core/index.js';
import { createTranslator } from './i18n.js';

let config = { ...DEFAULT_EXTENSION_CONFIG };
let currentTab = null;
let currentHost = '';
let previewForcedMorphed = false;
let i18n = createTranslator('auto');
let persistDebounceTimer = null;
let swatchesMounted = false;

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

// Mount isolated Shadow DOM preview badge inside #morph-preview-host
const previewHostEl = document.getElementById('morph-preview-host');
const previewShadow = previewHostEl.attachShadow({ mode: 'open' });
const previewStyleEl = document.createElement('style');
const previewBadgeEl = document.createElement('span');
previewBadgeEl.className = 'ls-badge';
previewShadow.appendChild(previewStyleEl);
previewShadow.appendChild(previewBadgeEl);

function applyI18n() {
    i18n = createTranslator(config.lang);
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (key) el.textContent = i18n.t(key);
    });
}

function applyTheme() {
    let th = config.uiTheme || 'auto';
    if (th === 'auto') {
        th = window.matchMedia('(prefers-color-scheme: light)').matches ? 'frosted' : 'obsidian';
    }
    document.body.className = `theme-${th}`;
    document.documentElement.style.setProperty('--accent', config.accentColor || '#3b82f6');
}

function renderMorphPreview() {
    const isLight = document.body.classList.contains('theme-frosted');
    previewStyleEl.textContent = buildMorphBadgeCss(config, { darkPage: !isLight, shadowScoped: true });
    const plan = computeBadgeMorphPlan(config);

    previewBadgeEl.className = 'ls-badge ls-redirected';
    if (plan.trigger === 'hover_badge' && plan.canMorph) {
        previewBadgeEl.classList.add('ls-morph-hover-badge');
    }
    if (plan.trigger === 'always_expanded' || previewForcedMorphed) {
        previewBadgeEl.classList.add('ls-morphed');
    }
    previewBadgeEl.innerHTML = renderMorphBadgeHtml(SAMPLE_PREVIEW_INFO, config, {
        isHttp: false,
        formatCountry: (code, raw) => formatCountryName(code, raw, { lang: i18n.lang, nameFormat: config.nameFormat })
    });

    const toggleBtn = document.getElementById('btn-preview-morph');
    if (toggleBtn) toggleBtn.classList.toggle('active', previewForcedMorphed);
}

function populateControls() {
    const checkIds = [
        'badgeFlag', 'badgeCountry', 'badgeCity', 'badgeIp', 'badgeCloud', 'badgePing',
        'badgeExpandFlag', 'badgeExpandCountry', 'badgeExpandCity', 'badgeExpandIp', 'badgeExpandCloud', 'badgeExpandPing',
        'badgeEnabled', 'unwrapRedirects', 'stripTrackers', 'rewriteLinks', 'externalOnly', 'detectPhishing', 'cardShowShodan'
    ];
    for (const k of checkIds) {
        const el = document.getElementById(`cfg-${k}`);
        if (el) el.checked = Boolean(config[k]);
    }
    const selectIds = ['badgeMorphTrigger', 'badgeMorphAnim', 'badgeMorphStyle', 'uiTheme', 'badgeTheme', 'hoverMode', 'dohProvider'];
    for (const k of selectIds) {
        const el = document.getElementById(`cfg-${k}`);
        if (el) el.value = config[k];
    }
    const ql = document.getElementById('quick-lang');
    if (ql) ql.value = config.lang || 'auto';

    const fontInp = document.getElementById('cfg-badgeFontSize');
    const radInp = document.getElementById('cfg-badgeRadius');
    if (fontInp) {
        fontInp.value = config.badgeFontSize;
        document.getElementById('val-font').textContent = String(config.badgeFontSize);
    }
    if (radInp) {
        radInp.value = config.badgeRadius;
        document.getElementById('val-radius').textContent = String(config.badgeRadius);
    }

    // Highlight matching morph preset button
    document.querySelectorAll('.preset-btn').forEach(btn => {
        const preset = MORPH_PRESETS[btn.dataset.preset];
        const matches = preset && Object.keys(preset).every(k => k === 'id' || config[k] === preset[k]);
        btn.classList.toggle('active', Boolean(matches));
    });

    // Mount accent swatches ONCE so native color picker never gets destroyed mid-drag
    const swWrap = document.getElementById('accent-swatches');
    if (!swatchesMounted) {
        swatchesMounted = true;
        swWrap.innerHTML = ACCENT_SWATCHES.map(c =>
            `<button type="button" class="swatch" data-color="${c}" style="background:${c};" aria-label="${c}"></button>`
        ).join('') + `<input type="color" id="cfg-accent-picker" value="${config.accentColor}" style="width:24px;height:24px;border:none;background:transparent;cursor:pointer;" />`;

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
    swWrap.querySelectorAll('.swatch').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.color.toLowerCase() === String(config.accentColor || '').toLowerCase());
    });
    const picker = swWrap.querySelector('#cfg-accent-picker');
    if (picker && picker.value.toLowerCase() !== String(config.accentColor || '').toLowerCase()) {
        picker.value = config.accentColor;
    }

    // Exclude site button state
    const exBtn = document.getElementById('btn-toggle-site');
    if (exBtn && currentHost) {
        const excluded = isBlacklistedDomain(currentHost, config.blacklist);
        exBtn.classList.toggle('active-excluded', excluded);
        exBtn.title = excluded ? i18n.t('siteExcluded') : i18n.t('toggleSiteExclude');
    }

    applyTheme();
    applyI18n();
    renderMorphPreview();
}

function persistAndRefresh(debounced = false) {
    config = normalizeExtensionConfig(config);
    populateControls();
    clearTimeout(persistDebounceTimer);
    if (debounced) {
        persistDebounceTimer = setTimeout(() => {
            sendBg({ type: 'LS_SET_CONFIG', config });
        }, 160);
        return Promise.resolve();
    }
    return sendBg({ type: 'LS_SET_CONFIG', config });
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
    }
}

function bindEvents() {
    // Tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.tab;
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
            document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `panel-${target}`));
        });
    });

    // Live morph preview toggle & stage hover
    document.getElementById('btn-preview-morph').addEventListener('click', () => {
        previewForcedMorphed = !previewForcedMorphed;
        renderMorphPreview();
    });
    const stageCanvas = document.getElementById('morph-preview-stage');
    stageCanvas.addEventListener('mouseenter', (e) => {
        if (config.badgeMorphTrigger === 'hover_link' || (config.badgeMorphTrigger === 'alt_hover' && e.altKey)) {
            previewBadgeEl.classList.add('ls-morphed');
        }
    });
    stageCanvas.addEventListener('mouseleave', () => {
        if ((config.badgeMorphTrigger === 'hover_link' || config.badgeMorphTrigger === 'alt_hover') && !previewForcedMorphed) {
            previewBadgeEl.classList.remove('ls-morphed');
        }
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Alt' && config.badgeMorphTrigger === 'alt_hover') {
            previewBadgeEl.classList.add('ls-morphed');
        }
    });
    document.addEventListener('keyup', (e) => {
        if (e.key === 'Alt' && config.badgeMorphTrigger === 'alt_hover' && !previewForcedMorphed) {
            previewBadgeEl.classList.remove('ls-morphed');
        }
    });
    window.addEventListener('blur', () => {
        if (config.badgeMorphTrigger === 'alt_hover' && !previewForcedMorphed) {
            previewBadgeEl.classList.remove('ls-morphed');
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

    // All checkboxes & selects
    document.querySelectorAll('input[id^="cfg-"], select[id^="cfg-"]').forEach(el => {
        const key = el.id.replace(/^cfg-/, '');
        const isRange = el.type === 'range';
        const ev = isRange ? 'input' : 'change';
        el.addEventListener(ev, () => {
            if (el.type === 'checkbox') config[key] = el.checked;
            else if (isRange) config[key] = Number(el.value);
            else config[key] = el.value;
            persistAndRefresh(isRange);
        });
    });

    document.getElementById('quick-lang').addEventListener('change', (e) => {
        config.lang = e.target.value;
        persistAndRefresh();
    });

    // Open Side Panel War-Room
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
        await sendBg({ type: 'LS_OPEN_WAR_ROOM', tabId: currentTab?.id });
    });

    // Rescan
    document.getElementById('btn-rescan').addEventListener('click', async () => {
        await sendBg({ type: 'LS_RESCAN_TAB', tabId: currentTab?.id });
        setTimeout(async () => {
            const intelRes = await sendBg({ type: 'LS_GET_TAB_INTEL', tabId: currentTab?.id });
            if (intelRes?.ok) renderTabStats(intelRes.intel);
        }, 400);
    });

    // Exclude current site
    document.getElementById('btn-toggle-site').addEventListener('click', async () => {
        if (!currentHost) return;
        const lines = String(config.blacklist || '').split('\n').map(s => s.trim()).filter(Boolean);
        const idx = lines.findIndex(l => l.toLowerCase() === currentHost.toLowerCase());
        if (idx >= 0) lines.splice(idx, 1);
        else lines.push(currentHost);
        config.blacklist = lines.join('\n');
        await persistAndRefresh();
    });
}

async function init() {
    bindEvents();
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        currentTab = tab || null;
        if (tab?.url && /^https?:\/\//i.test(tab.url)) {
            currentHost = new URL(tab.url).hostname;
            document.getElementById('current-host').textContent = currentHost;
        }
    } catch (e) {}

    const cfgRes = await sendBg({ type: 'LS_GET_CONFIG' });
    if (cfgRes?.ok && cfgRes.config) {
        config = normalizeExtensionConfig(cfgRes.config);
        if (cfgRes.dbStats?.rangeCount) {
            const k = Math.round(cfgRes.dbStats.rangeCount / 1000);
            document.getElementById('db-pill').textContent = `⚡ 0ms · ${k}K BGP`;
        }
    }
    populateControls();

    const intelRes = await sendBg({ type: 'LS_GET_TAB_INTEL', tabId: currentTab?.id });
    if (intelRes?.ok && intelRes.intel) {
        renderTabStats(intelRes.intel);
    }
}

init();

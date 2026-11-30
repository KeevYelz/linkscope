// LinkScope MV3 Native Side Panel — Live Link Intelligence War-Room

import {
    escHtml,
    safeHref,
    RISKY_SHODAN_PORTS,
    renderCountryFlagSvg,
    getDomainWhoisUrl,
    getIpWhoisUrl,
    getShodanHostUrl,
    getVirusTotalDomainUrl,
    buildMarkdownSecurityCard,
    buildCsvReport,
    buildHtmlWarRoomReport,
    buildPageMarkdownDigest,
    DEFAULT_EXTENSION_CONFIG,
    normalizeExtensionConfig,
    formatCountryName
} from '../vendor/core/index.js';
import { createTranslator } from './i18n.js';

let config = { ...DEFAULT_EXTENSION_CONFIG };
let activeDict = null;
let i18n = createTranslator('auto');
let currentIntel = { tabId: null, host: '', url: '', items: [], focusedDomain: '', dbStats: null };
let activeFilter = 'all';
let activeCountryFilter = '';
let searchQuery = '';
let toastTimer = null;

// Support Firefox Android standalone-tab fallback (`sidepanel.html?tabId=123`)
const pinnedTabId = (() => {
    try {
        const raw = new URLSearchParams(window.location.search).get('tabId');
        const n = Number(raw);
        return Number.isInteger(n) && n > 0 ? n : null;
    } catch (e) {
        return null;
    }
})();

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
    const el = document.getElementById('wr-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

function copyTextSafe(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        return navigator.clipboard.writeText(text).catch(() => {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
        });
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    return Promise.resolve();
}

function downloadTextFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
}

function applyThemeAndI18n(i18nBundle = null) {
    if (i18nBundle && typeof i18nBundle === 'object' && i18nBundle.dict) {
        activeDict = i18nBundle.dict;
    }
    let th = config.uiTheme || 'auto';
    if (th === 'auto') {
        th = window.matchMedia('(prefers-color-scheme: light)').matches ? 'frosted' : 'obsidian';
    }
    document.body.className = `theme-${th} notranslate`;
    document.documentElement.style.setProperty('--accent', config.accentColor || '#3b82f6');
    i18n = createTranslator(config.lang, getNavLangs(), activeDict, {
        customLangInput: config.customLangInput
    });
    document.documentElement.dir = i18n.rtl ? 'rtl' : 'ltr';
    document.documentElement.lang = i18n.locale || 'en';
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (key) el.textContent = i18n.t(key);
    });
    const srch = document.getElementById('wr-search');
    if (srch) srch.placeholder = i18n.t('searchPlaceholder');
    const rescanBtn = document.getElementById('wr-rescan');
    if (rescanBtn) rescanBtn.title = i18n.t('rescanPage');
}

function renderTopologySvg(items, hostLabel) {
    const container = document.getElementById('topology-container');
    const summaryEl = document.getElementById('topo-summary');
    if (!items.length) {
        container.innerHTML = `<div style="font-size:11px; color:var(--fg-muted); padding:18px;">${escHtml(i18n.t('topoEmpty'))}</div>`;
        summaryEl.textContent = `0 ${i18n.t('topoNodesUnit')}`;
        return;
    }

    // Deduplicate top 10 domains by risk / frequency for crisp radial hub-and-spoke layout
    const domMap = new Map();
    for (const it of items) {
        const d = it.finalDom || 'unknown';
        const prev = domMap.get(d);
        if (!prev || (it.risk?.score || 0) > (prev.risk?.score || 0)) {
            domMap.set(d, { ...it, count: (prev?.count || 0) + 1 });
        } else {
            prev.count++;
        }
    }
    const nodes = Array.from(domMap.values())
        .sort((a, b) => (b.risk?.score || 0) - (a.risk?.score || 0) || b.count - a.count)
        .slice(0, 10);

    summaryEl.textContent = `${domMap.size} ${i18n.t('topoDomainsUnit')}`;

    const W = 340, H = 176, cx = W / 2, cy = H / 2;
    const rx = 114, ry = 58;
    let edgesSvg = '';
    let nodesSvg = '';

    const truncateHost = (str, maxLen = 15) => {
        if (!str || str.length <= maxLen) return str || '';
        return str.slice(0, maxLen - 1).replace(/\.+$/, '') + '…';
    };

    nodes.forEach((n, idx) => {
        const angle = (idx / nodes.length) * Math.PI * 2 - Math.PI / 2;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const nx = cx + cosA * rx;
        const ny = cy + sinA * ry;
        const score = n.risk?.score || 0;
        const color = score >= 40 || n.isPhish ? '#ef4444' : (score >= 20 || !n.isHttps ? '#f59e0b' : (n.provider ? '#38bdf8' : '#10b981'));
        const shortDom = truncateHost(n.finalDom, 15);
        const isTopOrBottom = Math.abs(cosA) < 0.25;
        const labelX = isTopOrBottom ? nx : (cosA > 0 ? nx + 10 : nx - 10);
        const labelY = isTopOrBottom ? (sinA > 0 ? ny + 16 : ny - 11) : (ny + 3);
        const anchor = isTopOrBottom ? 'middle' : (cosA > 0 ? 'start' : 'end');
        // Clamp horizontal label X inside viewBox bounds
        const clampedX = Math.max(4, Math.min(W - 4, labelX));
        const finalAnchor = clampedX > W - 52 && anchor === 'start' ? 'end' : (clampedX < 52 && anchor === 'end' ? 'start' : anchor);
        const finalX = finalAnchor !== anchor ? (finalAnchor === 'end' ? nx - 10 : nx + 10) : clampedX;

        edgesSvg += `<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="${color}" stroke-opacity="0.38" stroke-width="1.3" ${n.isRedirect ? 'stroke-dasharray="3 2"' : ''}/>`;
        nodesSvg += `
            <g class="topo-node" data-domain="${escHtml(n.finalDom)}">
                <circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="7.2" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="1.6"/>
                <circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="2.6" fill="${color}"/>
                <text x="${finalX.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="${finalAnchor}" fill="currentColor" font-size="8.2" font-weight="600" opacity="0.9">${escHtml(shortDom)}</text>
            </g>`;
    });

    const shortHost = truncateHost(hostLabel || 'Page', 16);
    const pillW = Math.max(76, Math.min(126, shortHost.length * 5.8 + 20));
    const pillX = (cx - pillW / 2).toFixed(1);
    container.innerHTML = `
        <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Domain Infrastructure Topology">
            <circle cx="${cx}" cy="${cy}" r="58" fill="none" stroke="currentColor" stroke-opacity="0.07" stroke-dasharray="3 3"/>
            ${edgesSvg}
            ${nodesSvg}
            <g>
                <rect x="${pillX}" y="${cy - 13}" width="${pillW.toFixed(1)}" height="26" rx="13" fill="#0f172a" stroke="var(--accent)" stroke-width="1.8"/>
                <rect x="${(cx - pillW / 2 - 3).toFixed(1)}" y="${cy - 16}" width="${(pillW + 6).toFixed(1)}" height="32" rx="16" fill="none" stroke="var(--accent)" stroke-opacity="0.22" stroke-width="1"/>
                <text x="${cx}" y="${cy + 3}" text-anchor="middle" fill="#f8fafc" font-size="8.6" font-weight="700">${escHtml(shortHost)}</text>
            </g>
        </svg>`;

    container.querySelectorAll('.topo-node').forEach(g => {
        g.addEventListener('click', () => {
            const dom = g.getAttribute('data-domain') || '';
            searchQuery = dom;
            document.getElementById('wr-search').value = dom;
            renderFeed();
        });
    });
}

function renderCountryDistribution(items) {
    const wrap = document.getElementById('country-bars');
    const clearBtn = document.getElementById('btn-clear-country');
    clearBtn.style.display = activeCountryFilter ? 'inline-block' : 'none';

    const counts = new Map();
    for (const it of items) {
        const cc = (it.code || '').toUpperCase();
        if (!cc) continue;
        counts.set(cc, (counts.get(cc) || 0) + 1);
    }
    const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6);
    if (!sorted.length) {
        wrap.innerHTML = `<div style="font-size:11px; color:var(--fg-muted);">${escHtml(i18n.t('countriesEmpty'))}</div>`;
        return;
    }
    const maxVal = sorted[0][1] || 1;
    wrap.innerHTML = sorted.map(([cc, cnt]) => {
        const pct = Math.max(8, Math.round((cnt / maxVal) * 100));
        const name = formatCountryName(cc, cc, { lang: i18n.locale, nameFormat: config.nameFormat });
        const flagSvg = renderCountryFlagSvg(cc, { width: 16, height: 11, className: 'ls-flag-svg' });
        return `
            <div class="cbar-row ${activeCountryFilter === cc ? 'active' : ''}" data-cc="${escHtml(cc)}">
                <div class="cbar-label">${flagSvg}<span>${escHtml(name)}</span></div>
                <div class="cbar-track"><div class="cbar-fill" style="width:${pct}%;"></div></div>
                <div class="cbar-count">${cnt}</div>
            </div>`;
    }).join('');

    wrap.querySelectorAll('.cbar-row').forEach(row => {
        row.addEventListener('click', () => {
            const cc = row.getAttribute('data-cc');
            activeCountryFilter = activeCountryFilter === cc ? '' : cc;
            renderCountryDistribution(currentIntel.items || []);
            renderFeed();
        });
    });
}

function renderOverview(intel) {
    const items = intel.items || [];
    document.getElementById('wr-host').textContent = intel.host || i18n.t('noActivePage');
    if (intel.dbStats?.rangeCount) {
        document.getElementById('wr-db-badge').textContent = `⚡ 0ms · ${Math.round(intel.dbStats.rangeCount / 1000)}K BGP`;
    }

    const uniqueCountries = new Set(items.map(x => x.code).filter(Boolean)).size;
    const cloudCount = items.filter(x => x.provider).length;
    const isHighRisk = (x) => (x.risk?.score || 0) >= 40 || x.isPhish || (x.vulns && x.vulns.length > 0);
    const highRiskItems = items.filter(isHighRisk);
    const httpItems = items.filter(x => !x.isHttps);
    const nonHighHttpItems = items.filter(x => !x.isHttps && !isHighRisk(x));
    const riskAlertItems = items.filter(x => (x.risk?.score || 0) >= 20 || x.isPhish || !x.isHttps || (x.vulns && x.vulns.length > 0));
    const cleanedItems = items.filter(x => x.isRedirect || (x.strippedCount || 0) > 0);

    document.getElementById('kpi-total').textContent = String(items.length);
    document.getElementById('kpi-countries').textContent = String(uniqueCountries);
    document.getElementById('kpi-clouds').textContent = String(cloudCount);
    const riskVal = document.getElementById('kpi-risks');
    riskVal.textContent = String(riskAlertItems.length);
    riskVal.classList.toggle('danger', riskAlertItems.length > 0);

    // Threat Posture Score (100 = cleanest, zero double-penalizing overlapping high-risk + HTTP links)
    const penalty = Math.min(92, highRiskItems.length * 24 + nonHighHttpItems.length * 10);
    const posture = Math.max(8, 100 - penalty);
    const circ = 163.36;
    const offset = circ * (1 - posture / 100);
    const arcColor = posture >= 80 ? '#10b981' : (posture >= 50 ? '#f59e0b' : '#ef4444');

    const arc = document.getElementById('posture-arc');
    arc.setAttribute('stroke', arcColor);
    arc.setAttribute('stroke-dashoffset', offset.toFixed(2));
    const scoreEl = document.getElementById('posture-score');
    scoreEl.textContent = String(posture);
    scoreEl.style.color = arcColor;

    document.getElementById('posture-status').textContent = highRiskItems.length > 0
        ? `⚠️ ${highRiskItems.length} ${i18n.t('postureHighRisk')}`
        : (httpItems.length > 0 ? `🔓 ${httpItems.length} ${i18n.t('postureHttp')}` : `✅ ${i18n.t('postureHealthy')}`);

    document.getElementById('posture-pills').innerHTML = [
        cleanedItems.length ? `<span class="mini-pill">🧹 ${cleanedItems.length} ${escHtml(i18n.t('pillCleaned'))}</span>` : '',
        httpItems.length ? `<span class="mini-pill wr-ltr-pill" style="color:#f59e0b;">🔓 ${httpItems.length} HTTP</span>` : '',
        highRiskItems.length ? `<span class="mini-pill" style="color:#f87171;">🚨 ${highRiskItems.length} ${escHtml(i18n.t('pillCritical'))}</span>` : ''
    ].filter(Boolean).join('');

    renderTopologySvg(items, intel.host);
    renderCountryDistribution(items);
}

function getFilteredItems() {
    const items = currentIntel.items || [];
    const q = searchQuery.trim().toLowerCase();
    return items.filter(it => {
        if (activeCountryFilter && (it.code || '').toUpperCase() !== activeCountryFilter) return false;
        if (activeFilter === 'risk' && !((it.risk?.score || 0) >= 40 || it.isPhish || (it.vulns && it.vulns.length > 0))) return false;
        if (activeFilter === 'http' && it.isHttps) return false;
        if (activeFilter === 'redirect' && !(it.isRedirect || (it.strippedCount || 0) > 0)) return false;
        if (activeFilter === 'cloud' && !it.provider) return false;
        if (q) {
            const enCountry = it.code ? formatCountryName(it.code, it.country || '', { lang: 'en', nameFormat: 'en' }) : (it.country || '');
            const locCountry = it.code ? formatCountryName(it.code, it.country || '', { lang: i18n.locale, nameFormat: 'local' }) : '';
            const hay = `${it.finalDom || ''} ${it.ip || ''} ${it.country || ''} ${enCountry} ${locCountry} ${it.city || ''} ${it.code || ''} ${it.isp || ''} ${it.provider || ''} ${(it.vulns || []).join(' ')}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });
}

function renderFeed() {
    const feed = document.getElementById('wr-feed');
    const items = getFilteredItems();
    if (!items.length) {
        feed.innerHTML = `<div class="wr-empty">${escHtml(i18n.t('noLinksYet'))}</div>`;
        return;
    }

    // Bring focused domain to top if specified
    const focused = currentIntel.focusedDomain || '';
    const ordered = [...items].sort((a, b) => {
        if (focused && a.finalDom === focused && b.finalDom !== focused) return -1;
        if (focused && b.finalDom === focused && a.finalDom !== focused) return 1;
        return (b.risk?.score || 0) - (a.risk?.score || 0);
    });

    feed.innerHTML = ordered.map((it, idx) => {
        const flagSvg = renderCountryFlagSvg(it.code, { width: 16, height: 11, className: 'ls-flag-svg' });
        const riskLevel = it.risk?.level || 'safe';
        const riskScore = it.risk?.score || 0;
        const riskBadgeCls = riskScore >= 40 ? 'badge-danger' : (riskScore >= 20 ? 'badge-warn' : 'badge-safe');
        const ports = Array.isArray(it.ports) ? it.ports : [];
        const vulns = Array.isArray(it.vulns) ? it.vulns : [];
        const hasShodan = ports.length > 0 || vulns.length > 0;

        const shodanBlock = hasShodan
            ? `<div class="lc-shodan">
                <span>📡</span>
                ${ports.slice(0, 7).map(p => `<span class="port-tag ${RISKY_SHODAN_PORTS.has(Number(p)) ? 'risky' : ''}">${escHtml(p)}</span>`).join('')}
                ${vulns.length ? `<span class="badge-chip badge-danger wr-ltr-pill" style="margin-inline-start:auto;">🚨 ${vulns.length} CVE</span>` : `<span class="badge-chip badge-safe wr-ltr-pill" style="margin-inline-start:auto;">✅ 0 CVE</span>`}
              </div>`
            : '';

        const hopsBlock = (it.isRedirect && it.hops && it.hops.length > 1)
            ? `<div class="lc-hops">🔀 ${it.hops.map(escHtml).join(' → ')}</div>`
            : '';

        return `
            <article class="link-card risk-${escHtml(riskLevel)} ${focused && it.finalDom === focused ? 'focused' : ''}" data-idx="${idx}">
                <div class="lc-top">
                    <div class="lc-dom-wrap">
                        ${flagSvg}
                        <a href="${safeHref(it.cleanUrl || it.finalUrl)}" target="_blank" rel="noopener" class="lc-dom">${escHtml(it.finalDom)}</a>
                    </div>
                    <div class="lc-badges">
                        ${it.isHttps ? '<span class="badge-chip badge-safe">🔒 HTTPS</span>' : '<span class="badge-chip badge-danger">🔓 HTTP</span>'}
                        <span class="badge-chip ${riskBadgeCls}">🛡️ ${riskScore}</span>
                    </div>
                </div>
                <div class="lc-meta">
                    <code>${escHtml(it.ip || i18n.t('unresolvedIp'))}</code>
                    ${it.city && it.city !== '-' ? `<span>📍 ${escHtml(it.city)}</span>` : ''}
                    ${it.provider ? `<span class="lc-cloud">${escHtml(it.providerIcon || '☁️')} ${escHtml(it.provider)}</span>` : ''}
                    <span>${escHtml(it.isp || '-')}</span>
                </div>
                ${hopsBlock}
                ${shodanBlock}
                <div class="lc-rdap" id="rdap-${idx}"></div>
                <div class="lc-actions">
                    ${it.ip ? `<button type="button" class="lc-btn btn-shodan-scan" data-ip="${escHtml(it.ip)}" data-dom="${escHtml(it.finalDom)}">📡 ${escHtml(i18n.t('scanShodanBtn'))}</button>` : ''}
                    ${it.ip ? `<button type="button" class="lc-btn btn-rdap-scan" data-ip="${escHtml(it.ip)}" data-idx="${idx}">⚡ ${escHtml(i18n.t('liveRdapBtn'))}</button>` : ''}
                    <button type="button" class="lc-btn btn-copy-md" data-idx="${idx}">📝 MD</button>
                    <a href="${safeHref(getDomainWhoisUrl(it.rootDom || it.finalDom))}" target="_blank" rel="noopener" class="lc-btn">Whois</a>
                    ${it.ip ? `<a href="${safeHref(getIpWhoisUrl(it.ip))}" target="_blank" rel="noopener" class="lc-btn">BGP</a>` : ''}
                    ${it.ip ? `<a href="${safeHref(getShodanHostUrl(it.ip))}" target="_blank" rel="noopener" class="lc-btn">Shodan</a>` : ''}
                    <a href="${safeHref(getVirusTotalDomainUrl(it.finalDom))}" target="_blank" rel="noopener" class="lc-btn">VT</a>
                </div>
            </article>`;
    }).join('');

    feed.querySelectorAll('.btn-shodan-scan').forEach(btn => {
        btn.addEventListener('click', async () => {
            btn.textContent = '⏳ ...';
            const res = await sendBg({ type: 'LS_FETCH_SHODAN', ip: btn.dataset.ip, domain: btn.dataset.dom });
            if (res?.ok && res.shodan) {
                showToast(`📡 ${i18n.t('toastShodanResult')} (${res.shodan.ports?.length || 0} / ${res.shodan.vulns?.length || 0} CVE)`);
                await refreshActiveTabIntel();
            } else {
                btn.textContent = `📡 ${i18n.t('scanShodanBtn')}`;
                showToast(`⚠️ ${i18n.t('shodanUnavailable')}`);
            }
        });
    });

    feed.querySelectorAll('.btn-rdap-scan').forEach(btn => {
        btn.addEventListener('click', async () => {
            const box = document.getElementById(`rdap-${btn.dataset.idx}`);
            if (!box) return;
            box.style.display = 'block';
            box.textContent = `⏳ ${i18n.t('rdapQuerying')}`;
            const res = await sendBg({ type: 'LS_FETCH_RDAP', ip: btn.dataset.ip });
            if (res?.ok && res.rdap) {
                box.innerHTML = `<b>${escHtml(res.rdap.netName)}</b> · <code>${escHtml(res.rdap.netRange)}</code> · ${escHtml(i18n.t('rdapUpdated'))} ${escHtml(res.rdap.updated)}`;
            } else {
                box.textContent = `⚠️ ${i18n.t('rdapUnavailable')}`;
            }
        });
    });

    feed.querySelectorAll('.btn-copy-md').forEach(btn => {
        btn.addEventListener('click', async () => {
            const it = ordered[Number(btn.dataset.idx)];
            if (!it) return;
            const md = buildMarkdownSecurityCard(
                {
                    domain: it.finalDom,
                    rootDomain: it.rootDom,
                    ip: it.ip,
                    code: it.code,
                    rawCountry: it.country,
                    city: it.city,
                    isp: it.isp,
                    provider: it.provider ? { name: it.provider, icon: it.providerIcon || '☁️' } : null,
                    isPhish: it.isPhish
                },
                { finalUrl: it.finalUrl, cleanUrl: it.cleanUrl, hops: it.hops, strippedCount: it.strippedCount },
                (it.ports?.length || it.vulns?.length) ? { ports: it.ports, vulns: it.vulns } : null,
                { lang: i18n.locale, nameFormat: config.nameFormat }
            );
            await copyTextSafe(md);
            showToast(`📝 ${i18n.t('markdownCopied')}`);
        });
    });
}

function renderAll() {
    renderOverview(currentIntel);
    renderFeed();
}

async function refreshActiveTabIntel() {
    const res = await sendBg({ type: 'LS_GET_TAB_INTEL', tabId: pinnedTabId || undefined });
    if (res?.ok && res.intel) {
        currentIntel = res.intel;
        renderAll();
    }
}

function bindEvents() {
    document.getElementById('wr-search').addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderFeed();
    });

    document.getElementById('filter-pills').querySelectorAll('.fpill').forEach(btn => {
        btn.addEventListener('click', () => {
            activeFilter = btn.dataset.filter;
            document.querySelectorAll('.fpill').forEach(b => b.classList.toggle('active', b === btn));
            renderFeed();
        });
    });

    document.getElementById('btn-clear-country').addEventListener('click', () => {
        activeCountryFilter = '';
        renderAll();
    });

    document.getElementById('wr-rescan').addEventListener('click', async () => {
        await sendBg({ type: 'LS_RESCAN_TAB', tabId: pinnedTabId || undefined });
        showToast(`🔄 ${i18n.t('toastRescanning')}`);
    });

    document.getElementById('exp-html').addEventListener('click', () => {
        const items = getFilteredItems();
        const host = currentIntel.host || 'page';
        const dateStr = new Date().toISOString().slice(0, 10);
        const html = buildHtmlWarRoomReport(items, { currentHost: host, dateStr });
        downloadTextFile(`linkscope-warroom-${host}-${dateStr}.html`, html, 'text/html;charset=utf-8');
        showToast(`📄 ${i18n.t('toastExportedHtml')} (${items.length})`);
    });

    document.getElementById('exp-csv').addEventListener('click', () => {
        const items = getFilteredItems();
        const host = currentIntel.host || 'page';
        const dateStr = new Date().toISOString().slice(0, 10);
        const csv = buildCsvReport(items);
        downloadTextFile(`linkscope-intel-${host}-${dateStr}.csv`, csv, 'text/csv;charset=utf-8');
        showToast(`📊 ${i18n.t('toastExportedCsv')} (${items.length})`);
    });

    document.getElementById('exp-md').addEventListener('click', async () => {
        const items = getFilteredItems();
        const host = currentIntel.host || 'page';
        const md = buildPageMarkdownDigest(items, host);
        try {
            await navigator.clipboard.writeText(md);
            showToast(`📝 ${i18n.t('toastCopiedMdBrief')} (${items.length})`);
        } catch (e) {
            downloadTextFile(`linkscope-briefing-${host}.md`, md, 'text/markdown;charset=utf-8');
            showToast(`📝 ${i18n.t('toastDownloadedMdBrief')} (${items.length})`);
        }
    });

    // Live updates from Background Service Worker
    chrome.runtime.onMessage.addListener((msg) => {
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'LS_CONFIG_UPDATED' && msg.config) {
            config = normalizeExtensionConfig(msg.config);
            applyThemeAndI18n(msg.i18n || null);
            renderAll();
        } else if (msg.type === 'LS_I18N_UPDATED' && msg.i18n) {
            applyThemeAndI18n(msg.i18n);
            renderAll();
        } else if (msg.type === 'LS_TAB_INTEL_UPDATED' && msg.intel) {
            if (pinnedTabId) {
                if (msg.tabId === pinnedTabId) {
                    currentIntel = msg.intel;
                    renderAll();
                }
                return;
            }
            chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
                if (!tab || tab.id === msg.tabId) {
                    currentIntel = msg.intel;
                    renderAll();
                }
            }).catch(() => {});
        }
    });

    chrome.tabs?.onActivated?.addListener(() => {
        if (!pinnedTabId) refreshActiveTabIntel();
    });
    chrome.windows?.onFocusChanged?.addListener((winId) => {
        if (!pinnedTabId && winId !== chrome.windows.WINDOW_ID_NONE) refreshActiveTabIntel();
    });
}

async function init() {
    bindEvents();
    const cfgRes = await sendBg({ type: 'LS_GET_CONFIG', navLangs: getNavLangs() });
    if (cfgRes?.ok && cfgRes.config) {
        config = normalizeExtensionConfig(cfgRes.config);
    }
    applyThemeAndI18n(cfgRes?.i18n || null);
    await refreshActiveTabIntel();
}

init();

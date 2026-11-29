// LinkScope Core — Markdown Security Review Card, Page Briefing Digest, CSV & HTML War-Room Exporters

import { escHtml, safeHref, escMdInline, countryCodeToFlagEmoji, getRootDomain, computeLinkRisk } from './security.js';
import { renderCountryFlagSvg } from './flags.js';
import { CLOUD_PROVIDER_LINKS } from './cloud.js';
import { PRODUCT_LINKS, getDomainWhoisUrl, getIpWhoisUrl, getShodanHostUrl, getVirusTotalDomainUrl } from './intel.js';
import { formatCountryName } from './themes.js';

export function buildMarkdownSecurityCard(info, resolved, shodan, opts = {}) {
    info = info || {};
    resolved = resolved || {};
    const rawDomain = info.domain || resolved.finalDomain || '';
    const domain = escMdInline(rawDomain || 'unknown');
    const rawRootDom = info.rootDomain || getRootDomain(rawDomain);
    const rawIp = typeof info.ip === 'string' ? info.ip.trim() : '';
    const ip = escMdInline(rawIp || 'Unresolved');
    const targetCleanUrl = escMdInline(resolved.cleanUrl || resolved.finalUrl || '');
    const hasHttpScheme = /^https?:\/\//i.test(targetCleanUrl);
    const isHttps = /^https:\/\//i.test(targetCleanUrl);
    const flag = countryCodeToFlagEmoji(info.code);
    const country = escMdInline(
        typeof opts.formatCountry === 'function'
            ? opts.formatCountry(info.code, info.rawCountry)
            : formatCountryName(info.code, info.rawCountry, opts)
    );
    const city = info.city && info.city !== '-' ? ` (${escMdInline(info.city)})` : '';
    const cloudStr = info.provider ? `${info.provider.icon} ${escMdInline(info.provider.name)} · ` : '';
    const ispStr = escMdInline(info.isp || '-');

    let shodanLine = 'Not scanned';
    const sh = shodan || info.shodan;
    const shPorts = sh && Array.isArray(sh.ports) ? sh.ports : [];
    const shVulns = sh && Array.isArray(sh.vulns) ? sh.vulns : [];
    if (sh) {
        if (sh.notFound || (!shPorts.length && !shVulns.length)) {
            shodanLine = 'No exposed services indexed';
        } else {
            const portsText = shPorts.length ? `Ports: \`${shPorts.slice(0, 12).join(', ')}${shPorts.length > 12 ? ', ...' : ''}\`` : 'Ports: none';
            const cveText = shVulns.length > 0
                ? `🚨 **${shVulns.length} CVE${shVulns.length > 1 ? 's' : ''}** (\`${shVulns.slice(0, 5).map(escMdInline).join(', ')}${shVulns.length > 5 ? ', ...' : ''}\`)`
                : '✅ 0 known CVEs';
            shodanLine = `${portsText} · ${cveText}`;
        }
    }

    const hopsText = (resolved.hops && resolved.hops.length > 1)
        ? resolved.hops.map(h => `\`${escMdInline(h)}\``).join(' → ')
        : `Direct (\`${domain}\`)`;
    const trackerNote = resolved.strippedCount > 0 ? ` (${resolved.strippedCount} tracker${resolved.strippedCount > 1 ? 's' : ''} stripped)` : '';

    const risks = [];
    if (info.isPhish) risks.push('⚠️ Suspected Punycode homograph domain');
    if (hasHttpScheme && !isHttps) risks.push('🔓 Unencrypted HTTP');
    if (shVulns.length > 0) risks.push(`🚨 ${shVulns.length} known CVE(s)`);
    const riskLine = risks.length ? risks.join(' · ') : '✅ None detected';

    const mdUrl = (u) => String(u || '').replace(/\(/g, '%28').replace(/\)/g, '%29');
    const auditLinks = [];
    if (rawRootDom) auditLinks.push(`[Whois](${mdUrl(getDomainWhoisUrl(rawRootDom))})`);
    if (rawIp) {
        auditLinks.push(`[BGP/IP](${mdUrl(getIpWhoisUrl(rawIp))})`);
        auditLinks.push(`[Shodan](${mdUrl(getShodanHostUrl(rawIp))})`);
    }
    if (rawDomain) auditLinks.push(`[VirusTotal](${mdUrl(getVirusTotalDomainUrl(rawDomain))})`);

    const schemeSuffix = hasHttpScheme ? ` (${isHttps ? '🔒 HTTPS' : '🔓 HTTP'})` : '';
    const attributionUrl = opts.attributionUrl || PRODUCT_LINKS.homepage;
    const lines = [
        `### 🔍 LinkScope Security Review — \`${domain}\``,
        `- **Destination**: \`${targetCleanUrl || domain}\`${schemeSuffix}`,
        `- **Server IP**: \`${ip}\` · ${flag} ${country}${city}`,
        `- **Cloud / ASN**: ${cloudStr}${ispStr}`,
        `- **Shodan Ports & CVEs**: ${shodanLine}`,
        `- **Redirect Chain**: ${hopsText}${trackerNote}`,
        `- **Risk Signals**: ${riskLine}`
    ];
    if (auditLinks.length > 0) {
        lines.push(`- **Quick Audit**: ${auditLinks.join(' · ')}`);
    }
    lines.push('', `*Inspected with [LinkScope](${attributionUrl})*`);
    return lines.join('\n');
}

export function buildCsvReport(items = []) {
    const header = [
        'Original URL', 'Final URL', 'Final Domain', 'Root Domain', 'IP Address',
        'Country Code', 'Country', 'City', 'ISP / ASN', 'Cloud Provider',
        'Shodan Open Ports', 'Shodan CVEs', 'HTTPS', 'Risk Score', 'Risk Signals', 'GeoIP Source'
    ];
    const rows = [header];
    for (const it of items) {
        const risk = it.risk || computeLinkRisk({
            domain: it.finalDom || it.domain,
            url: it.cleanUrl || it.finalUrl,
            isPhish: it.isPhish,
            shodan: { ports: it.ports || [], vulns: it.vulns || [] },
            isRedirect: it.isRedirect,
            hopsCount: (it.hops || []).length || 1,
            strippedCount: it.strippedCount || 0
        });
        rows.push([
            it.rawUrl || '',
            it.finalUrl || '',
            it.finalDom || it.domain || '',
            it.rootDom || it.rootDomain || '',
            it.ip || '',
            (it.code || '').toUpperCase(),
            it.country || '',
            it.city || '',
            it.isp || '',
            typeof it.provider === 'string' ? it.provider : (it.provider?.name || ''),
            (it.ports || []).join(' '),
            (it.vulns || []).join(' '),
            it.isHttps ? 'HTTPS' : 'HTTP',
            String(risk.score),
            risk.signals.join('; '),
            it.geoSource || ''
        ]);
    }
    const safeCsvCell = (val) => {
        const s = String(val == null ? '' : val);
        // Neutralize spreadsheet formula injection (CSV/DDE) while keeping bare '-' placeholder intact
        const neutralized = (/^[=+@\t\r]/.test(s) || /^-[^\s]/.test(s)) ? `'${s}` : s;
        return `"${neutralized.replace(/"/g, '""')}"`;
    };
    return '\uFEFF' + rows.map(r => r.map(safeCsvCell).join(',')).join('\r\n');
}

export function buildPageMarkdownDigest(items = [], sourceHost = 'page', dateStr = new Date().toISOString().slice(0, 10)) {
    const resolvedCount = items.filter(x => x.ip).length;
    const uniqueCountries = new Set(items.map(x => (x.code || '').toUpperCase()).filter(Boolean)).size;
    const highRiskCount = items.filter(x => (x.vulns && x.vulns.length > 0) || x.isPhish || !x.isHttps).length;

    const lines = [
        `## 🛡️ LinkScope Intelligence Briefing — \`${escMdInline(sourceHost)}\` (${dateStr})`,
        '',
        `> **Summary**: ${items.length} links audited · ${resolvedCount} resolved IPs · ${uniqueCountries} countries · ${highRiskCount} risk alert(s)`,
        '',
        '| Domain | IP | Country | Cloud / ASN | Shodan (Ports / CVEs) | Security |',
        '| :--- | :--- | :--- | :--- | :--- | :--- |'
    ];
    for (const it of items) {
        const dom = escMdInline(it.finalDom || it.domain || '-');
        const ip = it.ip ? `\`${escMdInline(it.ip)}\`` : 'Pending';
        const flag = countryCodeToFlagEmoji(it.code);
        const country = `${flag} ${escMdInline(it.country || (it.code || '-').toUpperCase())}`;
        const prov = typeof it.provider === 'string' ? it.provider : (it.provider?.name || '');
        const cloudAsn = escMdInline([prov, it.isp].filter(Boolean).join(' · ') || '-').replace(/\|/g, '/');
        const ports = Array.isArray(it.ports) && it.ports.length ? it.ports.slice(0, 5).join(', ') : '-';
        const cve = Array.isArray(it.vulns) && it.vulns.length ? `🚨 ${it.vulns.length} CVE` : '✅ 0 CVE';
        const sec = it.isPhish ? '⚠️ Punycode' : (it.isHttps ? '🔒 HTTPS' : '🔓 HTTP');
        lines.push(`| \`${dom}\` | ${ip} | ${country} | ${cloudAsn} | \`${ports}\` · ${cve} | ${sec} |`);
    }
    lines.push('', `*Generated offline with [LinkScope](${PRODUCT_LINKS.github})*`);
    return lines.join('\n');
}

export function buildHtmlWarRoomReport(items = [], { currentHost = 'page', dateStr = new Date().toISOString().slice(0, 10), editionLabel = 'Native MV3 War-Room Edition' } = {}) {
    const resolvedCount = items.filter(x => x.ip).length;
    const uniqueCountries = new Set(items.map(x => (x.code || '').toUpperCase()).filter(Boolean)).size;
    const cloudCount = items.filter(x => (typeof x.provider === 'string' ? x.provider : x.provider?.name)).length;
    const redirectCount = items.filter(x => x.isRedirect || x.strippedCount > 0).length;
    const httpRiskCount = items.filter(x => !x.isHttps).length;
    const cveHostCount = items.filter(x => x.vulns && x.vulns.length > 0).length;

    const rowsHtml = items.map(it => {
        const dom = it.finalDom || it.domain || '';
        const rootDom = it.rootDom || it.rootDomain || getRootDomain(dom);
        const provName = typeof it.provider === 'string' ? it.provider : (it.provider?.name || '');
        const cloudUrl = it.cloudUrl || (provName ? CLOUD_PROVIDER_LINKS[provName] || '' : '');
        const flagCell = renderCountryFlagSvg(it.code, { width: 18, height: 12, className: 'ls-flag-svg ls-flag-md' });
        const cloudCell = provName
            ? (cloudUrl
                ? `<a href="${safeHref(cloudUrl)}" target="_blank" rel="noopener" class="cloud-pill">☁️ ${escHtml(provName)} ↗</a>`
                : `<span class="cloud-pill">☁️ ${escHtml(provName)}</span>`)
            : '<span style="opacity:0.4;">-</span>';
        const protoCell = it.isHttps
            ? `<span style="display:inline-flex; align-items:center; gap:3px; white-space:nowrap; color:#10b981; font-weight:600; font-size:11px;">🔒 HTTPS</span>`
            : `<a href="${safeHref('https://www.ssllabs.com/ssltest/analyze.html?d=' + encodeURIComponent(dom))}" target="_blank" rel="noopener" style="display:inline-flex; align-items:center; gap:3px; white-space:nowrap; color:#ef4444; font-weight:700; font-size:11px; text-decoration:underline;">🔓 HTTP ⚠️</a>`;
        const ports = Array.isArray(it.ports) ? it.ports : [];
        const vulns = Array.isArray(it.vulns) ? it.vulns : [];
        const shodanCell = (ports.length || vulns.length)
            ? `<div style="display:inline-flex; flex-wrap:wrap; align-items:center; gap:5px;">${ports.length ? `<code>${escHtml(ports.slice(0, 6).join(', '))}</code>` : ''}${vulns.length ? `<span style="color:#f87171; font-weight:700; white-space:nowrap;">🚨 ${vulns.length} CVE</span>` : '<span style="color:#10b981; white-space:nowrap;">✅ 0 CVE</span>'}</div>`
            : '<span style="opacity:0.45;">-</span>';

        return `<tr data-search="${escHtml((dom + ' ' + (it.ip || '') + ' ' + (it.country || '') + ' ' + provName + ' ' + (it.isp || '')).toLowerCase())}">
            <td><a href="${safeHref(it.finalUrl || it.cleanUrl)}" target="_blank" rel="noopener" style="color:#60a5fa; font-weight:600; text-decoration:none;">${escHtml(dom)}</a><div style="font-size:10.5px; color:#64748b; max-width:260px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(it.cleanUrl || it.finalUrl || '')}</div></td>
            <td><code>${escHtml(it.ip || 'Pending')}</code></td>
            <td><span class="country-cell">${flagCell}<span>${escHtml(it.country || (it.code || '-').toUpperCase())}</span></span></td>
            <td>${cloudCell}</td>
            <td style="font-size:11.5px; color:#94a3b8;">${escHtml(it.isp || '-')}</td>
            <td style="font-size:11px;">${shodanCell}</td>
            <td>${protoCell}</td>
            <td>
                <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    <a href="${safeHref(getDomainWhoisUrl(rootDom))}" target="_blank" rel="noopener" class="act-btn">🔍 Whois</a>
                    ${it.ip ? `<a href="${safeHref(getIpWhoisUrl(it.ip))}" target="_blank" rel="noopener" class="act-btn">🌐 BGP</a>` : ''}
                    ${it.ip ? `<a href="${safeHref(getShodanHostUrl(it.ip))}" target="_blank" rel="noopener" class="act-btn">📡 Shodan</a>` : ''}
                    <a href="${safeHref(getVirusTotalDomainUrl(dom))}" target="_blank" rel="noopener" class="act-btn">🛡️ VT</a>
                </div>
            </td>
        </tr>`;
    }).join('\n');

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>LinkScope Intelligence War-Room — ${escHtml(currentHost)} (${escHtml(dateStr)})</title>
<style>
    body { margin:0; padding:24px; background:#0b0f19; color:#f1f5f9; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif; font-variant-numeric:tabular-nums; }
    .container { max-width:1400px; margin:0 auto; }
    .header { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; border-bottom:1px solid #1e293b; padding-bottom:16px; }
    .kpi-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(160px, 1fr)); gap:12px; margin:16px 0; }
    .kpi-card { background:#111827; border:1px solid #1f2937; border-radius:10px; padding:12px 16px; }
    .kpi-val { font-size:22px; font-weight:700; color:#38bdf8; }
    .kpi-lbl { font-size:11px; color:#94a3b8; margin-top:3px; }
    .search-bar { width:100%; box-sizing:border-box; padding:10px 14px; border-radius:8px; border:1px solid #334155; background:#111827; color:#f8fafc; margin-bottom:14px; font-size:13px; }
    table { width:100%; border-collapse:collapse; background:#111827; border-radius:10px; overflow:hidden; font-size:12.5px; }
    th { text-align:left; background:#1e293b; color:#cbd5e1; padding:10px 12px; font-size:11px; text-transform:uppercase; letter-spacing:0.04em; }
    td { padding:10px 12px; border-bottom:1px solid #1f2937; vertical-align:middle; }
    tr:hover td { background:rgba(30,41,59,0.55); }
    code { background:#1e293b; padding:2px 6px; border-radius:4px; font-family:ui-monospace,monospace; font-size:11.5px; }
    .country-cell { display:inline-flex; align-items:center; gap:6px; white-space:nowrap; }
    .ls-flag-svg { display:inline-block; width:18px; height:12px; border-radius:2px; box-shadow:0 0 0 0.5px rgba(148,163,184,0.35); flex:0 0 auto; }
    .cloud-pill { display:inline-flex; align-items:center; gap:4px; white-space:nowrap; background:#1e293b; color:#38bdf8; border:1px solid #334155; padding:2px 7px; border-radius:5px; text-decoration:none; font-size:11px; }
    .act-btn { display:inline-flex; align-items:center; gap:3px; padding:4px 8px; border-radius:6px; background:#1e293b; border:1px solid #334155; color:#e2e8f0; text-decoration:none; font-size:11px; white-space:nowrap; }
    .act-btn:hover { border-color:#3b82f6; color:#fff; }
    .act-primary { background:#2563eb; border-color:#3b82f6; color:#fff; }
</style>
</head>
<body>
<div class="container">
    <div class="header">
        <div>
            <h1 style="margin:0; font-size:20px;">🌐 LinkScope — Hyperlink Intelligence War-Room Report</h1>
            <div style="font-size:12px; color:#94a3b8; margin-top:4px;">Source Host: <b>${escHtml(currentHost)}</b> · Generated: ${escHtml(dateStr)} · ${escHtml(editionLabel)}</div>
        </div>
        <div style="display:flex; gap:8px;">
            <a href="${safeHref(PRODUCT_LINKS.github)}" target="_blank" rel="noopener" class="act-btn act-primary" style="padding:7px 14px; font-size:12px;">⚡ LinkScope Suite</a>
        </div>
    </div>
    <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-val">${items.length}</div><div class="kpi-lbl">Total Hyperlinks Audited</div></div>
        <div class="kpi-card"><div class="kpi-val">${resolvedCount}</div><div class="kpi-lbl">Resolved Server IPs</div></div>
        <div class="kpi-card"><div class="kpi-val">${uniqueCountries}</div><div class="kpi-lbl">Destination Countries</div></div>
        <div class="kpi-card"><div class="kpi-val">${cloudCount}</div><div class="kpi-lbl">Cloud / CDN Nodes</div></div>
        <div class="kpi-card"><div class="kpi-val">${redirectCount}</div><div class="kpi-lbl">Redirects / Trackers Cleaned</div></div>
        <div class="kpi-card"><div class="kpi-val" style="color:${cveHostCount > 0 ? '#ef4444' : '#10b981'};">${cveHostCount}</div><div class="kpi-lbl">Hosts with Shodan CVEs</div></div>
        <div class="kpi-card"><div class="kpi-val" style="color:${httpRiskCount > 0 ? '#ef4444' : '#10b981'};">${httpRiskCount}</div><div class="kpi-lbl">Unencrypted HTTP Endpoints</div></div>
    </div>
    <input type="text" id="q" class="search-bar" placeholder="Filter by domain, IP, country, cloud provider, or ASN..." oninput="const v=this.value.toLowerCase(); document.querySelectorAll('tbody tr').forEach(r=>{r.style.display=r.dataset.search.includes(v)?'':'none';});" />
    <table>
        <thead>
            <tr>
                <th>Destination Domain & Clean URL</th>
                <th>Server IP</th>
                <th>Country</th>
                <th>Cloud / CDN</th>
                <th>ISP / ASN</th>
                <th>Shodan Ports / CVEs</th>
                <th>Security</th>
                <th>OSINT & Audit Tools</th>
            </tr>
        </thead>
        <tbody>
            ${rowsHtml}
        </tbody>
    </table>
</div>
</body>
</html>`;
}

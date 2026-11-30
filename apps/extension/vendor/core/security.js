// LinkScope Core — Security Escaping, Domain Utilities & Risk Scoring Engine

export const SECOND_LEVEL_TLDS = new Set([
    'com', 'co', 'org', 'net', 'edu', 'gov', 'ac', 'ne', 'or', 'go',
    'idv', 'game', 'club', 'ebiz', 'mil', 'nom', 'sch', 'lg', 'res'
]);

export const RISKY_SHODAN_PORTS = new Set([
    21, 22, 23, 25, 135, 139, 445, 1433, 3306, 3389, 5432, 5900, 6379, 9200, 27017
]);

export const SUSPICIOUS_TLDS = new Set([
    'zip', 'mov', 'top', 'xyz', 'gq', 'tk', 'ml', 'cf', 'ga', 'click', 'loan', 'work', 'country'
]);

export function escHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function safeHref(url) {
    if (!url || typeof url !== 'string') return '#';
    const trimmed = url.trim();
    if (!/^https?:\/\//i.test(trimmed)) return '#';
    return escHtml(trimmed);
}

export function safeAccentColor(color) {
    return (typeof color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(color.trim())) ? color.trim() : '#3b82f6';
}

export function escMdInline(str) {
    return String(str == null ? '' : str).replace(/[`\r\n]/g, ' ').trim();
}

export function countryCodeToFlagEmoji(code) {
    if (!code || typeof code !== 'string') return '🌐';
    const upper = code.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(upper)) return '🌐';
    const normalized = upper === 'UK' ? 'GB' : upper;
    return String.fromCodePoint(
        0x1F1E6 + normalized.charCodeAt(0) - 65,
        0x1F1E6 + normalized.charCodeAt(1) - 65
    );
}

export function getRootDomain(hostname) {
    if (!hostname) return '';
    const h = String(hostname).toLowerCase().replace(/\.$/, '');
    if (/^(\d+\.){3}\d+$/.test(h) || h.includes(':')) return h;
    const parts = h.split('.');
    if (parts.length <= 2) return h;
    if (parts.length >= 3 && parts[parts.length - 1].length === 2 && SECOND_LEVEL_TLDS.has(parts[parts.length - 2])) {
        return parts.slice(-3).join('.');
    }
    return parts.slice(-2).join('.');
}

export function isSameSiteDomain(targetHost, currentHost) {
    if (!targetHost || !currentHost) return false;
    const h1 = String(targetHost).toLowerCase();
    const h2 = String(currentHost).toLowerCase();
    if (h1 === h2) return true;
    const r1 = getRootDomain(h1);
    const r2 = getRootDomain(h2);
    if (r1 === r2) return true;
    if (/^google\.[a-z.]+$/.test(r1) && /^google\.[a-z.]+$/.test(r2)) return true;
    return false;
}

export function isPrivateOrLocalIp(ip) {
    if (!ip || typeof ip !== 'string') return true;
    const s = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (!s) return true;
    if (s.includes(':')) {
        if (s === '::' || s === '::1' || s.startsWith('fc') || s.startsWith('fd') || s.startsWith('fe80')) return true;
        if (s.startsWith('::ffff:')) return isPrivateOrLocalIp(s.slice(7));
        return false;
    }
    return /^(?:127\.|10\.|192\.168\.|169\.254\.|0\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(s);
}

export function isValidIpv4(ip) {
    if (typeof ip !== 'string') return false;
    const m = ip.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (!m) return false;
    for (let i = 1; i <= 4; i++) {
        const n = Number(m[i]);
        if (n < 0 || n > 255) return false;
    }
    return true;
}

export function ipv4ToUint32(ip) {
    if (!isValidIpv4(ip)) return null;
    const parts = ip.trim().split('.');
    return (((Number(parts[0]) << 24) | (Number(parts[1]) << 16) | (Number(parts[2]) << 8) | Number(parts[3])) >>> 0);
}

export function uint32ToIpv4(num) {
    const u = num >>> 0;
    return `${(u >>> 24) & 255}.${(u >>> 16) & 255}.${(u >>> 8) & 255}.${u & 255}`;
}

export function checkPhishing(domain, enabled = true) {
    if (!enabled || !domain) return false;
    const d = String(domain);
    return d.startsWith('xn--') || d.includes('.xn--') || /[^\u0000-\u007F]/.test(d);
}

export function isBlacklistedDomain(hostname, blacklistStr = '') {
    if (!blacklistStr || !hostname) return false;
    const h = String(hostname).toLowerCase();
    return String(blacklistStr).split('\n').some(line => {
        const b = line.trim().toLowerCase();
        return b && (h === b || h.endsWith('.' + b));
    });
}

/**
 * Compute a deterministic 0–100 Risk Score and categorical risk tier for an inspected link.
 * Returns { score, level: 'safe'|'low'|'medium'|'high'|'critical', signals: string[] }
 */
export function computeLinkRisk({ domain = '', url = '', isPhish = undefined, detectPhishing = true, shodan = null, isRedirect = false, hopsCount = 1, strippedCount = 0 } = {}) {
    let score = 0;
    const signals = [];
    const lowerUrl = String(url || '').toLowerCase();
    const lowerDom = String(domain || '').toLowerCase();

    const phishHit = detectPhishing === false
        ? false
        : (typeof isPhish === 'boolean' ? isPhish : checkPhishing(lowerDom, true));
    if (phishHit) {
        score += 55;
        signals.push('Punycode / Homograph IDN');
    }
    if (lowerUrl.startsWith('http://')) {
        score += 22;
        signals.push('Unencrypted HTTP');
    }
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(lowerDom)) {
        score += 18;
        signals.push('Raw IP URL');
    }
    const tld = lowerDom.includes('.') ? lowerDom.split('.').pop() : '';
    if (tld && SUSPICIOUS_TLDS.has(tld)) {
        score += 12;
        signals.push(`High-abuse TLD (.${tld})`);
    }
    const vulns = shodan && Array.isArray(shodan.vulns) ? shodan.vulns : [];
    if (vulns.length > 0) {
        score += Math.min(45, 22 + vulns.length * 6);
        signals.push(`${vulns.length} Shodan CVE${vulns.length > 1 ? 's' : ''}`);
    }
    const ports = shodan && Array.isArray(shodan.ports) ? shodan.ports : [];
    const riskyPorts = ports.filter(p => RISKY_SHODAN_PORTS.has(Number(p)));
    if (riskyPorts.length > 0) {
        score += Math.min(18, 6 + riskyPorts.length * 4);
        signals.push(`Exposed admin/DB ports (${riskyPorts.slice(0, 4).join(', ')})`);
    }
    if (isRedirect && hopsCount >= 3) {
        score += 10;
        signals.push(`Multi-hop redirect (${hopsCount} hops)`);
    }
    if (strippedCount >= 3) {
        score += 5;
        signals.push(`${strippedCount} tracking params`);
    }

    score = Math.min(100, score);
    let level = 'safe';
    if (score >= 65) level = 'critical';
    else if (score >= 40) level = 'high';
    else if (score >= 20) level = 'medium';
    else if (score > 0) level = 'low';

    return { score, level, signals };
}

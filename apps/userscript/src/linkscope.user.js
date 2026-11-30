// ==UserScript==
// @name         LinkScope — Hyperlink IP, Geo, Redirect & Threat Inspector
// @name:en      LinkScope — Hyperlink IP, Geo, Redirect & Threat Inspector
// @name:zh-TW   LinkScope — 超連結 IP 國別、跳轉穿透與資安情報檢測器
// @name:zh-CN   LinkScope — 超链接 IP 国别、跳转穿透与安全情报检测器
// @name:ja      LinkScope — リンク先 IP・国籍・リダイレクト・脅威インスペクター
// @name:es      LinkScope — Inspector de IP, País, Redirecciones y Amenazas
// @name:de      LinkScope — Hyperlink-IP-, Geo-, Weiterleitungs- & Sicherheitsinspektor
// @name:ru      LinkScope — Инспектор IP, гео, редиректов и угроз для ссылок
// @namespace    https://greasyfork.org/scripts/604584
// @version      2.3.0
// @description  Inspect destination IP, Kinetic Adaptive Morphing badges (Normal <-> Expanded mode with spring transitions), offline full-color SVG country flags (216+ flags / 251 regions, 100% CSP-immune), ASN/CDN provider, Shodan open ports & CVEs, and multi-hop redirects.
// @description:en Inspect destination IP, Kinetic Adaptive Morphing badges (Normal <-> Expanded mode with spring transitions), offline full-color SVG country flags (216+ flags / 251 regions, 100% CSP-immune), ASN/CDN provider, Shodan open ports & CVEs, and multi-hop redirects.
// @description:zh-TW 即時透視連結目標 IP、智慧動態變形徽章（通常模式↔展開模式流暢過渡動畫與可自訂觸發條件）、216+ 離線全彩 SVG 向量國旗（100% CSP 免疫）、34+ 雲端機房、Shodan 埠口與 CVE 漏洞、多層跳轉穿透。內建 Markdown 資安審查卡、互動式 HTML/CSV 戰情室與純淨零廣告 Shadow DOM 介面。
// @description:zh-CN 即时透视链接目标 IP、智能动态变形徽章（通常模式↔展开模式流畅过渡动画与可自定义触发条件）、216+ 离线全彩 SVG 矢量国旗（100% CSP 免疫）、34+ 云端机房、Shodan 端口与 CVE 漏洞、多层跳转穿透。内置 Markdown 安全审查卡、交互式 HTML/CSV 战情室与纯净零广告 Shadow DOM 界面。
// @description:ja リンク先のサーバーIP、200以上のオフラインSVGベクター国旗（CSP完全対応）、34以上のクラウド/CDN、Shodan開放ポート・CVE、多段階リダイレクト終点を表示。Markdownセキュリティカード、HTML/CSVレポート、196以上の言語、広告ゼロのShadow DOM UI搭載。
// @description:es Muestra la IP del servidor, banderas vectoriales SVG sin conexión (200+ países, inmunes a CSP), proveedor ASN/CDN, puertos abiertos y CVEs de Shodan, y redirecciones. Incluye tarjetas Markdown de seguridad, exportación HTML/CSV, más de 196 idiomas y UI Shadow DOM sin anuncios.
// @description:de Zeigt Ziel-IP, offline Vollfarb-SVG-Länderflaggen (200+ Länder, 100% CSP-immun), ASN/CDN-Anbieter, offene Shodan-Ports & CVEs sowie Weiterleitungsketten inline oder per Hover. Mit Markdown-Sicherheitskarten, HTML/CSV-Export, 196+ Sprachen und werbefreier Shadow-DOM-UI.
// @description:ru Показывает IP сервера, офлайн полноцветные SVG-флаги (200+ стран, 100% защита от CSP), ASN/CDN, открытые порты и CVE из Shodan и цепочки редиректов. Включает Markdown-карточки безопасности, экспорт HTML/CSV, 196+ языков и чистый Shadow DOM UI без рекламы.
// @author       KeevYelz
// @homepageURL  https://greasyfork.org/en/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector
// @supportURL   https://greasyfork.org/en/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector/feedback
// @license      MIT
// @match        *://*/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_setClipboard
// @grant        GM_registerMenuCommand
// @connect      dns.google
// @connect      cloudflare-dns.com
// @connect      doh.pub
// @connect      ipwho.is
// @connect      free.freeipapi.com
// @connect      internetdb.shodan.io
// @connect      rdap.arin.net
// @connect      rdap.apnic.net
// @connect      rdap.ripe.net
// @connect      rdap.db.ripe.net
// @connect      rdap.lacnic.net
// @connect      rdap.afrinic.net
// @connect      translate.googleapis.com
// @run-at       document-end
// ==/UserScript==

(function () {
    'use strict';
    if (window.top !== window.self) return;
    if (!document.body) return;
    if (document.contentType && /^(?:image\/svg\+xml|(?:application|text)\/(?:(?:rss|atom)\+)?xml|(?:application|text)\/(?:[a-z0-9.+-]+\+)?json)$/i.test(document.contentType)) return;

    // Safe One-Way Capability-Negotiated Mutual-DLC Protocol:
    // Reads Extension-advertised `data-linkscope-ext-caps` (strictly one-way; never triggers privileged SW calls).
    // Yields EVERY overlapping core module cleanly (0% fighting, 0 duplicate UI) while letting non-overlapping DLC hooks run.
    const CORE_OVERLAP_CAPS = ['badges', 'card', 'drawer', 'jit-sanitize'];
    function readExtensionCapabilities(detailCaps) {
        if (Array.isArray(detailCaps) && detailCaps.length) {
            return new Set(detailCaps.map(c => String(c).trim().toLowerCase()).filter(Boolean));
        }
        const ds = document.documentElement && document.documentElement.dataset;
        if (ds && typeof ds.linkscopeExtCaps === 'string' && ds.linkscopeExtCaps.trim()) {
            return new Set(ds.linkscopeExtCaps.split(',').map(c => c.trim().toLowerCase()).filter(Boolean));
        }
        if (ds && ds.linkscopeExt === 'active') {
            return new Set(CORE_OVERLAP_CAPS);
        }
        return new Set();
    }

    function notifyUserDlcHooks(extCapsSet) {
        const extVersion = (document.documentElement && document.documentElement.dataset && document.documentElement.dataset.linkscopeExtVersion) || '';
        const ctx = Object.freeze({
            mode: extCapsSet.size > 0 ? 'dlc-standby' : 'standalone',
            userscriptVersion: '2.3.0',
            extVersion,
            extCaps: Array.from(extCapsSet)
        });
        try { window.__LINKSCOPE_DLC_STATUS__ = ctx; } catch (e) {}
        try {
            const hooks = window.__LINKSCOPE_USER_DLC_HOOKS__;
            if (Array.isArray(hooks)) {
                for (const fn of hooks) {
                    if (typeof fn === 'function') {
                        try { fn(ctx); } catch (err) {}
                    }
                }
            }
        } catch (e) {}
    }

    const initialExtCaps = readExtensionCapabilities();
    if (CORE_OVERLAP_CAPS.every(c => initialExtCaps.has(c))) {
        notifyUserDlcHooks(initialExtCaps);
        return;
    }
    const yieldedCaps = new Set(initialExtCaps);
    let yieldedToExtension = false;
    function isCapYielded(cap) {
        return yieldedToExtension || yieldedCaps.has(cap);
    }

    function applyNoTranslate(el) {
        if (!el) return el;
        try {
            if (typeof el.setAttribute === 'function') {
                el.setAttribute('translate', 'no');
                el.setAttribute('data-no-translation', 'true');
            }
            if (el.classList && typeof el.classList.add === 'function') {
                el.classList.add('notranslate', 'skiptranslate');
            }
        } catch (e) {}
        return el;
    }

    // ---------------------------------------------------------------------------
    // Security Escaping & Safe URL Helpers (100% XSS Elimination)
    // ---------------------------------------------------------------------------
    function escHtml(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function safeHref(url) {
        if (!url || typeof url !== 'string') return '#';
        const trimmed = url.trim();
        if (!/^https?:\/\//i.test(trimmed)) return '#';
        return escHtml(trimmed);
    }

    function safeAccentColor(color) {
        return (typeof color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(color.trim())) ? color.trim() : '#3b82f6';
    }

    function escMdInline(str) {
        return String(str == null ? '' : str).replace(/[`\r\n]/g, ' ').trim();
    }

    function countryCodeToFlagEmoji(code) {
        if (!code || typeof code !== 'string') return '🌐';
        const upper = code.trim().toUpperCase();
        if (!/^[A-Z]{2}$/.test(upper)) return '🌐';
        const normalized = upper === 'UK' ? 'GB' : upper;
        return String.fromCodePoint(
            0x1F1E6 + normalized.charCodeAt(0) - 65,
            0x1F1E6 + normalized.charCodeAt(1) - 65
        );
    }

    // ---------------------------------------------------------------------------
    // Offline CSP-Immune Full-Color Inline SVG Vector Flag Engine (215+ ISO Codes)
    // Pure SVG presentation attributes only: zero external requests, zero <img>,
    // zero inline style=, zero <clipPath>/url(#...) (100% <base href> & CSP safe).
    // ---------------------------------------------------------------------------
    function _fNum(n) {
        return Number(n.toFixed(2));
    }

    function _fRect(x, y, w, h, fill) {
        return `<rect x="${_fNum(x)}" y="${_fNum(y)}" width="${_fNum(w)}" height="${_fNum(h)}" fill="${fill}"/>`;
    }

    function _fH(colors, weights) {
        const total = weights ? weights.reduce((a, b) => a + b, 0) : colors.length;
        let y = 0;
        let out = '';
        for (let i = 0; i < colors.length; i++) {
            const h = (weights ? weights[i] : 1) * 16 / total;
            const y0 = _fNum(y);
            const h0 = i === colors.length - 1 ? _fNum(16 - y0) : _fNum(h + 0.08);
            out += `<rect x="0" y="${y0}" width="24" height="${h0}" fill="${colors[i]}"/>`;
            y += h;
        }
        return out;
    }

    function _fV(colors, weights) {
        const total = weights ? weights.reduce((a, b) => a + b, 0) : colors.length;
        let x = 0;
        let out = '';
        for (let i = 0; i < colors.length; i++) {
            const w = (weights ? weights[i] : 1) * 24 / total;
            const x0 = _fNum(x);
            const w0 = i === colors.length - 1 ? _fNum(24 - x0) : _fNum(w + 0.08);
            out += `<rect x="${x0}" y="0" width="${w0}" height="16" fill="${colors[i]}"/>`;
            x += w;
        }
        return out;
    }

    function _fStar(cx, cy, r, fill, pts = 5, innerRatio = 0.382, rotDeg = -90) {
        const coords = [];
        for (let i = 0; i < pts * 2; i++) {
            const rad = ((rotDeg + i * (180 / pts)) * Math.PI) / 180;
            const len = i % 2 === 0 ? r : r * innerRatio;
            coords.push(`${_fNum(cx + Math.cos(rad) * len)},${_fNum(cy + Math.sin(rad) * len)}`);
        }
        return `<polygon points="${coords.join(' ')}" fill="${fill}"/>`;
    }

    function _fCrescent(cx, cy, r, fill, rotDeg = 0, innerScale = 0.84, offsetScale = 0.22) {
        const xRel = (1 - innerScale * innerScale + offsetScale * offsetScale) / (2 * offsetScale);
        const yRel = Math.sqrt(Math.max(0.01, 1 - xRel * xRel));
        const x1 = _fNum(cx + xRel * r);
        const y1 = _fNum(cy - yRel * r);
        const y2 = _fNum(cy + yRel * r);
        const rIn = _fNum(innerScale * r);
        const rOut = _fNum(r);
        const tr = rotDeg ? ` transform="rotate(${rotDeg} ${_fNum(cx)} ${_fNum(cy)})"` : '';
        return `<path d="M${x1},${y1} A${rOut},${rOut} 0 1,0 ${x1},${y2} A${rIn},${rIn} 0 1,1 ${x1},${y1} Z" fill="${fill}"${tr}/>`;
    }

    function _fNordic(bg, outer, inner) {
        let s = _fRect(0, 0, 24, 16, bg);
        if (inner) {
            s += _fRect(6.4, 0, 4.4, 16, outer) + _fRect(0, 5.8, 24, 4.4, outer);
            s += _fRect(7.4, 0, 2.4, 16, inner) + _fRect(0, 6.8, 24, 2.4, inner);
        } else {
            s += _fRect(7.0, 0, 3.2, 16, outer) + _fRect(0, 6.4, 24, 3.2, outer);
        }
        return s;
    }

    function _fUnionJack(w, h) {
        const dx = _fNum(w * 0.135);
        const dy = _fNum(h * 0.135);
        const rx = _fNum(w * 0.076);
        const ry = _fNum(h * 0.076);
        const hw = _fNum(w / 2);
        const hh = _fNum(h / 2);
        return (
            _fRect(0, 0, w, h, '#012169') +
            `<polygon points="0,0 ${dx},0 ${w},${_fNum(h - dy)} ${w},${h} ${_fNum(w - dx)},${h} 0,${dy}" fill="#FFFFFF"/>` +
            `<polygon points="0,${h} 0,${_fNum(h - dy)} ${_fNum(w - dx)},0 ${w},0 ${w},${dy} ${dx},${h}" fill="#FFFFFF"/>` +
            `<polygon points="0,0 0,${ry} ${_fNum(hw - rx)},${hh} ${hw},${hh}" fill="#C8102E"/>` +
            `<polygon points="${w},0 ${_fNum(w - rx)},0 ${hw},${_fNum(hh - ry)} ${hw},${hh}" fill="#C8102E"/>` +
            `<polygon points="${w},${h} ${w},${_fNum(h - ry)} ${_fNum(hw + rx)},${hh} ${hw},${hh}" fill="#C8102E"/>` +
            `<polygon points="0,${h} ${rx},${h} ${hw},${_fNum(hh + ry)} ${hw},${hh}" fill="#C8102E"/>` +
            _fRect(w * 0.4, 0, w * 0.2, h, '#FFFFFF') +
            _fRect(0, h * 0.35, w, h * 0.3, '#FFFFFF') +
            _fRect(w * 0.44, 0, w * 0.12, h, '#C8102E') +
            _fRect(0, h * 0.41, w, h * 0.18, '#C8102E')
        );
    }

    function _fDiagBL(tl, br, band, fimb, bw = 4.2, fw = 5.8) {
        const fy = _fNum(fw * 16 / 24);
        const by = _fNum(bw * 16 / 24);
        let s = `<polygon points="0,0 24,0 0,16" fill="${tl}"/><polygon points="24,0 24,16 0,16" fill="${br}"/>`;
        if (fimb) s += `<polygon points="0,16 0,${_fNum(16 - fy)} ${_fNum(24 - fw)},0 24,0 24,${fy} ${fw},16" fill="${fimb}"/>`;
        if (band) s += `<polygon points="0,16 0,${_fNum(16 - by)} ${_fNum(24 - bw)},0 24,0 24,${by} ${bw},16" fill="${band}"/>`;
        return s;
    }

    function _fDiagTL(tr, bl, band, fimb, bw = 3.8, fw = 5.4) {
        const fy = _fNum(fw * 16 / 24);
        const by = _fNum(bw * 16 / 24);
        let s = `<polygon points="0,0 24,0 24,16" fill="${tr}"/><polygon points="0,0 0,16 24,16" fill="${bl}"/>`;
        if (fimb) s += `<polygon points="0,0 ${fw},0 24,${_fNum(16 - fy)} 24,16 ${_fNum(24 - fw)},16 0,${fy}" fill="${fimb}"/>`;
        if (band) s += `<polygon points="0,0 ${bw},0 24,${_fNum(16 - by)} 24,16 ${_fNum(24 - bw)},16 0,${by}" fill="${band}"/>`;
        return s;
    }

    function _fTri(baseSvg, triColor, tipX = 10.5, inner = '') {
        return `${baseSvg}<polygon points="0,0 ${_fNum(tipX)},8 0,16" fill="${triColor}"/>${inner}`;
    }

    function _fSerrated(leftColor, rightColor, xBase = 6.2, teeth = 7) {
        const pts = [`0,0`, `${xBase},0`];
        const step = 16 / teeth;
        for (let i = 0; i < teeth; i++) {
            pts.push(`${_fNum(xBase + 2.2)},${_fNum(i * step + step / 2)}`);
            pts.push(`${xBase},${_fNum((i + 1) * step)}`);
        }
        pts.push('0,16');
        return _fRect(0, 0, 24, 16, rightColor) + `<polygon points="${pts.join(' ')}" fill="${leftColor}"/>`;
    }

    function _fSaltire(tb, lr, cross, w = 2.6) {
        const wy = _fNum(w * 16 / 24);
        return (
            _fRect(0, 0, 24, 16, lr) +
            `<polygon points="0,0 24,0 12,8" fill="${tb}"/><polygon points="0,16 24,16 12,8" fill="${tb}"/>` +
            `<polygon points="0,0 ${w},0 24,${_fNum(16 - wy)} 24,16 ${_fNum(24 - w)},16 0,${wy}" fill="${cross}"/>` +
            `<polygon points="0,16 0,${_fNum(16 - wy)} ${_fNum(24 - w)},0 24,0 24,${wy} ${w},16" fill="${cross}"/>`
        );
    }

    // Build US stars once (23 crisp staggered points inside 10.4x8.62 navy canton)
    const _US_STARS = (() => {
        let s = '';
        const ys = [1.3, 2.8, 4.3, 5.8, 7.3];
        ys.forEach((y, row) => {
            const count = row % 2 === 0 ? 5 : 4;
            const startX = row % 2 === 0 ? 1.3 : 2.28;
            for (let i = 0; i < count; i++) {
                s += `<circle cx="${_fNum(startX + i * 1.95)}" cy="${y}" r="0.46" fill="#FFFFFF"/>`;
            }
        });
        return s;
    })();

    const _EU_STARS = (() => {
        let s = '';
        for (let i = 0; i < 12; i++) {
            const a = ((i * 30 - 90) * Math.PI) / 180;
            s += _fStar(12 + Math.cos(a) * 5.0, 8 + Math.sin(a) * 5.0, 0.92, '#FFCC00');
        }
        return s;
    })();

    const _SG_STARS = (() => {
        let s = '';
        for (let i = 0; i < 5; i++) {
            const a = ((i * 72 - 90) * Math.PI) / 180;
            s += _fStar(8.15 + Math.cos(a) * 1.52, 4.05 + Math.sin(a) * 1.52, 0.62, '#FFFFFF');
        }
        return s;
    })();

    const _HK_PETALS = (() => {
        let s = '';
        for (let i = 0; i < 5; i++) {
            const ang = i * 72;
            s += `<path d="M12,8 C10.4,6.4 10.6,3.3 12.6,2.8 C13.5,3.7 13.7,5.7 12,8 Z" fill="#FFFFFF" transform="rotate(${ang} 12 8)"/>`;
            s += `<circle cx="12.15" cy="5.05" r="0.34" fill="#DE2910" transform="rotate(${ang} 12 8)"/>`;
        }
        return s;
    })();

    const _KR_TRIGRAMS = (() => {
        const drawBar = (x, y, w, h, broken) => broken
            ? _fRect(x, y, w * 0.44, h, '#000000') + _fRect(x + w * 0.56, y, w * 0.44, h, '#000000')
            : _fRect(x, y, w, h, '#000000');
        const trig = (cx, cy, ang, pattern) => {
            let inner = '';
            pattern.forEach((broken, idx) => {
                inner += drawBar(cx - 2.0, cy - 1.5 + idx * 1.2, 4.0, 0.68, broken);
            });
            return `<g transform="rotate(${ang} ${cx} ${cy})">${inner}</g>`;
        };
        return (
            trig(4.8, 3.6, -34, [0, 0, 0]) +
            trig(19.2, 3.6, 34, [1, 0, 1]) +
            trig(4.8, 12.4, 34, [0, 1, 0]) +
            trig(19.2, 12.4, -34, [1, 1, 1])
        );
    })();

    const FLAG_BUILDERS = {
        // --- Hero & Iconic Handcrafted Flags ---
        US: () => {
            let s = _fRect(0, 0, 24, 16, '#FFFFFF');
            for (let i = 0; i < 13; i += 2) s += _fRect(0, i * 16 / 13, 24, 1.24, '#B22234');
            return s + _fRect(0, 0, 10.4, 8.62, '#3C3B6E') + _US_STARS;
        },
        TW: () => _fRect(0, 0, 24, 16, '#FE0000') + _fRect(0, 0, 12, 8, '#000095') +
            _fStar(6, 4, 3.05, '#FFFFFF', 12, 0.54, -90) +
            '<circle cx="6" cy="4" r="1.66" fill="#000095"/><circle cx="6" cy="4" r="1.28" fill="#FFFFFF"/>',
        SG: () => _fH(['#EF3340', '#FFFFFF']) + _fCrescent(4.8, 4.0, 2.75, '#FFFFFF', 0, 0.86, 0.21) + _SG_STARS,
        JP: () => _fRect(0, 0, 24, 16, '#FFFFFF') + '<circle cx="12" cy="8" r="4.8" fill="#BC002D"/>',
        GB: () => _fUnionJack(24, 16),
        KR: () => _fRect(0, 0, 24, 16, '#FFFFFF') +
            '<g transform="rotate(33.7 12 8)"><circle cx="12" cy="8" r="3.9" fill="#CD2E3A"/><path d="M8.1,8 A3.9,3.9 0 0,0 15.9,8 A1.95,1.95 0 0,0 12,8 A1.95,1.95 0 0,1 8.1,8 Z" fill="#0047A0"/></g>' +
            _KR_TRIGRAMS,
        CN: () => _fRect(0, 0, 24, 16, '#EE1C25') + _fStar(4.5, 4.5, 2.35, '#FFFF00') +
            _fStar(8.4, 2.0, 0.78, '#FFFF00', 5, 0.382, -65) +
            _fStar(9.6, 3.7, 0.78, '#FFFF00', 5, 0.382, -45) +
            _fStar(9.6, 5.8, 0.78, '#FFFF00', 5, 0.382, -20) +
            _fStar(8.4, 7.5, 0.78, '#FFFF00', 5, 0.382, 0),
        HK: () => _fRect(0, 0, 24, 16, '#DE2910') + _HK_PETALS,
        MO: () => _fRect(0, 0, 24, 16, '#00785E') +
            '<path d="M12,5.6 C10.8,7.4 10.9,9.3 12,10.2 C13.1,9.3 13.2,7.4 12,5.6 Z" fill="#FFFFFF"/>' +
            '<path d="M9.1,7.5 C9.4,9.2 10.6,10.1 12,10.2 C10.8,9.1 10.2,8.1 9.1,7.5 Z" fill="#FFFFFF"/>' +
            '<path d="M14.9,7.5 C14.6,9.2 13.4,10.1 12,10.2 C13.2,9.1 13.8,8.1 14.9,7.5 Z" fill="#FFFFFF"/>' +
            '<path d="M6.8,11.3 Q12,10.5 17.2,11.3" fill="none" stroke="#FFFFFF" stroke-width="0.9"/>' +
            '<path d="M8.5,12.8 Q12,12.2 15.5,12.8" fill="none" stroke="#FFFFFF" stroke-width="0.65"/>' +
            _fStar(12, 3.4, 0.85, '#FFDE00') + _fStar(9.5, 4.3, 0.56, '#FFDE00') + _fStar(14.5, 4.3, 0.56, '#FFDE00') +
            _fStar(7.6, 5.9, 0.56, '#FFDE00') + _fStar(16.4, 5.9, 0.56, '#FFDE00'),
        CA: () => _fV(['#D80621', '#FFFFFF', '#D80621'], [1, 2, 1]) +
            '<path d="M12,2.4 L11.1,4.6 L9.9,4.2 L10.3,6.8 L8.7,5.7 L8.5,6.6 L7.3,6.4 L8.0,8.2 L7.4,8.9 L9.7,10.2 L9.4,11.2 L11.6,10.9 L11.6,13.6 L12.4,13.6 L12.4,10.9 L14.6,11.2 L14.3,10.2 L16.6,8.9 L16.0,8.2 L16.7,6.4 L15.5,6.6 L15.3,5.7 L13.7,6.8 L14.1,4.2 L12.9,4.6 Z" fill="#D80621"/>',
        AU: () => _fRect(0, 0, 24, 16, '#00008B') + _fUnionJack(12, 8) +
            _fStar(6, 12, 1.9, '#FFFFFF', 7, 0.45) +
            _fStar(18, 3.2, 0.95, '#FFFFFF', 7, 0.45) + _fStar(15.4, 7.0, 0.95, '#FFFFFF', 7, 0.45) +
            _fStar(20.6, 6.4, 0.95, '#FFFFFF', 7, 0.45) + _fStar(18, 12.6, 1.05, '#FFFFFF', 7, 0.45) +
            _fStar(19.6, 9.2, 0.62, '#FFFFFF'),
        NZ: () => _fRect(0, 0, 24, 16, '#00247D') + _fUnionJack(12, 8) +
            _fStar(18.2, 3.2, 1.15, '#FFFFFF') + _fStar(18.2, 3.2, 0.72, '#CC142B') +
            _fStar(15.6, 7.2, 1.1, '#FFFFFF') + _fStar(15.6, 7.2, 0.68, '#CC142B') +
            _fStar(20.6, 6.4, 1.0, '#FFFFFF') + _fStar(20.6, 6.4, 0.62, '#CC142B') +
            _fStar(18.2, 12.6, 1.25, '#FFFFFF') + _fStar(18.2, 12.6, 0.8, '#CC142B'),
        EU: () => _fRect(0, 0, 24, 16, '#003399') + _EU_STARS,
        BR: () => _fRect(0, 0, 24, 16, '#009C3B') +
            '<polygon points="12,1.6 21.8,8 12,14.4 2.2,8" fill="#FFDF00"/>' +
            '<circle cx="12" cy="8" r="3.45" fill="#002776"/>' +
            '<path d="M8.7,7.5 Q12,6.3 15.3,8.7" fill="none" stroke="#FFFFFF" stroke-width="0.72"/>',
        IN: () => _fH(['#FF9933', '#FFFFFF', '#138808']) +
            '<circle cx="12" cy="8" r="2.05" fill="none" stroke="#000080" stroke-width="0.46"/>' +
            '<circle cx="12" cy="8" r="0.45" fill="#000080"/>' +
            '<path d="M12,6 V10 M10,8 H14 M10.6,6.6 L13.4,9.4 M13.4,6.6 L10.6,9.4" fill="none" stroke="#000080" stroke-width="0.28"/>',
        CH: () => _fRect(0, 0, 24, 16, '#D52B1E') + _fRect(10.3, 3.2, 3.4, 9.6, '#FFFFFF') + _fRect(7.2, 6.3, 9.6, 3.4, '#FFFFFF'),
        IL: () => _fRect(0, 0, 24, 16, '#FFFFFF') + _fRect(0, 1.5, 24, 2.0, '#0038B8') + _fRect(0, 12.5, 24, 2.0, '#0038B8') +
            '<polygon points="12,4.7 14.8,9.6 9.2,9.6" fill="none" stroke="#0038B8" stroke-width="0.72"/>' +
            '<polygon points="12,11.3 14.8,6.4 9.2,6.4" fill="none" stroke="#0038B8" stroke-width="0.72"/>',
        MY: () => {
            let s = _fRect(0, 0, 24, 16, '#FFFFFF');
            for (let i = 0; i < 14; i += 2) s += _fRect(0, i * 16 / 14, 24, 1.18, '#CC0001');
            return s + _fRect(0, 0, 11.8, 9.15, '#010066') + _fCrescent(4.85, 4.55, 2.75, '#FFCC00', 0, 0.85, 0.22) + _fStar(8.35, 4.55, 1.85, '#FFCC00', 14, 0.48);
        },
        PH: () => _fTri(_fH(['#0038A8', '#CE1126']), '#FFFFFF', 10.6,
            _fStar(3.8, 8, 2.15, '#FCD116', 8, 0.54) + '<circle cx="3.8" cy="8" r="1.15" fill="#FCD116"/>' +
            _fStar(1.5, 2.3, 0.72, '#FCD116') + _fStar(1.5, 13.7, 0.72, '#FCD116') + _fStar(8.4, 8, 0.72, '#FCD116')),
        GR: () => {
            let s = _fRect(0, 0, 24, 16, '#FFFFFF');
            for (let i = 0; i < 9; i += 2) s += _fRect(0, i * 16 / 9, 24, 1.82, '#0D5EAF');
            return s + _fRect(0, 0, 8.9, 8.9, '#0D5EAF') + _fRect(3.6, 0, 1.7, 8.9, '#FFFFFF') + _fRect(0, 3.6, 8.9, 1.7, '#FFFFFF');
        },
        ZA: () => _fH(['#E03C31', '#001489']) +
            '<polygon points="0,0 4.6,0 11.8,5.5 24,5.5 24,10.5 11.8,10.5 4.6,16 0,16" fill="#FFFFFF"/>' +
            '<polygon points="0,1.5 3.6,1.5 10.7,6.7 24,6.7 24,9.3 10.7,9.3 3.6,14.5 0,14.5" fill="#007749"/>' +
            '<polygon points="0,3.1 7.3,8 0,12.9" fill="#FFB81C"/>' +
            '<polygon points="0,4.5 5.3,8 0,11.5" fill="#000000"/>',
        SA: () => _fRect(0, 0, 24, 16, '#006C35') +
            '<path d="M5.6,5.8 H18.4 M6.9,7.4 H17.1 M8.4,4.3 H15.6" fill="none" stroke="#FFFFFF" stroke-width="1.05" stroke-linecap="round"/>' +
            '<path d="M17.6,10.9 H6.6 M15.7,9.8 V12.0" fill="none" stroke="#FFFFFF" stroke-width="0.88" stroke-linecap="round"/>',
        TR: () => _fRect(0, 0, 24, 16, '#E30A17') + _fCrescent(9.2, 8, 4.0, '#FFFFFF', 0, 0.82, 0.24) + _fStar(14.9, 8, 1.85, '#FFFFFF', 5, 0.382, -18),
        PK: () => _fV(['#FFFFFF', '#01411C'], [1, 3]) + _fCrescent(14.2, 8.2, 3.75, '#FFFFFF', -32, 0.84, 0.22) + _fStar(17.3, 5.2, 1.35, '#FFFFFF', 5, 0.382, -18),
        VN: () => _fRect(0, 0, 24, 16, '#DA251D') + _fStar(12, 8, 4.3, '#FFFF00'),
        TH: () => _fH(['#A51931', '#F4F5F8', '#2D2A4A', '#F4F5F8', '#A51931'], [1, 1, 2, 1, 1]),
        ES: () => _fH(['#AA151B', '#F1BF00', '#AA151B'], [1, 2, 1]) +
            _fRect(5.8, 5.8, 2.8, 4.2, '#AA151B') + _fRect(6.4, 6.4, 1.6, 2.6, '#F1BF00') + _fRect(5.6, 4.9, 3.2, 0.9, '#C60B1E'),
        PT: () => _fV(['#006600', '#FF0000'], [2, 3]) +
            '<circle cx="9.6" cy="8" r="3.1" fill="#FFCC00"/><path d="M8.1,6.4 H11.1 V8.7 C11.1,9.7 9.6,10.5 9.6,10.5 C9.6,10.5 8.1,9.7 8.1,8.7 Z" fill="#FF0000"/>' +
            '<path d="M8.8,7.0 H10.4 V8.6 C10.4,9.2 9.6,9.7 9.6,9.7 C9.6,9.7 8.8,9.2 8.8,8.6 Z" fill="#FFFFFF"/>',
        MX: () => _fV(['#006847', '#FFFFFF', '#CE1126']) +
            '<circle cx="12" cy="8" r="1.9" fill="#8B5A2B"/><path d="M10.1,8.8 Q12,10.5 13.9,8.8" fill="none" stroke="#006847" stroke-width="0.75"/>',
        AR: () => _fH(['#74ACDF', '#FFFFFF', '#74ACDF']) + _fStar(12, 8, 2.0, '#F6B40E', 10, 0.55) + '<circle cx="12" cy="8" r="1.15" fill="#F6B40E"/>',
        CL: () => _fH(['#FFFFFF', '#D52B1E']) + _fRect(0, 0, 8.2, 8, '#0039A6') + _fStar(4.1, 4, 2.1, '#FFFFFF'),
        AE: () => _fH(['#00732F', '#FFFFFF', '#000000']) + _fRect(0, 0, 6.2, 16, '#FF0000'),
        QA: () => _fSerrated('#FFFFFF', '#8D1B3D', 6.4, 8),
        BH: () => _fSerrated('#FFFFFF', '#CE1126', 6.4, 5),
        KZ: () => _fRect(0, 0, 24, 16, '#00AFCA') + _fRect(1.6, 1.4, 1.2, 13.2, '#FEC50C') +
            _fStar(13.2, 7.2, 3.1, '#FEC50C', 16, 0.68) + '<circle cx="13.2" cy="7.2" r="2.0" fill="#FEC50C"/>' +
            '<path d="M9.6,11.0 Q13.2,12.6 16.8,11.0 Q13.2,11.6 9.6,11.0 Z" fill="#FEC50C"/>',
        LK: () => _fRect(0, 0, 24, 16, '#FFBE29') + _fRect(1.2, 1.2, 2.7, 13.6, '#00534E') + _fRect(4.3, 1.2, 2.7, 13.6, '#EB7400') +
            _fRect(7.8, 1.2, 15.0, 13.6, '#8D153A') +
            '<path d="M11.1,4.8 L12.0,4.8 L12.0,7.2 L14.5,6.4 L17.8,6.6 L19.4,5.4 L19.1,8.8 L18.3,11.3 L17.2,11.3 L17.3,9.2 L13.8,9.2 L12.7,11.3 L11.5,11.3 L12.4,8.6 L11.1,8.6 Z" fill="#FFBE29"/>' +
            '<circle cx="9.1" cy="2.5" r="0.6" fill="#FFBE29"/><circle cx="21.5" cy="2.5" r="0.6" fill="#FFBE29"/>' +
            '<circle cx="9.1" cy="13.5" r="0.6" fill="#FFBE29"/><circle cx="21.5" cy="13.5" r="0.6" fill="#FFBE29"/>',
        NP: () => _fRect(0, 0, 24, 16, '#F1F5F9') +
            '<polygon points="4.5,1.2 18.2,7.6 10.6,7.6 19.2,14.8 4.5,14.8" fill="#DC143C" stroke="#003893" stroke-width="1.05" stroke-linejoin="round"/>' +
            _fCrescent(8.6, 5.5, 1.45, '#FFFFFF', -90, 0.85, 0.25) + _fStar(8.6, 5.1, 0.68, '#FFFFFF', 8, 0.52) +
            _fStar(8.9, 11.4, 1.75, '#FFFFFF', 8, 0.55),

        // --- Equal Horizontal 2-Band & 3-Band Countries ---
        PL: () => _fH(['#FFFFFF', '#DC143C']),
        ID: () => _fH(['#CE1126', '#FFFFFF']),
        MC: () => _fH(['#CE1126', '#FFFFFF']),
        UA: () => _fH(['#0057B7', '#FFD700']),
        SM: () => _fH(['#FFFFFF', '#5EB6E4']) + '<circle cx="12" cy="8" r="1.6" fill="#C9A227"/>',
        HT: () => _fH(['#00209F', '#D21034']) + _fRect(9.5, 6.0, 5.0, 4.0, '#FFFFFF') + '<circle cx="12" cy="8" r="1.1" fill="#006A4E"/>',
        LI: () => _fH(['#002B7F', '#CE1126']) + '<circle cx="5.2" cy="4.2" r="1.5" fill="#FFD83D"/>',
        DE: () => _fH(['#000000', '#DD0000', '#FFCE00']),
        NL: () => _fH(['#AE1C28', '#FFFFFF', '#21468B']),
        LU: () => _fH(['#EA141D', '#FFFFFF', '#51ADDA']),
        RU: () => _fH(['#FFFFFF', '#0039A6', '#D52B1E']),
        AT: () => _fH(['#ED2939', '#FFFFFF', '#ED2939']),
        HU: () => _fH(['#CD2A3E', '#FFFFFF', '#436F4D']),
        BG: () => _fH(['#FFFFFF', '#00966E', '#D62612']),
        EE: () => _fH(['#0072CE', '#000000', '#FFFFFF']),
        LT: () => _fH(['#FDB913', '#006A44', '#C1272D']),
        AM: () => _fH(['#D90012', '#0033A0', '#F2A800']),
        BO: () => _fH(['#D52B1E', '#F9E300', '#007934']),
        GA: () => _fH(['#009E60', '#FCD116', '#3A75C4']),
        SL: () => _fH(['#1EB53A', '#FFFFFF', '#0072C6']),
        YE: () => _fH(['#CE1126', '#FFFFFF', '#000000']),
        EG: () => _fH(['#CE1126', '#FFFFFF', '#000000']) + '<polygon points="12,5.9 13.4,7.4 12.7,10.1 11.3,10.1 10.6,7.4" fill="#C09300"/>',
        IQ: () => _fH(['#CE1126', '#FFFFFF', '#000000']) + _fRect(7.5, 7.1, 9.0, 1.8, '#007A3D'),
        SY: () => _fH(['#007A3D', '#FFFFFF', '#000000']) + _fStar(7.6, 8, 1.25, '#CE1126') + _fStar(12, 8, 1.25, '#CE1126') + _fStar(16.4, 8, 1.25, '#CE1126'),
        IR: () => _fH(['#239F40', '#FFFFFF', '#DA0000']) + '<circle cx="12" cy="8" r="1.55" fill="#DA0000"/>',
        GH: () => _fH(['#CF0921', '#FCD116', '#006B3F']) + _fStar(12, 8, 2.05, '#000000'),
        ET: () => _fH(['#078930', '#FCDD09', '#DA121A']) + '<circle cx="12" cy="8" r="3.4" fill="#0F47AF"/>' + _fStar(12, 8, 2.2, '#FCDD09'),
        MM: () => _fH(['#FECB00', '#34B233', '#EA2839']) + _fStar(12, 8.2, 3.9, '#FFFFFF'),
        BF: () => _fH(['#EF2B2D', '#009E49']) + _fStar(12, 8, 2.5, '#FCD116'),
        HR: () => _fH(['#FF0000', '#FFFFFF', '#171796']) + _fRect(10.1, 5.2, 3.8, 5.0, '#FF0000') + _fRect(10.7, 5.8, 1.2, 1.2, '#FFFFFF') + _fRect(12.1, 7.2, 1.2, 1.2, '#FFFFFF') + _fRect(10.7, 8.6, 1.2, 1.2, '#FFFFFF'),
        RS: () => _fH(['#C6363C', '#0C4076', '#FFFFFF']) + _fRect(6.2, 5.0, 3.4, 5.4, '#C6363C') + _fRect(6.8, 4.1, 2.2, 1.0, '#EDB92E') + '<circle cx="7.9" cy="7.7" r="1.15" fill="#FFFFFF"/>',
        SI: () => _fH(['#FFFFFF', '#005DA4', '#ED1C24']) + _fRect(4.2, 3.5, 3.0, 3.4, '#005DA4') + '<polygon points="4.5,6.5 5.7,4.9 6.9,6.5" fill="#FFFFFF"/>',
        SK: () => _fH(['#FFFFFF', '#0B4EA2', '#EE1C25']) + '<path d="M4.6,4.5 H9.0 V8.2 C9.0,10.0 6.8,11.1 6.8,11.1 C6.8,11.1 4.6,10.0 4.6,8.2 Z" fill="#EE1C25" stroke="#FFFFFF" stroke-width="0.45"/>' + _fRect(6.45, 5.4, 0.7, 4.0, '#FFFFFF') + _fRect(5.5, 6.4, 2.6, 0.65, '#FFFFFF') + _fRect(5.3, 7.6, 3.0, 0.65, '#FFFFFF'),
        PY: () => _fH(['#D52B1E', '#FFFFFF', '#0038A8']) + '<circle cx="12" cy="8" r="1.5" fill="#FCD116"/>',
        VE: () => _fH(['#FFCC00', '#00247D', '#CF142B']) + _fStar(8.8, 8.6, 0.65, '#FFFFFF') + _fStar(10.3, 7.4, 0.65, '#FFFFFF') + _fStar(12, 7.0, 0.65, '#FFFFFF') + _fStar(13.7, 7.4, 0.65, '#FFFFFF') + _fStar(15.2, 8.6, 0.65, '#FFFFFF'),
        NI: () => _fH(['#0067C6', '#FFFFFF', '#0067C6']) + '<polygon points="12,6.4 13.6,9.3 10.4,9.3" fill="#F6B40E"/>',
        SV: () => _fH(['#0F47AF', '#FFFFFF', '#0F47AF']) + '<circle cx="12" cy="8" r="1.45" fill="#C9A227"/>',
        HN: () => _fH(['#00BCE4', '#FFFFFF', '#00BCE4']) + _fStar(12, 8, 0.72, '#00BCE4') + _fStar(9.2, 6.7, 0.65, '#00BCE4') + _fStar(9.2, 9.3, 0.65, '#00BCE4') + _fStar(14.8, 6.7, 0.65, '#00BCE4') + _fStar(14.8, 9.3, 0.65, '#00BCE4'),
        NE: () => _fH(['#E05206', '#FFFFFF', '#0DB02B']) + '<circle cx="12" cy="8" r="1.9" fill="#E05206"/>',
        TJ: () => _fH(['#CC0000', '#FFFFFF', '#006600'], [2, 3, 2]) + _fRect(10.2, 7.4, 3.6, 1.5, '#F8C300') + _fStar(12, 6.2, 0.72, '#F8C300'),
        AZ: () => _fH(['#00B5E2', '#EF3340', '#509E2F']) + _fCrescent(11.3, 8, 2.0, '#FFFFFF') + _fStar(13.9, 8, 0.95, '#FFFFFF', 8, 0.45),
        UZ: () => _fH(['#0099B5', '#CE1126', '#FFFFFF', '#CE1126', '#1EB53A'], [10, 1, 10, 1, 10]) + _fCrescent(4.2, 2.6, 1.7, '#FFFFFF') + _fStar(7.3, 2.0, 0.55, '#FFFFFF') + _fStar(9.0, 2.0, 0.55, '#FFFFFF') + _fStar(7.3, 3.4, 0.55, '#FFFFFF') + _fStar(9.0, 3.4, 0.55, '#FFFFFF'),
        LY: () => _fH(['#E70013', '#000000', '#239E46'], [1, 2, 1]) + _fCrescent(11.4, 8, 2.25, '#FFFFFF') + _fStar(14.2, 8, 0.95, '#FFFFFF'),
        KE: () => _fH(['#000000', '#FFFFFF', '#BB0000', '#FFFFFF', '#006600'], [6, 1, 6, 1, 6]) + '<ellipse cx="12" cy="8" rx="2.1" ry="4.2" fill="#BB0000" stroke="#FFFFFF" stroke-width="0.55"/><ellipse cx="12" cy="8" rx="0.7" ry="1.8" fill="#000000"/>',
        MW: () => _fH(['#000000', '#CE1126', '#339E35']) + '<path d="M8.4,5.3 A3.6,3.6 0 0,1 15.6,5.3 Z" fill="#CE1126"/>',
        LS: () => _fH(['#00209F', '#FFFFFF', '#009543'], [3, 4, 3]) + '<polygon points="12,5.6 13.9,10.1 10.1,10.1" fill="#000000"/>',
        SZ: () => _fH(['#3E5EB9', '#FFD900', '#B10C0C', '#FFD900', '#3E5EB9'], [3, 1, 8, 1, 3]) + '<ellipse cx="12" cy="8" rx="3.4" ry="1.9" fill="#000000" stroke="#FFFFFF" stroke-width="0.45"/>',
        RW: () => _fH(['#20603D', '#FAD201', '#00A1DE'].reverse(), [2, 1, 1]) + _fStar(19.0, 3.6, 2.0, '#E5BE01', 12, 0.55),
        MU: () => _fH(['#EA2839', '#1A206D', '#FFD500', '#00A551']),
        GM: () => _fH(['#CE1126', '#FFFFFF', '#0C1C8C', '#FFFFFF', '#3A7728'], [6, 1, 4, 1, 6]),
        BW: () => _fH(['#75AADB', '#FFFFFF', '#000000', '#FFFFFF', '#75AADB'], [9, 1.5, 4, 1.5, 9]),
        SR: () => _fH(['#377E3F', '#FFFFFF', '#B40A2D', '#FFFFFF', '#377E3F'], [2, 1, 4, 1, 2]) + _fStar(12, 8, 2.35, '#ECC81D'),
        LB: () => _fH(['#ED1C24', '#FFFFFF', '#ED1C24'], [1, 2, 1]) + '<polygon points="12,4.4 14.9,9.6 13.0,9.6 13.0,11.4 11.0,11.4 11.0,9.6 9.1,9.6" fill="#00A651"/>',
        LV: () => _fH(['#9E3039', '#FFFFFF', '#9E3039'], [2, 1, 2]),
        CO: () => _fH(['#FCD116', '#003893', '#CE1126'], [2, 1, 1]),
        EC: () => _fH(['#FFD100', '#0033A0', '#EF3340'], [2, 1, 1]) + '<circle cx="12" cy="7.8" r="2.0" fill="#8B5A2B" stroke="#FFD100" stroke-width="0.45"/>',
        LA: () => _fH(['#CE1126', '#002868', '#CE1126'], [1, 2, 1]) + '<circle cx="12" cy="8" r="3.1" fill="#FFFFFF"/>',
        KH: () => _fH(['#032EA1', '#E00025', '#032EA1'], [1, 2, 1]) + '<polygon points="7.5,11.1 8.5,8.2 9.5,8.2 10.2,6.4 11.1,6.4 12,4.8 12.9,6.4 13.8,6.4 14.5,8.2 15.5,8.2 16.5,11.1" fill="#FFFFFF"/>',
        CR: () => _fH(['#002B7F', '#FFFFFF', '#CE1126', '#FFFFFF', '#002B7F'], [1, 1, 2, 1, 1]),
        KP: () => _fH(['#024FA2', '#FFFFFF', '#ED1C27', '#FFFFFF', '#024FA2'], [2.5, 0.7, 9.6, 0.7, 2.5]) + '<circle cx="8.2" cy="8" r="3.3" fill="#FFFFFF"/>' + _fStar(8.2, 8, 2.8, '#ED1C27'),
        UG: () => _fH(['#000000', '#FCDC04', '#D90000', '#000000', '#FCDC04', '#D90000']) + '<circle cx="12" cy="8" r="2.5" fill="#FFFFFF"/><circle cx="12" cy="8" r="1.2" fill="#9CA3AF"/>',
        ZW: () => _fH(['#006400', '#FFD200', '#D40000', '#000000', '#D40000', '#FFD200', '#006400']) +
            '<polygon points="0,0 10.1,8 0,16" fill="#000000"/><polygon points="0,0.8 9.1,8 0,15.2" fill="#FFFFFF"/>' +
            _fStar(3.6, 8, 2.2, '#D40000'),
        BZ: () => _fH(['#D90F19', '#171696', '#D90F19'], [1, 8, 1]) + '<circle cx="12" cy="8" r="3.8" fill="#FFFFFF"/><circle cx="12" cy="8" r="2.8" fill="none" stroke="#16A34A" stroke-width="0.9"/>',

        // --- Vertical Tricolors, Bicolors & Hoist Panels ---
        FR: () => _fV(['#002395', '#FFFFFF', '#ED2939']),
        IT: () => _fV(['#009246', '#FFFFFF', '#CE2B37']),
        IE: () => _fV(['#169B62', '#FFFFFF', '#FF883E']),
        CI: () => _fV(['#F77F00', '#FFFFFF', '#009E60']),
        BE: () => _fV(['#000000', '#FDDA24', '#EF3340']),
        RO: () => _fV(['#002B7F', '#FCD116', '#CE1126']),
        TD: () => _fV(['#002664', '#FECB00', '#C60C30']),
        ML: () => _fV(['#14B53A', '#FCD116', '#CE1126']),
        GN: () => _fV(['#CE1126', '#FCD116', '#009460']),
        NG: () => _fV(['#008751', '#FFFFFF', '#008751']),
        PE: () => _fV(['#D91023', '#FFFFFF', '#D91023']),
        SN: () => _fV(['#00853F', '#FDEF42', '#E31B23']) + _fStar(12, 8, 2.2, '#00853F'),
        CM: () => _fV(['#007A5E', '#CE1126', '#FCD116']) + _fStar(12, 8, 2.2, '#FCD116'),
        GT: () => _fV(['#4997D0', '#FFFFFF', '#4997D0']) + '<circle cx="12" cy="8" r="1.7" fill="#15803D"/>',
        MD: () => _fV(['#0046AE', '#FFD200', '#CC092F']) + '<polygon points="12,5.6 13.7,8.0 12,10.4 10.3,8.0" fill="#8B5A2B"/>',
        AD: () => _fV(['#0018A8', '#FEDF00', '#D52B1E']) + _fRect(10.5, 6.2, 3.0, 3.6, '#C8102E'),
        BB: () => _fV(['#00267F', '#FFC726', '#00267F']) + '<path d="M12,4.8 V11.2 M9.8,6.2 L10.3,9.2 H13.7 L14.2,6.2" fill="none" stroke="#000000" stroke-width="1.05" stroke-linecap="round"/>',
        VC: () => _fV(['#0072C6', '#FCD116', '#009E60'], [1, 2, 1]) +
            '<polygon points="10.2,6.2 11.3,8 10.2,9.8 9.1,8" fill="#009E60"/>' +
            '<polygon points="13.8,6.2 14.9,8 13.8,9.8 12.7,8" fill="#009E60"/>' +
            '<polygon points="12,8.6 13.1,10.4 12,12.2 10.9,10.4" fill="#009E60"/>',
        MN: () => _fV(['#DA2032', '#0066B3', '#DA2032']) + _fRect(2.7, 5.2, 2.6, 5.8, '#FFD900') + '<circle cx="4.0" cy="4.0" r="1.15" fill="#FFD900"/>',
        NF: () => _fV(['#007B3D', '#FFFFFF', '#007B3D'], [1, 1.4, 1]) + '<polygon points="12,3.2 14.8,11.6 12.8,11.6 12.8,13.0 11.2,13.0 11.2,11.6 9.2,11.6" fill="#007B3D"/>',
        DZ: () => _fV(['#006233', '#FFFFFF']) + _fCrescent(11.6, 8, 3.6, '#D21034') + _fStar(14.3, 8, 1.4, '#D21034'),
        MT: () => _fV(['#FFFFFF', '#CF142B']) + _fRect(3.1, 1.6, 1.1, 3.2, '#94A3B8') + _fRect(2.05, 2.65, 3.2, 1.1, '#94A3B8') + _fRect(3.3, 1.9, 0.7, 2.6, '#CBD5E1') + _fRect(2.35, 2.85, 2.6, 0.7, '#CBD5E1'),
        VA: () => _fV(['#FFE000', '#FFFFFF']) + '<circle cx="18" cy="8.5" r="2.2" fill="#C9A227"/>',
        AF: () => _fV(['#000000', '#BF0000', '#009900']) + '<circle cx="12" cy="8" r="2.1" fill="#F59E0B"/>',
        MG: () => _fH(['#FC3D32', '#007E3A']) + _fRect(0, 0, 8, 16, '#FFFFFF'),
        BJ: () => _fH(['#FCD116', '#E8112D']) + _fRect(0, 0, 9.6, 16, '#008751'),
        GW: () => _fH(['#FCD116', '#009E49']) + _fRect(0, 0, 8, 16, '#CE1126') + _fStar(4.0, 8, 2.3, '#000000'),
        OM: () => _fH(['#FFFFFF', '#DB161B', '#008000']) + _fRect(0, 0, 7.2, 16, '#DB161B') + '<circle cx="3.6" cy="4.0" r="1.5" fill="#FFFFFF"/>',
        BY: () => _fH(['#CF101A', '#007C30'], [2, 1]) + _fRect(0, 0, 3.2, 16, '#FFFFFF') + '<path d="M1.6,1 V15" fill="none" stroke="#CF101A" stroke-width="1.4" stroke-dasharray="1.5 1.2"/>',
        TM: () => _fRect(0, 0, 24, 16, '#00843D') + _fRect(3.2, 0, 3.4, 16, '#9E1B32') +
            '<circle cx="4.9" cy="3.2" r="0.9" fill="#F59E0B"/><circle cx="4.9" cy="8.0" r="0.9" fill="#F59E0B"/><circle cx="4.9" cy="12.8" r="0.9" fill="#F59E0B"/>' +
            _fCrescent(13.6, 4.5, 2.25, '#FFFFFF', -142, 0.85, 0.22) + _fStar(9.6, 2.6, 0.55, '#FFFFFF') + _fStar(11.1, 3.0, 0.55, '#FFFFFF') + _fStar(8.9, 4.1, 0.55, '#FFFFFF') + _fStar(10.3, 4.6, 0.55, '#FFFFFF') + _fStar(9.4, 5.8, 0.55, '#FFFFFF'),

        // --- Nordic & Centered Crosses / Quarters ---
        SE: () => _fNordic('#006AA7', '#FECC00'),
        DK: () => _fNordic('#C8102E', '#FFFFFF'),
        FI: () => _fNordic('#FFFFFF', '#003580'),
        NO: () => _fNordic('#BA0C2F', '#FFFFFF', '#00205B'),
        IS: () => _fNordic('#02529C', '#FFFFFF', '#DC1E35'),
        FO: () => _fNordic('#FFFFFF', '#0065BD', '#ED2939'),
        AX: () => _fNordic('#0053A5', '#FFCE00', '#D21034'),
        GE: () => _fRect(0, 0, 24, 16, '#FFFFFF') + _fRect(10.4, 0, 3.2, 16, '#FF0000') + _fRect(0, 6.4, 24, 3.2, '#FF0000') +
            _fRect(4.5, 2.0, 1.0, 2.6, '#FF0000') + _fRect(3.7, 2.8, 2.6, 1.0, '#FF0000') +
            _fRect(18.5, 2.0, 1.0, 2.6, '#FF0000') + _fRect(17.7, 2.8, 2.6, 1.0, '#FF0000') +
            _fRect(4.5, 11.4, 1.0, 2.6, '#FF0000') + _fRect(3.7, 12.2, 2.6, 1.0, '#FF0000') +
            _fRect(18.5, 11.4, 1.0, 2.6, '#FF0000') + _fRect(17.7, 12.2, 2.6, 1.0, '#FF0000'),
        JM: () => _fSaltire('#009B3A', '#000000', '#FED100', 2.8),
        DO: () => _fRect(0, 0, 12, 8, '#002D62') + _fRect(12, 0, 12, 8, '#CE1126') + _fRect(0, 8, 12, 8, '#CE1126') + _fRect(12, 8, 12, 8, '#002D62') +
            _fRect(10.4, 0, 3.2, 16, '#FFFFFF') + _fRect(0, 6.4, 24, 3.2, '#FFFFFF') + '<circle cx="12" cy="8" r="1.2" fill="#15803D"/>',
        PA: () => _fRect(0, 0, 12, 8, '#FFFFFF') + _fRect(12, 0, 12, 8, '#DA121A') + _fRect(0, 8, 12, 8, '#072357') + _fRect(12, 8, 12, 8, '#FFFFFF') +
            _fStar(6, 4, 2.0, '#072357') + _fStar(18, 12, 2.0, '#DA121A'),
        BI: () => _fSaltire('#CE1126', '#1EB53A', '#FFFFFF', 2.6) + '<circle cx="12" cy="8" r="3.9" fill="#FFFFFF"/>' +
            _fStar(12, 6.1, 1.05, '#CE1126', 6, 0.52) + _fStar(10.3, 9.1, 1.05, '#CE1126', 6, 0.52) + _fStar(13.7, 9.1, 1.05, '#CE1126', 6, 0.52),
        DM: () => _fRect(0, 0, 24, 16, '#006B3F') + _fRect(10.2, 0, 3.6, 16, '#FCD116') + _fRect(0, 6.2, 24, 3.6, '#FCD116') +
            _fRect(11.1, 0, 1.8, 16, '#000000') + _fRect(0, 7.1, 24, 1.8, '#000000') + '<circle cx="12" cy="8" r="3.2" fill="#D41C30"/><circle cx="12" cy="8" r="1.3" fill="#6D28D9"/>',
        JE: () => _fSaltire('#FFFFFF', '#FFFFFF', '#DA121A', 2.4) + '<circle cx="12" cy="2.6" r="1.2" fill="#FACC15"/>',
        GG: () => _fRect(0, 0, 24, 16, '#FFFFFF') + _fRect(10.0, 0, 4.0, 16, '#E8112D') + _fRect(0, 6.0, 24, 4.0, '#E8112D') +
            _fRect(11.2, 1.4, 1.6, 13.2, '#F9DD16') + _fRect(2.2, 7.2, 19.6, 1.6, '#F9DD16'),
        IM: () => _fRect(0, 0, 24, 16, '#CF142B') + _fStar(12, 8, 4.2, '#FFFFFF', 3, 0.35),

        // --- Canton Flags ---
        LR: () => {
            let s = _fRect(0, 0, 24, 16, '#FFFFFF');
            for (let i = 0; i < 11; i += 2) s += _fRect(0, i * 16 / 11, 24, 1.5, '#BF0A30');
            return s + _fRect(0, 0, 7.6, 7.3, '#002868') + _fStar(3.8, 3.65, 2.0, '#FFFFFF');
        },
        UY: () => {
            let s = _fRect(0, 0, 24, 16, '#FFFFFF');
            for (let i = 1; i < 9; i += 2) s += _fRect(0, i * 16 / 9, 24, 1.82, '#0038A8');
            return s + _fRect(0, 0, 8.9, 8.9, '#FFFFFF') + _fStar(4.45, 4.45, 2.6, '#FCD116', 10, 0.55) + '<circle cx="4.45" cy="4.45" r="1.4" fill="#FCD116"/>';
        },
        TG: () => _fH(['#006A4E', '#FFCE00', '#006A4E', '#FFCE00', '#006A4E']) + _fRect(0, 0, 9.6, 9.6, '#D21034') + _fStar(4.8, 4.8, 2.6, '#FFFFFF'),
        WS: () => _fRect(0, 0, 24, 16, '#CE1126') + _fRect(0, 0, 12, 8, '#002B7F') +
            _fStar(6, 1.8, 0.9, '#FFFFFF') + _fStar(3.8, 4.2, 0.85, '#FFFFFF') + _fStar(8.2, 3.8, 0.85, '#FFFFFF') + _fStar(6, 6.4, 1.0, '#FFFFFF'),
        TO: () => _fRect(0, 0, 24, 16, '#C10000') + _fRect(0, 0, 10.5, 8, '#FFFFFF') + _fRect(4.5, 1.4, 1.5, 5.2, '#C10000') + _fRect(2.65, 3.25, 5.2, 1.5, '#C10000'),
        FJ: () => _fRect(0, 0, 24, 16, '#68BFE5') + _fUnionJack(12, 8) + _fRect(16.2, 5.2, 4.2, 5.6, '#FFFFFF') + _fRect(16.2, 5.2, 4.2, 1.6, '#CE1126'),
        TV: () => _fRect(0, 0, 24, 16, '#5B97B1') + _fUnionJack(12, 8) + _fStar(14.5, 12.2, 0.9, '#FFCE00') + _fStar(17.5, 10.2, 0.9, '#FFCE00') + _fStar(20.5, 8.2, 0.9, '#FFCE00') + _fStar(21.2, 4.2, 0.9, '#FFCE00'),
        BM: () => _fRect(0, 0, 24, 16, '#CF142B') + _fUnionJack(12, 8) + _fRect(16.5, 6.0, 3.6, 4.4, '#FFFFFF'),
        KY: () => _fRect(0, 0, 24, 16, '#00247D') + _fUnionJack(12, 8) + '<circle cx="18.2" cy="8.2" r="2.6" fill="#FFFFFF"/><circle cx="18.2" cy="8.2" r="1.6" fill="#CF142B"/>',
        VG: () => _fRect(0, 0, 24, 16, '#00247D') + _fUnionJack(12, 8) + _fRect(16.6, 5.6, 3.4, 4.8, '#006A4E'),
        FK: () => _fRect(0, 0, 24, 16, '#00247D') + _fUnionJack(12, 8) + _fRect(16.6, 5.6, 3.4, 4.6, '#38BDF8'),
        GI: () => _fH(['#FFFFFF', '#DA000C'], [2, 1]) + _fRect(9.2, 3.2, 5.6, 7.2, '#DA000C') + _fRect(11.3, 8.4, 1.4, 4.0, '#FACC15'),

        // --- Hoist Triangles & Chevrons ---
        CZ: () => _fTri(_fH(['#FFFFFF', '#D7141A']), '#11457E', 11.4),
        CU: () => _fTri(_fH(['#002A8F', '#FFFFFF', '#002A8F', '#FFFFFF', '#002A8F']), '#CF142B', 10.6, _fStar(3.8, 8, 2.25, '#FFFFFF')),
        PR: () => _fTri(_fH(['#ED0000', '#FFFFFF', '#ED0000', '#FFFFFF', '#ED0000']), '#0050F0', 10.6, _fStar(3.8, 8, 2.25, '#FFFFFF')),
        PS: () => _fTri(_fH(['#000000', '#FFFFFF', '#007A3D']), '#CE1126', 9.6),
        JO: () => _fTri(_fH(['#000000', '#FFFFFF', '#007A3D']), '#CE1126', 10.4, _fStar(3.5, 8, 1.45, '#FFFFFF', 7, 0.45)),
        SD: () => _fTri(_fH(['#D21034', '#FFFFFF', '#000000']), '#007229', 9.6),
        KW: () => _fH(['#007A3D', '#FFFFFF', '#CE1126']) + '<polygon points="0,0 6.2,5.33 6.2,10.67 0,16" fill="#000000"/>',
        SS: () => _fTri(_fH(['#000000', '#FFFFFF', '#DA121A', '#FFFFFF', '#078930'], [6, 1, 6, 1, 6]), '#0F47AF', 10.2, _fStar(3.7, 8, 2.1, '#FCDD09')),
        DJ: () => _fTri(_fH(['#6AB2E7', '#12AD2B']), '#FFFFFF', 10.5, _fStar(3.7, 8, 2.15, '#D7141A')),
        BS: () => _fTri(_fH(['#00778B', '#FFC72C', '#00778B']), '#000000', 10.2),
        MZ: () => _fTri(_fH(['#007168', '#FFFFFF', '#000000', '#FFFFFF', '#FCE100'], [6, 1, 6, 1, 6]), '#D21034', 9.8, _fStar(3.5, 8, 2.0, '#FCE100')),
        ST: () => _fTri(_fH(['#12AD2B', '#FFCE00', '#12AD2B'], [2, 3, 2]), '#D21034', 8.2) + _fStar(12.2, 8, 1.7, '#000000') + _fStar(18.0, 8, 1.7, '#000000'),
        TL: () => _fTri(_fRect(0, 0, 24, 16, '#DC241F'), '#FFC726', 11.4, '<polygon points="0,0 7.8,8 0,16" fill="#000000"/>' + _fStar(2.8, 8, 1.85, '#FFFFFF', 5, 0.382, -108)),
        KM: () => _fTri(_fH(['#FFD100', '#FFFFFF', '#CE1126', '#3A75C4']), '#3D8E33', 10.2, _fCrescent(3.5, 8, 2.3, '#FFFFFF')),
        GQ: () => _fTri(_fH(['#3E9A00', '#FFFFFF', '#E32118']), '#0073CE', 7.4) + '<circle cx="13" cy="8" r="1.4" fill="#3E9A00"/>',
        ER: () => _fH(['#12AD2B', '#4189DD']) + '<polygon points="0,0 24,8 0,16" fill="#EA0437"/><circle cx="5.4" cy="8" r="2.2" fill="none" stroke="#FFC726" stroke-width="0.75"/>',
        GY: () => _fRect(0, 0, 24, 16, '#009E49') + '<polygon points="0,0 24,8 0,16" fill="#FFFFFF"/><polygon points="0,1.1 21.2,8 0,14.9" fill="#FCD116"/><polygon points="0,0 12.2,8 0,16" fill="#000000"/><polygon points="0,1.2 10.4,8 0,14.8" fill="#CE1126"/>',
        EH: () => _fTri(_fH(['#000000', '#FFFFFF', '#007A3D']), '#C4111B', 8.8) + _fCrescent(13.2, 8, 1.8, '#C4111B') + _fStar(15.2, 8, 0.8, '#C4111B'),

        // --- Diagonal & Geometric Flags ---
        TT: () => _fDiagTL('#CE1126', '#CE1126', '#000000', '#FFFFFF', 3.4, 4.9),
        TZ: () => _fDiagBL('#1EB53A', '#00A3DD', '#000000', '#FCD116', 3.6, 5.2),
        NA: () => _fDiagBL('#003580', '#009543', '#D21034', '#FFFFFF', 3.8, 5.2) + _fStar(4.6, 3.8, 2.1, '#FFCE00', 12, 0.55),
        CD: () => _fDiagBL('#007FFF', '#007FFF', '#CE1021', '#F7D618', 3.4, 4.8) + _fStar(4.2, 3.8, 2.3, '#F7D618'),
        CG: () => _fDiagBL('#009543', '#DC241F', '#FBDE4A', null, 5.4, 0),
        KN: () => _fDiagBL('#009E49', '#CE1126', '#000000', '#FCD116', 4.2, 5.6) + _fStar(7.6, 11.2, 1.5, '#FFFFFF') + _fStar(16.4, 4.8, 1.5, '#FFFFFF'),
        BN: () => _fDiagTL('#F7E017', '#F7E017', '#000000', '#FFFFFF', 2.4, 4.6) + '<circle cx="12" cy="8" r="2.3" fill="#CF1126"/>',
        SC: () => _fRect(0, 0, 24, 16, '#007A3D') +
            '<polygon points="0,16 0,0 8,0" fill="#003F87"/><polygon points="0,16 8,0 16,0" fill="#FCD856"/>' +
            '<polygon points="0,16 16,0 24,0 24,5.4" fill="#D62828"/><polygon points="0,16 24,5.4 24,10.7" fill="#FFFFFF"/>',
        PG: () => '<polygon points="0,0 24,0 24,16" fill="#CE1126"/><polygon points="0,0 0,16 24,16" fill="#000000"/>' +
            '<path d="M13.6,5.2 Q16.8,2.6 19.6,5.0 Q17.6,6.8 18.6,8.8 Q15.4,7.5 13.6,5.2 Z" fill="#FCD116"/>' +
            _fStar(5.2, 8.2, 0.85, '#FFFFFF') + _fStar(3.6, 10.6, 0.78, '#FFFFFF') + _fStar(6.8, 10.4, 0.78, '#FFFFFF') + _fStar(5.2, 13.2, 0.9, '#FFFFFF'),
        BT: () => '<polygon points="0,0 24,0 0,16" fill="#FFD520"/><polygon points="24,0 24,16 0,16" fill="#FF4E12"/>' +
            '<path d="M7.0,11.6 Q10.0,6.8 12.2,8.0 Q14.4,9.2 17.2,4.4" fill="none" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round"/>',
        SB: () => _fDiagBL('#0051BA', '#215B33', '#FCD116', null, 1.8, 0) +
            _fStar(2.8, 2.4, 0.85, '#FFFFFF') + _fStar(7.0, 2.4, 0.85, '#FFFFFF') + _fStar(4.9, 4.2, 0.85, '#FFFFFF') + _fStar(2.8, 6.0, 0.85, '#FFFFFF') + _fStar(7.0, 6.0, 0.85, '#FFFFFF'),
        AG: () => _fRect(0, 0, 24, 16, '#CE1126') + '<polygon points="0,0 24,0 12,16" fill="#000000"/>' +
            _fStar(12, 6.4, 3.0, '#FCD116', 10, 0.55) +
            '<polygon points="4.8,6.4 19.2,6.4 16.5,10.0 7.5,10.0" fill="#0072C6"/><polygon points="7.5,10.0 16.5,10.0 12,16" fill="#FFFFFF"/>',
        LC: () => _fRect(0, 0, 24, 16, '#66CCFF') + '<polygon points="12,2.2 17.4,13.6 6.6,13.6" fill="#FFFFFF"/><polygon points="12,4.0 16.2,13.6 7.8,13.6" fill="#000000"/><polygon points="12,8.2 17.4,13.6 6.6,13.6" fill="#FCD116"/>',
        BA: () => _fRect(0, 0, 24, 16, '#002395') + '<polygon points="6.2,0 18.6,0 18.6,16" fill="#FECB00"/>' +
            _fStar(4.4, 1.2, 0.88, '#FFFFFF') + _fStar(6.8, 4.3, 0.88, '#FFFFFF') + _fStar(9.2, 7.4, 0.88, '#FFFFFF') +
            _fStar(11.6, 10.5, 0.88, '#FFFFFF') + _fStar(14.0, 13.6, 0.88, '#FFFFFF'),
        GD: () => _fRect(0, 0, 24, 16, '#CE1126') + '<polygon points="2.2,2.0 21.8,2.0 12,8" fill="#FCD116"/><polygon points="2.2,14.0 21.8,14.0 12,8" fill="#FCD116"/>' +
            '<polygon points="2.2,2.0 2.2,14.0 12,8" fill="#007A5E"/><polygon points="21.8,2.0 21.8,14.0 12,8" fill="#007A5E"/>' +
            '<circle cx="12" cy="8" r="2.6" fill="#CE1126"/>' + _fStar(12, 8, 2.0, '#FCD116'),
        CF: () => _fH(['#003082', '#FFFFFF', '#289728', '#FFCE00']) + _fRect(10.2, 0, 3.6, 16, '#D21034') + _fStar(4.0, 2.0, 1.45, '#FFCE00'),

        // --- Disc, Solid & Unique National/Regional Flags ---
        BD: () => _fRect(0, 0, 24, 16, '#006A4E') + '<circle cx="10.8" cy="8" r="4.6" fill="#F42A41"/>',
        PW: () => _fRect(0, 0, 24, 16, '#4AADD6') + '<circle cx="10.4" cy="8" r="4.6" fill="#FFDE00"/>',
        TN: () => _fRect(0, 0, 24, 16, '#E70013') + '<circle cx="12" cy="8" r="4.2" fill="#FFFFFF"/>' + _fCrescent(11.6, 8, 2.75, '#E70013') + _fStar(13.4, 8, 1.15, '#E70013'),
        SO: () => _fRect(0, 0, 24, 16, '#4189DD') + _fStar(12, 8, 3.6, '#FFFFFF'),
        MA: () => _fRect(0, 0, 24, 16, '#C1272D') + _fStar(12, 8, 3.4, '#006233', 5, 0.382),
        KG: () => _fRect(0, 0, 24, 16, '#E8112D') + _fStar(12, 8, 4.3, '#FFEF00', 16, 0.68) + '<circle cx="12" cy="8" r="2.6" fill="#E8112D" stroke="#FFEF00" stroke-width="0.65"/>',
        AL: () => _fRect(0, 0, 24, 16, '#E41E20') +
            '<path d="M12,5.6 L10.7,4.2 L9.7,4.6 L10.7,6.2 L7.2,5.2 L7.8,6.7 L6.6,7.4 L8.6,8.2 L7.4,9.6 L10.2,9.2 L9.4,11.6 L11.1,10.6 L12,12.8 L12.9,10.6 L14.6,11.6 L13.8,9.2 L16.6,9.6 L15.4,8.2 L17.4,7.4 L16.2,6.7 L16.8,5.2 L13.3,6.2 L14.3,4.6 L13.3,4.2 Z" fill="#000000"/>',
        ME: () => _fRect(0, 0, 24, 16, '#D4AF37') + _fRect(1.1, 1.1, 21.8, 13.8, '#C40308') + '<circle cx="12" cy="8" r="3.0" fill="#D4AF37"/>',
        MK: () => _fRect(0, 0, 24, 16, '#D20000') +
            '<polygon points="0,0 3.2,0 12,8 0,2.4" fill="#FFE600"/><polygon points="24,0 20.8,0 12,8 24,2.4" fill="#FFE600"/>' +
            '<polygon points="0,16 3.2,16 12,8 0,13.6" fill="#FFE600"/><polygon points="24,16 20.8,16 12,8 24,13.6" fill="#FFE600"/>' +
            '<polygon points="10.8,0 13.2,0 12,8" fill="#FFE600"/><polygon points="10.8,16 13.2,16 12,8" fill="#FFE600"/>' +
            '<polygon points="0,6.8 0,9.2 12,8" fill="#FFE600"/><polygon points="24,6.8 24,9.2 12,8" fill="#FFE600"/>' +
            '<circle cx="12" cy="8" r="2.7" fill="#FFE600" stroke="#D20000" stroke-width="0.6"/>',
        CY: () => _fRect(0, 0, 24, 16, '#FFFFFF') + '<path d="M7.5,8.6 Q10.5,5.0 16.5,5.2 Q14.2,8.4 13.2,9.8 Q9.6,10.2 7.5,8.6 Z" fill="#D57800"/>' +
            '<path d="M8.6,11.6 Q12,13.2 15.4,11.6" fill="none" stroke="#4E5B31" stroke-width="0.85"/>',
        XK: () => _fRect(0, 0, 24, 16, '#244AA5') + '<polygon points="12,5.6 15.2,9.2 12.2,12.6 8.8,9.2" fill="#D0A650"/>' +
            _fStar(8.0, 4.2, 0.58, '#FFFFFF') + _fStar(9.6, 3.4, 0.58, '#FFFFFF') + _fStar(11.2, 3.0, 0.58, '#FFFFFF') +
            _fStar(12.8, 3.0, 0.58, '#FFFFFF') + _fStar(14.4, 3.4, 0.58, '#FFFFFF') + _fStar(16.0, 4.2, 0.58, '#FFFFFF'),
        GL: () => _fH(['#FFFFFF', '#C8102E']) + '<path d="M4.6,8 A4.4,4.4 0 0,1 13.4,8 Z" fill="#C8102E"/><path d="M4.6,8 A4.4,4.4 0 0,0 13.4,8 Z" fill="#FFFFFF"/>',
        MV: () => _fRect(0, 0, 24, 16, '#D21034') + _fRect(3.4, 2.8, 17.2, 10.4, '#007E3A') + _fCrescent(12.5, 8, 2.8, '#FFFFFF'),
        MR: () => _fH(['#D01C1F', '#00A95C', '#D01C1F'], [1, 4, 1]) + _fCrescent(12, 8.2, 3.2, '#FFD700', -90) + _fStar(12, 5.4, 1.2, '#FFD700'),
        ZM: () => _fRect(0, 0, 24, 16, '#198A00') + _fRect(16.2, 6.2, 2.6, 9.8, '#DE2010') + _fRect(18.8, 6.2, 2.6, 9.8, '#000000') + _fRect(21.4, 6.2, 2.6, 9.8, '#EF7D00') +
            '<path d="M16.5,4.2 Q20.0,2.5 23.0,4.2 Q20.0,5.2 16.5,4.2 Z" fill="#EF7D00"/>',
        AO: () => _fH(['#CC092F', '#000000']) + '<path d="M10.8,4.8 A3.4,3.4 0 1,1 9.6,10.8" fill="none" stroke="#FFCB00" stroke-width="1.2"/>' + _fStar(11.4, 7.6, 1.35, '#FFCB00'),
        CV: () => _fH(['#003893', '#FFFFFF', '#CF2027', '#FFFFFF', '#003893'], [6, 1, 1, 1, 3]) + '<circle cx="8.6" cy="10.2" r="3.0" fill="none" stroke="#F7D116" stroke-width="0.95" stroke-dasharray="1.1 0.8"/>',
        FM: () => _fRect(0, 0, 24, 16, '#75B2DD') + _fStar(12, 3.4, 1.35, '#FFFFFF') + _fStar(12, 12.6, 1.35, '#FFFFFF') + _fStar(7.4, 8, 1.35, '#FFFFFF') + _fStar(16.6, 8, 1.35, '#FFFFFF'),
        MH: () => _fRect(0, 0, 24, 16, '#003893') + '<polygon points="0,15.5 24,1.2 24,5.6 0,16" fill="#DD7500"/><polygon points="0,16 24,5.6 24,10.0 0,16" fill="#FFFFFF"/>' + _fStar(5.4, 5.2, 2.6, '#FFFFFF', 12, 0.4),
        NR: () => _fRect(0, 0, 24, 16, '#002B7F') + _fRect(0, 7.2, 24, 1.6, '#FFC61E') + _fStar(5.8, 12.0, 2.2, '#FFFFFF', 12, 0.45),
        KI: () => _fH(['#CE1126', '#FFFFFF', '#003F87', '#FFFFFF', '#003F87', '#FFFFFF'], [8, 1.6, 1.6, 1.6, 1.6, 1.6]) + '<path d="M7.5,8.0 A4.5,4.5 0 0,1 16.5,8.0 Z" fill="#FCD116"/>',
        VU: () => _fH(['#D21034', '#009543']) + '<polygon points="0,0 11.2,8 0,16" fill="#000000"/><polygon points="0,1.6 10.6,7.0 24,7.0 24,9.0 10.6,9.0 0,14.4" fill="#000000"/>' +
            '<polygon points="0,2.6 10.1,7.5 24,7.5 24,8.5 10.1,8.5 0,13.4" fill="#FDCE12"/><circle cx="3.8" cy="8" r="1.5" fill="none" stroke="#FDCE12" stroke-width="0.7"/>',
        AQ: () => _fRect(0, 0, 24, 16, '#3A75C4') + '<path d="M8.4,7.6 L9.6,5.0 L13.2,4.4 L16.4,6.4 L16.2,9.8 L13.4,11.8 L10.0,11.2 L8.2,9.8 Z" fill="#FFFFFF"/>',
        UN: () => _fRect(0, 0, 24, 16, '#4B92DB') + '<circle cx="12" cy="8" r="4.0" fill="none" stroke="#FFFFFF" stroke-width="0.9"/><ellipse cx="12" cy="8" rx="2.0" ry="4.0" fill="none" stroke="#FFFFFF" stroke-width="0.65"/><path d="M8.1,8 H15.9" fill="none" stroke="#FFFFFF" stroke-width="0.65"/>'
    };

    // ISO aliases (e.g., GeoIP/RDAP occasionally returns 'UK' instead of 'GB', or overseas territories)
    const FLAG_ALIASES = {
        UK: 'GB',
        RE: 'FR', GP: 'FR', MQ: 'FR', GF: 'FR', YT: 'FR', PM: 'FR', BL: 'FR', MF: 'FR', NC: 'FR', PF: 'FR', WF: 'FR',
        VI: 'US', GU: 'US', AS: 'US', MP: 'US',
        SJ: 'NO', BV: 'NO',
        CX: 'AU', CC: 'AU', HM: 'AU',
        CK: 'NZ', NU: 'NZ', TK: 'NZ',
        TC: 'KY', MS: 'VG', AI: 'VG', SH: 'FK', PN: 'FK', GS: 'FK', IO: 'GB',
        AW: 'NL', CW: 'NL', SX: 'NL', BQ: 'NL'
    };

    const SUPPORTED_FLAG_CODES = Object.freeze(
        Array.from(new Set([...Object.keys(FLAG_BUILDERS), ...Object.keys(FLAG_ALIASES)])).sort()
    );

    const _FLAG_BORDER_OVERLAY =
        '<rect x="0.3" y="0.3" width="23.4" height="15.4" rx="1.6" fill="none" stroke="#000000" stroke-opacity="0.16" stroke-width="0.6"/>' +
        '<rect x="0.85" y="0.85" width="22.3" height="14.3" rx="1.15" fill="none" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="0.45"/>';

    const _GLOBE_INNER_SVG =
        _fRect(0, 0, 24, 16, '#1E293B') +
        '<circle cx="12" cy="8" r="5.3" fill="#0EA5E9" fill-opacity="0.22" stroke="#38BDF8" stroke-width="0.95"/>' +
        '<ellipse cx="12" cy="8" rx="2.55" ry="5.3" fill="none" stroke="#38BDF8" stroke-width="0.72"/>' +
        '<path d="M6.8,8 H17.2 M7.6,5.5 H16.4 M7.6,10.5 H16.4" fill="none" stroke="#38BDF8" stroke-width="0.68"/>' +
        _FLAG_BORDER_OVERLAY;

    const _FALLBACK_PALETTES = [
        ['#1D4ED8', '#2563EB'], ['#047857', '#059669'], ['#6D28D9', '#7C3AED'],
        ['#B45309', '#D97706'], ['#BE123C', '#E11D48'], ['#0F766E', '#0D9488'],
        ['#4338CA', '#4F46E5'], ['#0369A1', '#0284C7']
    ];

    function _buildFallbackIsoFlagInner(upper) {
        const hash = ((upper.charCodeAt(0) - 65) * 31 + (upper.charCodeAt(1) - 65)) % _FALLBACK_PALETTES.length;
        const [c1, c2] = _FALLBACK_PALETTES[Math.abs(hash)];
        return (
            _fRect(0, 0, 24, 8, c1) +
            _fRect(0, 8, 24, 8, c2) +
            `<text x="12" y="11.1" text-anchor="middle" fill="#FFFFFF" font-size="8.4" font-weight="700" font-family="system-ui,Segoe UI,sans-serif" letter-spacing="0.4">${upper}</text>` +
            _FLAG_BORDER_OVERLAY
        );
    }

    const _flagSvgCache = new Map();
    const _FLAG_SVG_CACHE_MAX = 512;

    function renderCountryFlagSvg(code, opts = {}) {
        const w = Math.min(64, Math.max(10, Math.round(Number(opts.width) || 16)));
        const h = Math.min(48, Math.max(8, Math.round(Number(opts.height) || 11)));
        const cls = String(opts.className || 'ls-flag-svg').replace(/[^a-zA-Z0-9_\-\s]/g, '').trim() || 'ls-flag-svg';

        const raw = typeof code === 'string' ? code.trim().toUpperCase() : '';
        const isIso2 = /^[A-Z]{2}$/.test(raw);
        const cacheKey = `${isIso2 ? raw : '__GLOBE__'}|${w}|${h}|${cls}`;
        if (_flagSvgCache.has(cacheKey)) return _flagSvgCache.get(cacheKey);

        let innerSvg;
        let ariaLabel;
        if (!isIso2) {
            innerSvg = _GLOBE_INNER_SVG;
            ariaLabel = 'Global';
        } else {
            const canonical = FLAG_ALIASES[raw] || raw;
            const builder = FLAG_BUILDERS[canonical];
            innerSvg = builder ? (builder() + _FLAG_BORDER_OVERLAY) : _buildFallbackIsoFlagInner(raw);
            ariaLabel = raw;
        }

        const svg = `<svg class="${cls}" viewBox="0 0 24 16" width="${w}" height="${h}" role="img" aria-label="${ariaLabel}" xmlns="http://www.w3.org/2000/svg" focusable="false">${innerSvg}</svg>`;
        if (_flagSvgCache.size >= _FLAG_SVG_CACHE_MAX) _flagSvgCache.clear();
        _flagSvgCache.set(cacheKey, svg);
        return svg;
    }

    function copyToClipboard(text) {
        try {
            if (typeof GM_setClipboard === 'function') {
                GM_setClipboard(text);
                return;
            }
        } catch (e) {}
        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                navigator.clipboard.writeText(text);
            }
        } catch (e) {}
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

    // ---------------------------------------------------------------------------
    // Configuration, Storage Keys & Clean Product Endpoints (Pure Flagship Edition)
    // ---------------------------------------------------------------------------
    const STORAGE_KEY_CFG = 'linkscope_config_v1';
    const STORAGE_KEY_POS = 'linkscope_pill_pos_v1';
    const STORAGE_KEY_I18N = 'linkscope_i18n_cache_v1';
    const STORAGE_KEY_GEO = 'linkscope_geo_cache_v1';
    const GEO_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours
    const GEO_CACHE_MAX = 800;

    const PRODUCT_LINKS = {
        homepage: 'https://greasyfork.org/en/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector',
        feedback: 'https://greasyfork.org/en/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector/feedback',
        extensionWaitlist: 'https://github.com/KeevYelz/linkscope#native-mv3-extension'
    };

    // Clean, zero-affiliate official documentation/homepage links for 34 Cloud/CDN/VPS providers
    const CLOUD_PROVIDER_LINKS = {
        'Cloudflare': 'https://www.cloudflare.com/',
        'DigitalOcean': 'https://www.digitalocean.com/',
        'Vultr': 'https://www.vultr.com/',
        'Hetzner': 'https://www.hetzner.com/cloud',
        'Akamai': 'https://www.akamai.com/',
        'Linode': 'https://www.linode.com/',
        'OVHcloud': 'https://www.ovhcloud.com/',
        'AWS': 'https://aws.amazon.com/',
        'Google Cloud': 'https://cloud.google.com/',
        'Azure': 'https://azure.microsoft.com/',
        'Fastly': 'https://www.fastly.com/',
        'Vercel': 'https://vercel.com/',
        'Netlify': 'https://www.netlify.com/',
        'GitHub': 'https://pages.github.com/',
        'Oracle': 'https://www.oracle.com/cloud/',
        'Alibaba': 'https://www.alibabacloud.com/',
        'Tencent': 'https://www.tencentcloud.com/',
        'HiNet': 'https://www.hinet.net/',
        'Hostinger': 'https://www.hostinger.com/',
        'Cloudways': 'https://www.cloudways.com/',
        'Bandwagon': 'https://bandwagonhost.com/',
        'RackNerd': 'https://www.racknerd.com/',
        'Contabo': 'https://contabo.com/',
        'Kamatera': 'https://www.kamatera.com/',
        'UpCloud': 'https://upcloud.com/',
        'Scaleway': 'https://www.scaleway.com/',
        'Render': 'https://render.com/',
        'Fly.io': 'https://fly.io/',
        'Railway': 'https://railway.app/',
        'Supabase': 'https://supabase.com/',
        'Sakura': 'https://cloud.sakura.ad.jp/',
        'ConoHa': 'https://www.conoha.jp/',
        'GoDaddy': 'https://www.godaddy.com/',
        'Namecheap': 'https://www.namecheap.com/'
    };

    const MORPH_TRIGGERS = ['hover_badge', 'hover_link', 'alt_hover', 'click_toggle', 'always_expanded', 'off'];
    const MORPH_ANIMS = ['glide', 'snap', 'cinematic', 'instant'];
    const MORPH_STYLES = ['aurora', 'prism', 'neon', 'minimal'];
    const MORPH_PRESETS = {
        stealth_full: {
            badgeFlag: true, badgeCountry: false, badgeCity: false, badgeIp: false, badgeCloud: false, badgePing: false,
            badgeExpandFlag: true, badgeExpandCountry: true, badgeExpandCity: true, badgeExpandIp: true, badgeExpandCloud: true, badgeExpandPing: true,
            badgeMorphTrigger: 'hover_badge', badgeMorphAnim: 'glide', badgeMorphStyle: 'aurora'
        },
        country_telemetry: {
            badgeFlag: true, badgeCountry: true, badgeCity: false, badgeIp: false, badgeCloud: false, badgePing: false,
            badgeExpandFlag: true, badgeExpandCountry: true, badgeExpandCity: true, badgeExpandIp: true, badgeExpandCloud: true, badgeExpandPing: true,
            badgeMorphTrigger: 'hover_badge', badgeMorphAnim: 'glide', badgeMorphStyle: 'prism'
        },
        cyber_swap: {
            badgeFlag: true, badgeCountry: true, badgeCity: false, badgeIp: false, badgeCloud: false, badgePing: false,
            badgeExpandFlag: true, badgeExpandCountry: false, badgeExpandCity: false, badgeExpandIp: true, badgeExpandCloud: true, badgeExpandPing: true,
            badgeMorphTrigger: 'hover_link', badgeMorphAnim: 'snap', badgeMorphStyle: 'neon'
        },
        classic_static: {
            badgeFlag: true, badgeCountry: true, badgeCity: false, badgeIp: false, badgeCloud: false, badgePing: false,
            badgeExpandFlag: true, badgeExpandCountry: true, badgeExpandCity: false, badgeExpandIp: false, badgeExpandCloud: false, badgeExpandPing: false,
            badgeMorphTrigger: 'off', badgeMorphAnim: 'instant', badgeMorphStyle: 'minimal'
        }
    };

    const DEFAULT_CONFIG = {
        // Inline badge settings — Normal (resting) mode
        badgeEnabled: true,
        badgePosition: 'after',       // 'after' | 'before'
        badgeFlag: true,
        badgeCountry: true,
        badgeCity: false,
        badgeIp: false,
        badgeCloud: false,
        badgePing: false,

        // Kinetic Adaptive Morphing Badge — Expanded mode + trigger + motion + aesthetic
        badgeExpandFlag: true,
        badgeExpandCountry: true,
        badgeExpandCity: true,
        badgeExpandIp: true,
        badgeExpandCloud: true,
        badgeExpandPing: true,
        badgeMorphTrigger: 'hover_badge', // 'hover_badge' | 'hover_link' | 'alt_hover' | 'click_toggle' | 'always_expanded' | 'off'
        badgeMorphAnim: 'glide',          // 'glide' | 'snap' | 'cinematic' | 'instant'
        badgeMorphStyle: 'aurora',        // 'aurora' | 'prism' | 'neon' | 'minimal'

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
        badgeFontSize: 11,            // 10 - 14 px
        badgeRadius: 5,               // 2 - 14 px
        badgeOpacity: 0.95,           // 0.5 - 1.0
        triggerStyle: 'pill',         // 'pill' | 'dot' | 'dock' | 'hidden'

        // Redirects, network & security
        dohProvider: 'google',        // 'google' | 'cloudflare' | 'dohpub'
        unwrapRedirects: true,
        probeShorteners: true,        // Hover/click on-demand only, anonymous: true (never on scroll)
        rewriteLinks: true,
        stripTrackers: true,
        filterVisual: true,
        externalOnly: true,
        detectPhishing: true,
        blacklist: 'facebook.com',

        // Localization
        lang: 'auto',
        customLangInput: '',
        nameFormat: 'local'           // 'local' | 'bilingual' | 'en' | 'code'
    };

    function normalizeConfig(raw) {
        const safeRaw = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
        const merged = Object.assign({}, DEFAULT_CONFIG, safeRaw);
        // Migrate deprecated Quad9 DoH setting to working DNSPod JSON DoH
        if (merged.dohProvider === 'quad9') {
            merged.dohProvider = 'dohpub';
        }
        // Prevent unreachable state where inline badges are off but hover requires a badge
        if (!merged.badgeEnabled && merged.hoverMode === 'badge_only') {
            merged.hoverMode = 'always';
        }
        if (!MORPH_TRIGGERS.includes(merged.badgeMorphTrigger)) {
            merged.badgeMorphTrigger = DEFAULT_CONFIG.badgeMorphTrigger;
        }
        if (!MORPH_ANIMS.includes(merged.badgeMorphAnim)) {
            merged.badgeMorphAnim = DEFAULT_CONFIG.badgeMorphAnim;
        }
        if (!MORPH_STYLES.includes(merged.badgeMorphStyle)) {
            merged.badgeMorphStyle = DEFAULT_CONFIG.badgeMorphStyle;
        }
        if (typeof merged.blacklist !== 'string') {
            merged.blacklist = DEFAULT_CONFIG.blacklist;
        }
        merged.accentColor = safeAccentColor(merged.accentColor);
        return merged;
    }

    function loadConfig() {
        return normalizeConfig(GM_getValue(STORAGE_KEY_CFG, {}));
    }

    let config = loadConfig();
    const rawI18nCache = GM_getValue(STORAGE_KEY_I18N, {});
    let dynamicI18nCache = (rawI18nCache && typeof rawI18nCache === 'object' && !Array.isArray(rawI18nCache)) ? rawI18nCache : {};

    // ---------------------------------------------------------------------------
    // Reference Data: Shorteners, Tracking Params & Language Codes
    // ---------------------------------------------------------------------------
    // Affiliate/commerce shorteners explicitly excluded from automated GET probing
    const EXCLUDED_AFFILIATE_SHORTENERS = new Set([
        'amzn.to', 'shp.ee', 's.shopee.tw', 'momo.dm', 'tb.cn', 'u.jd.com'
    ]);

    // General opaque shorteners (probed on-demand on hover/click ONLY with anonymous: true; youtu.be & redd.it are resolved statically)
    const KNOWN_SHORTENERS = new Set([
        'bit.ly', 't.co', 'tinyurl.com', 'is.gd', 't.cn', 'buff.ly', 'ow.ly',
        'rebrand.ly', 'goo.gl', 'cutt.ly', 'shorturl.at', 'rb.gy', 'reurl.cc',
        'pse.is', 'lihi.cc', 'lihi1.com', 'lihi2.com', 'lihi3.com', 'ppt.cc',
        'myppt.cc', 'picsee.io', 'b23.tv', 'dwz.cn', 'url.cn'
    ]);

    // Note: 'si' is NOT in global TRACKING_PARAMS — it is scoped strictly to youtube.com / youtu.be
    const TRACKING_PARAMS = [
        'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id',
        'fbclid', 'gclid', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'twclid', 'ttclid',
        'mc_cid', 'mc_eid', '_ga', '_gl', 'igshid', 'spm', 'scm', 'from_source',
        'share_source', 'vd_source', 'vero_id', 'oly_enc_id', 'oly_anon_id', 'rb_clickid'
    ];

    const TRACKING_PARAM_SET = new Set(TRACKING_PARAMS);
    const RISKY_SHODAN_PORTS = new Set([21, 22, 23, 25, 135, 139, 445, 1433, 3306, 3389, 5432, 5900, 6379, 9200, 27017]);

    const SECOND_LEVEL_TLDS = new Set([
        'com', 'co', 'org', 'net', 'edu', 'gov', 'ac', 'ne', 'or', 'go',
        'idv', 'game', 'club', 'ebiz', 'mil', 'nom', 'sch', 'lg', 'res'
    ]);

    const FULL_GOOGLE_LANG_CODES = [
        'auto', 'zh-TW', 'zh-CN', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'ru', 'pt', 'it', 'ar', 'vi', 'th', 'hi', 'nl', 'pl', 'uk', 'tr',
        'af', 'ak', 'am', 'as', 'ay', 'az', 'be', 'bg', 'bho', 'bm', 'bn', 'bs', 'ca', 'ceb', 'ckb', 'co', 'cs', 'cy', 'da', 'doi',
        'dv', 'ee', 'el', 'eo', 'et', 'eu', 'fa', 'fi', 'fy', 'ga', 'gd', 'gl', 'gn', 'gom', 'gu', 'ha', 'haw', 'he', 'hmn', 'hr',
        'ht', 'hu', 'hy', 'id', 'ig', 'ilo', 'is', 'iw', 'jv', 'jw', 'ka', 'kk', 'km', 'kn', 'kri', 'ku', 'ky', 'la', 'lb', 'lg',
        'ln', 'lo', 'lt', 'lus', 'lv', 'mai', 'mg', 'mi', 'mk', 'ml', 'mn', 'mni-Mtei', 'mr', 'ms', 'mt', 'my', 'ne', 'no', 'nso', 'ny',
        'om', 'or', 'pa', 'ps', 'qu', 'ro', 'rw', 'sa', 'sd', 'si', 'sk', 'sl', 'sm', 'sn', 'so', 'sq', 'sr', 'st', 'su', 'sv',
        'sw', 'ta', 'te', 'tg', 'ti', 'tk', 'tl', 'ts', 'tt', 'ug', 'ur', 'uz', 'xh', 'yi', 'yo', 'zu',
        'ab', 'ace', 'ach', 'aa', 'ban', 'bcl', 'bem', 'bjn', 'ch', 'crh', 'din', 'dzo', 'fj', 'fon', 'fur', 'gaa', 'hil', 'hrx', 'iu',
        'kbd', 'kea', 'kg', 'kha', 'kmb', 'kr', 'lmo', 'luo', 'mad', 'mak', 'mfe', 'min', 'mos', 'new', 'nqo', 'nr', 'nus', 'oc',
        'pag', 'pam', 'pap', 'raj', 'rom', 'rn', 'rup', 'sc', 'scn', 'sg', 'shn', 'ss', 'sus', 'szl', 'tet', 'tiv', 'tpi', 'tum',
        'ty', 'udm', 'vec', 'war', 'wo', 'zap'
    ];

    const RTL_LANGS = new Set(['ar', 'he', 'fa', 'ur', 'yi', 'ps', 'sd', 'ug', 'ckb']);

    // ---------------------------------------------------------------------------
    // Localization Engine (Static Dictionaries + Batched Cloud Compiler)
    // ---------------------------------------------------------------------------
    const I18N_BASE = {
        'zh-TW': {
            appName: 'LinkScope',
            pillLabel: 'LinkScope',
            tabGeneral: '顯示與觸發',
            tabAppearance: '外觀與主題',
            tabNetwork: '跳轉與資安',
            tabLang: '語言與資料',
            loading: '正在解析目標節點與路由...',
            unknown: '未知地區',
            resolveFailed: '無法解析目標網域 IP',
            targetDomain: '終點網域',
            cnameAlias: 'CNAME 指向',
            ip: '伺服器 IP',
            isp: '網路營運商',
            city: '節點位置',
            ping: '解析耗時',
            trackersRemoved: '已淨化追蹤參數',
            phishingAlert: '⚠️ 偵測到疑似 Punycode 同形異義字釣魚網域',
            redirectUnwrapped: '已穿透跳轉',
            pinTip: '釘選/取消釘選 (Esc 關閉)',
            whoisDomainBtn: 'Whois 網域',
            whoisIpBtn: 'BGP / IP',
            vtBtn: 'VirusTotal',
            shodanBtn: 'Shodan 主機',
            waybackBtn: '歷史快照',
            rdapBtn: '⚡ 即時 RDAP',
            directBtn: '🚀 直達終點',
            copyClean: '複製純淨網址',
            copyIp: '複製 IP',
            copyMarkdown: '複製 Markdown 審查卡',
            cleanUrlCopied: '已複製去追蹤之純淨目標網址',
            ipCopied: '已複製伺服器 IP：',
            markdownCopied: '已複製 Markdown 資安審查卡至剪貼簿',
            cacheCleared: '已清空快取並重新掃描頁面',
            settingsSaved: '設定已套用生效',
            configExported: '設定 JSON 已複製至剪貼簿',
            configImported: '設定已成功匯入並套用',
            configReset: '已恢復預設組態',
            shodanPortsLabel: '開放埠口',
            shodanScanning: '正在查詢 Shodan 開放埠口與 CVE...',
            shodanNone: '無公開開放埠口紀錄',
            shodanUnavailable: '無法取得 Shodan 情報',
            shodanZeroCves: '0 已知 CVE',
            secInline: '常駐連結徽章 (Inline Badge)',
            lblBadgeEnable: '啟用網址旁常駐徽章',
            lblBadgePos: '徽章插入位置',
            optPosAfter: '連結文字後方 (預設)',
            optPosBefore: '連結文字前方',
            lblBadgeFields: '通常模式欄位 (一般瀏覽時顯示)',
            lblBadgeExpandFields: '展開模式欄位 (觸發變形時顯示)',
            lblMorphTrigger: '變形觸發條件 (通常 ↔ 展開)',
            optMorphHoverBadge: '滑鼠懸停於徽章時展開 (推薦)',
            optMorphHoverLink: '懸停於連結或徽章時展開',
            optMorphAltHover: '按住 Alt 鍵並懸停 (或長按 Alt 全頁預覽)',
            optMorphClickToggle: '點擊徽章切換展開/收合',
            optMorphAlways: '永遠保持展開模式',
            optMorphOff: '停用變形 (僅顯示通常模式)',
            lblMorphAnim: '變形過渡動畫曲線',
            optAnimGlide: '流暢彈性展開 (260ms)',
            optAnimSnap: '俐落回彈 (185ms)',
            optAnimCinematic: '劇院柔滑展開 (380ms)',
            optAnimInstant: '瞬時無動畫 (0ms)',
            lblMorphStyle: '展開變形美術風格',
            optStyleAurora: '極光玻璃輝光 (Aurora)',
            optStylePrism: '稜鏡側邊光軌 (Prism)',
            optStyleNeon: '賽博霓虹光環 (Neon)',
            optStyleMinimal: '極簡細線 (Minimal)',
            lblMorphPresets: '一鍵變形美術預設',
            presetStealthFull: '極簡國旗 → 完整情報',
            presetCountryFull: '國別 → 完整情報',
            presetCyberSwap: '國別 ⇄ IP 雲端切換',
            presetStatic: '經典靜態',
            fldFlag: '國旗',
            fldCountry: '國家名稱',
            fldCity: '城市',
            fldIp: 'IP 位址',
            fldCloud: '雲端/CDN',
            fldPing: '延遲 ms',
            secHover: '懸停情報卡 (Hover Card)',
            lblHoverMode: '情報卡觸發方式',
            optHoverAlways: '懸停於連結或徽章時觸發',
            optHoverBadge: '僅懸停或點擊徽章時觸發',
            optHoverAlt: '按住 Alt 鍵並懸停連結時觸發',
            optHoverDisabled: '停用懸停情報卡',
            lblHoverDelay: '懸停觸發延遲 (ms)',
            lblCardDensity: '情報卡尺寸密度',
            optDensityCompact: '緊湊 (310px)',
            optDensityStandard: '標準 (355px)',
            optDensityWide: '寬敞 (405px)',
            lblCardModules: '情報卡顯示模組',
            modHops: '多層跳轉鏈路',
            modCname: 'CNAME 紀錄',
            modIsp: 'ISP / ASN 機構',
            modShodan: 'Shodan 埠口與 CVE',
            modActions: '外部工具快捷列',
            modTips: '實用工具快捷列',
            secTheme: '主題風格與色彩',
            lblUiTheme: '面板與情報卡主題',
            optThemeAuto: '自動跟隨系統/網頁深淺',
            optThemeObsidian: '極夜黑曜 (Obsidian Dark)',
            optThemeFrosted: '純淨晨霧 (Frosted Light)',
            optThemeCyber: '賽博霓虹 (Cyberpunk)',
            optThemeMinimal: '極簡石墨 (Minimal Mono)',
            lblAccent: '主題強調色 (Accent Color)',
            lblBadgeTheme: '常駐徽章底色模式',
            optBadgeAuto: '自動偵測所處區塊深淺底色',
            optBadgeDark: '強制深色膠囊',
            optBadgeLight: '強制淺色膠囊',
            optBadgeGlass: '半透明毛玻璃',
            lblBadgeSize: '徽章字級大小 (px)',
            lblBadgeRadius: '徽章圓角弧度 (px)',
            lblBadgeOpacity: '徽章平時不透明度 (%)',
            lblTriggerStyle: '右下懸浮觸發器樣式',
            optTrigPill: '標準膠囊按鈕 (可全螢幕拖曳)',
            optTrigDot: '極簡小圓點 (可全螢幕拖曳)',
            optTrigDock: '右側貼邊半隱藏標籤',
            optTrigHidden: '完全隱藏 (透過 Alt+S 或油猴選單開啟)',
            secRedirect: '跳轉穿透與連結淨化',
            chkUnwrap: '自動深度穿透搜尋引擎與社群跳轉 (保護 OAuth / 登入 / 分享連結)',
            chkProbeShorteners: '僅於懸停/點擊時匿名穿透短網址 (絕不於捲動時背景請求)',
            chkRewrite: '將頁面上的跳轉/追蹤連結改寫為純淨目標網址',
            chkStripTrackers: '自動剝除網址中之 utm / fbclid / gclid 等追蹤參數',
            chkFilterVisual: '視覺純淨守衛 (排除圖片縮圖、導航列、側邊插件與同卡重複連結)',
            chkExternal: '僅處理跨站外部連結 (自動透過 eTLD+1 識別同根網域)',
            chkPhish: '啟用 Punycode 同形異義字釣魚網域警示',
            lblDoh: '慣用 DNS-over-HTTPS 解析引擎',
            lblSiteToggle: '當前網域快捷控制',
            btnToggleSite: '將目前網站加入/移出排除清單',
            lblBlacklist: '排除網域清單 (每行一個，支援子網域匹配)',
            secLang: '介面與國名顯示語言 (支援 196+ 語種)',
            phLangSearch: '搜尋語言名稱或代碼 (如: 繁體, 日本, 冰島, 梵文, ja, is, sa)...',
            lblCustomLang: '自訂 ISO / BCP-47 語言標籤：',
            lblFormat: '國家名稱格式',
            optFmtLocal: '當前語言國名 (如: 台灣)',
            optFmtBi: '雙語並列 (如: 台灣 Taiwan)',
            optFmtEn: '英文國名 (如: Taiwan)',
            optFmtCode: 'ISO 雙字母代碼 (如: TW)',
            secData: '快取統計與組態備份',
            btnClearCache: '清除快取',
            btnExport: '匯出設定',
            btnImport: '匯入設定',
            btnReset: '恢復預設',
            btnExportCsv: '匯出 CSV 報表',
            btnExportHtml: '匯出 HTML 戰情室',
            csvExported: '已匯出本頁情報 CSV 報表',
            htmlExported: '已生成互動式 HTML 情報戰情室報表',
            icannLookupBtn: 'ICANN 查詢',
            priceHistoryBtn: '歷史比價',
            gameDealBtn: '史低查詢',
            sslAuditBtn: 'SSL 檢測',
            urlscanBtn: 'URLScan',
            encryptTip: '未加密 HTTP 連線 (明文傳輸)',
            cloudTip: '點擊前往該雲端/CDN 服務商官網',
            barEcom: '購物比價：查詢此商品歷史價格走勢 ↗',
            barGaming: '遊戲情報：查詢 SteamDB / IsThereAnyDeal 史低價格 ↗',
            barSecurity: '資安檢測：在 SSL Labs / URLScan 深度檢視此網域 ↗',
            barAudit: '網域情報：在 ICANN 官方註冊庫查詢此網域 WHOIS ↗',
            supportAuthor: 'GreasyFork 好評 / 回饋',
            nativeExtBtn: '原生擴充套件 (即將推出)',
            pureEditionNote: '純淨零廣告 · 零追蹤 · 開源旗艦版',
            saveBtn: '儲存並套用設定',
            compilingLang: '正在載入語言資源...'
        },
        'zh-CN': {
            appName: 'LinkScope',
            pillLabel: 'LinkScope',
            tabGeneral: '显示与触发',
            tabAppearance: '外观与主题',
            tabNetwork: '跳转与安全',
            tabLang: '语言与数据',
            loading: '正在解析目标节点与路由...',
            unknown: '未知地区',
            resolveFailed: '无法解析目标域名 IP',
            targetDomain: '终点域名',
            cnameAlias: 'CNAME 指向',
            ip: '服务器 IP',
            isp: '网络运营商',
            city: '节点位置',
            ping: '解析耗时',
            trackersRemoved: '已净化追踪参数',
            phishingAlert: '⚠️ 检测到疑似 Punycode 同形异义字钓鱼域名',
            redirectUnwrapped: '已穿透跳转',
            pinTip: '固定/取消固定 (Esc 关闭)',
            whoisDomainBtn: 'Whois 域名',
            whoisIpBtn: 'BGP / IP',
            vtBtn: 'VirusTotal',
            shodanBtn: 'Shodan 主机',
            waybackBtn: '历史快照',
            rdapBtn: '⚡ 即时 RDAP',
            directBtn: '🚀 直达终点',
            copyClean: '复制纯净网址',
            copyIp: '复制 IP',
            copyMarkdown: '复制 Markdown 审查卡',
            cleanUrlCopied: '已复制去追踪之纯净目标网址',
            ipCopied: '已复制服务器 IP：',
            markdownCopied: '已复制 Markdown 安全审查卡到剪贴板',
            cacheCleared: '已清空缓存并重新扫描页面',
            settingsSaved: '设置已应用生效',
            configExported: '设置 JSON 已复制到剪贴板',
            configImported: '设置已成功导入并应用',
            configReset: '已恢复默认配置',
            shodanPortsLabel: '开放端口',
            shodanScanning: '正在查询 Shodan 开放端口与 CVE...',
            shodanNone: '无公开开放端口记录',
            shodanUnavailable: '无法获取 Shodan 情报',
            shodanZeroCves: '0 已知 CVE',
            secInline: '常驻链接徽章 (Inline Badge)',
            lblBadgeEnable: '启用网址旁常驻徽章',
            lblBadgePos: '徽章插入位置',
            optPosAfter: '链接文字后方 (默认)',
            optPosBefore: '链接文字前方',
            lblBadgeFields: '通常模式字段 (一般浏览时显示)',
            lblBadgeExpandFields: '展开模式字段 (触发变形时显示)',
            lblMorphTrigger: '变形触发条件 (通常 ↔ 展开)',
            optMorphHoverBadge: '鼠标悬停于徽章时展开 (推荐)',
            optMorphHoverLink: '悬停于链接或徽章时展开',
            optMorphAltHover: '按住 Alt 键并悬停 (或长按 Alt 全页预览)',
            optMorphClickToggle: '点击徽章切换展开/收起',
            optMorphAlways: '始终保持展开模式',
            optMorphOff: '停用变形 (仅显示通常模式)',
            lblMorphAnim: '变形过渡动画曲线',
            optAnimGlide: '流畅弹性展开 (260ms)',
            optAnimSnap: '利落回弹 (185ms)',
            optAnimCinematic: '影院柔滑展开 (380ms)',
            optAnimInstant: '瞬时无动画 (0ms)',
            lblMorphStyle: '展开变形视觉风格',
            optStyleAurora: '极光玻璃辉光 (Aurora)',
            optStylePrism: '棱镜侧边光轨 (Prism)',
            optStyleNeon: '赛博霓虹光环 (Neon)',
            optStyleMinimal: '极简细线 (Minimal)',
            lblMorphPresets: '一键变形美学预设',
            presetStealthFull: '极简国旗 → 完整情报',
            presetCountryFull: '国别 → 完整情报',
            presetCyberSwap: '国别 ⇄ IP 云端切换',
            presetStatic: '经典静态',
            fldFlag: '国旗',
            fldCountry: '国家名称',
            fldCity: '城市',
            fldIp: 'IP 地址',
            fldCloud: '云端/CDN',
            fldPing: '延迟 ms',
            secHover: '悬停情报卡 (Hover Card)',
            lblHoverMode: '情报卡触发方式',
            optHoverAlways: '悬停于链接或徽章时触发',
            optHoverBadge: '仅悬停或点击徽章时触发',
            optHoverAlt: '按住 Alt 键并悬停链接时触发',
            optHoverDisabled: '停用悬停情报卡',
            lblHoverDelay: '悬停触发延迟 (ms)',
            lblCardDensity: '情报卡尺寸密度',
            optDensityCompact: '紧凑 (310px)',
            optDensityStandard: '标准 (355px)',
            optDensityWide: '宽敞 (405px)',
            lblCardModules: '情报卡显示模块',
            modHops: '多层跳转链路',
            modCname: 'CNAME 记录',
            modIsp: 'ISP / ASN 机构',
            modShodan: 'Shodan 端口与 CVE',
            modActions: '外部工具快捷栏',
            modTips: '实用工具快捷栏',
            secTheme: '主题风格与色彩',
            lblUiTheme: '面板与情报卡主题',
            optThemeAuto: '自动跟随系统/网页深浅',
            optThemeObsidian: '极夜黑曜 (Obsidian Dark)',
            optThemeFrosted: '纯净晨雾 (Frosted Light)',
            optThemeCyber: '赛博霓虹 (Cyberpunk)',
            optThemeMinimal: '极简石墨 (Minimal Mono)',
            lblAccent: '主题强调色 (Accent Color)',
            lblBadgeTheme: '常驻徽章底色模式',
            optBadgeAuto: '自动检测所处区块深浅底色',
            optBadgeDark: '强制深色胶囊',
            optBadgeLight: '强制浅色胶囊',
            optBadgeGlass: '半透明毛玻璃',
            lblBadgeSize: '徽章字号大小 (px)',
            lblBadgeRadius: '徽章圆角弧度 (px)',
            lblBadgeOpacity: '徽章平时不透明度 (%)',
            lblTriggerStyle: '右下悬浮触发器样式',
            optTrigPill: '标准胶囊按钮 (可全屏拖拽)',
            optTrigDot: '极简小圆点 (可全屏拖拽)',
            optTrigDock: '右侧贴边半隐藏标签',
            optTrigHidden: '完全隐藏 (通过 Alt+S 或油猴菜单打开)',
            secRedirect: '跳转穿透与链接净化',
            chkUnwrap: '自动深度穿透搜索引擎与社交跳转 (保护 OAuth / 登录 / 分享链接)',
            chkProbeShorteners: '仅在悬停/点击时匿名穿透短网址 (绝不在滚动时后台请求)',
            chkRewrite: '将页面上的跳转/追踪链接改写为纯净目标网址',
            chkStripTrackers: '自动剥除网址中之 utm / fbclid / gclid 等追踪参数',
            chkFilterVisual: '视觉纯净守卫 (排除图片缩略图、导航栏、侧边插件与同卡重复链接)',
            chkExternal: '仅处理跨站外部链接 (自动通过 eTLD+1 识别同根域名)',
            chkPhish: '启用 Punycode 同形异义字钓鱼域名警示',
            lblDoh: '常用 DNS-over-HTTPS 解析引擎',
            lblSiteToggle: '当前域名快捷控制',
            btnToggleSite: '将当前网站加入/移出排除清单',
            lblBlacklist: '排除域名清单 (每行一个，支持子域名匹配)',
            secLang: '界面与国名显示语言 (支持 196+ 语种)',
            phLangSearch: '搜索语言名称或代码 (如: 繁体, 日本, 冰岛, 梵文, ja, is, sa)...',
            lblCustomLang: '自定义 ISO / BCP-47 语言标签：',
            lblFormat: '国家名称格式',
            optFmtLocal: '当前语言国名 (如: 台湾)',
            optFmtBi: '双语并列 (如: 台湾 Taiwan)',
            optFmtEn: '英文国名 (如: Taiwan)',
            optFmtCode: 'ISO 双字母代码 (如: TW)',
            secData: '缓存统计与配置备份',
            btnClearCache: '清除缓存',
            btnExport: '导出设置',
            btnImport: '导入设置',
            btnReset: '恢复默认',
            btnExportCsv: '导出 CSV 报表',
            btnExportHtml: '导出 HTML 战情室',
            csvExported: '已导出本页情报 CSV 报表',
            htmlExported: '已生成交互式 HTML 情报战情室报表',
            icannLookupBtn: 'ICANN 查询',
            priceHistoryBtn: '历史比价',
            gameDealBtn: '史低查询',
            sslAuditBtn: 'SSL 检测',
            urlscanBtn: 'URLScan',
            encryptTip: '未加密 HTTP 连接 (明文传输)',
            cloudTip: '点击前往该云端/CDN 服务商官网',
            barEcom: '购物比价：查询此商品历史价格走势 ↗',
            barGaming: '游戏情报：查询 SteamDB / IsThereAnyDeal 史低价格 ↗',
            barSecurity: '安全检测：在 SSL Labs / URLScan 深度检视此域名 ↗',
            barAudit: '域名情报：在 ICANN 官方注册库查询此域名 WHOIS ↗',
            supportAuthor: 'GreasyFork 好评 / 反馈',
            nativeExtBtn: '原生扩展 (即将推出)',
            pureEditionNote: '纯净零广告 · 零追踪 · 开源旗舰版',
            saveBtn: '保存并应用设置',
            compilingLang: '正在加载语言资源...'
        },
        'en': {
            appName: 'LinkScope',
            pillLabel: 'LinkScope',
            tabGeneral: 'Display',
            tabAppearance: 'Appearance',
            tabNetwork: 'Network & Security',
            tabLang: 'Language & Data',
            loading: 'Resolving endpoint & hop route...',
            unknown: 'Unknown',
            resolveFailed: 'Unable to resolve IP for',
            targetDomain: 'Destination',
            cnameAlias: 'CNAME',
            ip: 'Server IP',
            isp: 'ISP / ASN',
            city: 'Location',
            ping: 'Latency',
            trackersRemoved: 'Trackers stripped',
            phishingAlert: '⚠️ Suspected Punycode Homograph Phishing Domain',
            redirectUnwrapped: 'Unwrapped',
            pinTip: 'Pin / Unpin card (Esc to close)',
            whoisDomainBtn: 'Domain Whois',
            whoisIpBtn: 'IP / BGP',
            vtBtn: 'VirusTotal',
            shodanBtn: 'Shodan Host',
            waybackBtn: 'Wayback',
            rdapBtn: '⚡ Live RDAP',
            directBtn: '🚀 Direct Open',
            copyClean: 'Copy Clean URL',
            copyIp: 'Copy IP',
            copyMarkdown: 'Copy Markdown Card',
            cleanUrlCopied: 'Clean destination URL copied to clipboard',
            ipCopied: 'Server IP copied: ',
            markdownCopied: 'Markdown security review card copied to clipboard',
            cacheCleared: 'Cache cleared & page rescanned',
            settingsSaved: 'Settings applied',
            configExported: 'Configuration JSON copied to clipboard',
            configImported: 'Configuration imported & applied',
            configReset: 'Default settings restored',
            shodanPortsLabel: 'Open Ports',
            shodanScanning: 'Scanning Shodan ports & CVEs...',
            shodanNone: 'No exposed services indexed',
            shodanUnavailable: 'Shodan intel unavailable',
            shodanZeroCves: '0 known CVEs',
            secInline: 'Inline Link Badges',
            lblBadgeEnable: 'Enable inline badges next to links',
            lblBadgePos: 'Badge placement',
            optPosAfter: 'After link text (Default)',
            optPosBefore: 'Before link text',
            lblBadgeFields: 'Normal mode segments (Resting)',
            lblBadgeExpandFields: 'Expanded mode segments (Morphed)',
            lblMorphTrigger: 'Morph trigger condition (Normal ↔ Expanded)',
            optMorphHoverBadge: 'Hover on badge (Recommended)',
            optMorphHoverLink: 'Hover on link or badge',
            optMorphAltHover: 'Hold Alt + hover (or hold Alt to peek all)',
            optMorphClickToggle: 'Click badge to toggle expand',
            optMorphAlways: 'Always show expanded mode',
            optMorphOff: 'Disabled (Normal mode only)',
            lblMorphAnim: 'Morph transition motion',
            optAnimGlide: 'Spring Glide (260ms)',
            optAnimSnap: 'Elastic Snap (185ms)',
            optAnimCinematic: 'Cinematic Unfold (380ms)',
            optAnimInstant: 'Instant (0ms)',
            lblMorphStyle: 'Morph visual aesthetic',
            optStyleAurora: 'Aurora Glass Glow',
            optStylePrism: 'Prism Accent Rail',
            optStyleNeon: 'Cyber Neon Halo',
            optStyleMinimal: 'Minimal Hairline',
            lblMorphPresets: 'Quick morph presets',
            presetStealthFull: 'Stealth Flag → Full',
            presetCountryFull: 'Country → Full',
            presetCyberSwap: 'Country ⇄ IP+Cloud',
            presetStatic: 'Classic Static',
            fldFlag: 'Flag',
            fldCountry: 'Country',
            fldCity: 'City',
            fldIp: 'IP Address',
            fldCloud: 'Cloud/CDN',
            fldPing: 'Ping ms',
            secHover: 'Hover Intelligence Card',
            lblHoverMode: 'Card trigger mode',
            optHoverAlways: 'Hover on link or badge',
            optHoverBadge: 'Hover or click on badge only',
            optHoverAlt: 'Hold Alt key + hover on link',
            optHoverDisabled: 'Disabled',
            lblHoverDelay: 'Hover trigger delay (ms)',
            lblCardDensity: 'Card width & density',
            optDensityCompact: 'Compact (310px)',
            optDensityStandard: 'Standard (355px)',
            optDensityWide: 'Expanded (405px)',
            lblCardModules: 'Visible card sections',
            modHops: 'Redirect Hop Chain',
            modCname: 'CNAME Record',
            modIsp: 'ISP & ASN Organization',
            modShodan: 'Shodan Ports & CVEs',
            modActions: 'Quick Action Buttons',
            modTips: 'Contextual Utility Bar',
            secTheme: 'Theme & Visual Styling',
            lblUiTheme: 'Panel & card theme',
            optThemeAuto: 'Auto (Follow system / page)',
            optThemeObsidian: 'Obsidian Dark',
            optThemeFrosted: 'Frosted Light',
            optThemeCyber: 'Cyber Neon',
            optThemeMinimal: 'Minimal Monochrome',
            lblAccent: 'Accent color',
            lblBadgeTheme: 'Inline badge background',
            optBadgeAuto: 'Auto-adapt to host page background',
            optBadgeDark: 'Dark slate pill',
            optBadgeLight: 'Light crisp pill',
            optBadgeGlass: 'Translucent glass',
            lblBadgeSize: 'Badge font size (px)',
            lblBadgeRadius: 'Badge corner radius (px)',
            lblBadgeOpacity: 'Badge resting opacity (%)',
            lblTriggerStyle: 'Floating trigger button style',
            optTrigPill: 'Draggable pill button',
            optTrigDot: 'Minimal draggable dot',
            optTrigDock: 'Edge-docked side tab',
            optTrigHidden: 'Hidden (Use Alt+S or Tampermonkey menu)',
            secRedirect: 'Redirect Resolution & Link Sanitization',
            chkUnwrap: 'Unwrap search & social redirects (protects OAuth / Login / Share links)',
            chkProbeShorteners: 'Probe shorteners anonymously on hover/click only (never on scroll)',
            chkRewrite: 'Rewrite redirected / tracked links on page directly to clean final URLs',
            chkStripTrackers: 'Strip tracking parameters (utm_*, fbclid, gclid, spm, etc.)',
            chkFilterVisual: 'Visual Purity Guard (Skip thumbnails, navbars, side widgets & duplicates)',
            chkExternal: 'External links only (Smart eTLD+1 root-domain matching)',
            chkPhish: 'Highlight suspected Punycode homograph domains',
            lblDoh: 'Preferred DNS-over-HTTPS resolver',
            lblSiteToggle: 'Current site exclusion',
            btnToggleSite: 'Toggle current domain in exclusion list',
            lblBlacklist: 'Excluded domains (one per line, matches subdomains)',
            secLang: 'Display Language (196+ Languages Supported)',
            phLangSearch: 'Search language name or ISO code (e.g., Traditional, Japanese, is, sa)...',
            lblCustomLang: 'Custom ISO / BCP-47 tag:',
            lblFormat: 'Country name format',
            optFmtLocal: 'Localized Name (e.g., Taiwan)',
            optFmtBi: 'Bilingual (e.g., 台灣 Taiwan)',
            optFmtEn: 'English Name',
            optFmtCode: 'ISO 2-Letter Code (e.g., TW)',
            secData: 'Cache Metrics & Configuration Backup',
            btnClearCache: 'Clear Cache',
            btnExport: 'Export JSON',
            btnImport: 'Import JSON',
            btnReset: 'Reset Defaults',
            btnExportCsv: 'Export CSV Report',
            btnExportHtml: 'Export HTML War-Room',
            csvExported: 'Page intelligence CSV exported',
            htmlExported: 'Interactive HTML War-Room Report generated',
            icannLookupBtn: 'ICANN Lookup',
            priceHistoryBtn: 'Price History',
            gameDealBtn: 'Game Deals',
            sslAuditBtn: 'SSL Audit',
            urlscanBtn: 'URLScan',
            encryptTip: 'Unencrypted HTTP link (plaintext transport)',
            cloudTip: 'Open official cloud / CDN provider homepage',
            barEcom: 'Price History: Inspect historical price trends for this product ↗',
            barGaming: 'Game History: Check SteamDB / IsThereAnyDeal historical lows ↗',
            barSecurity: 'Security Audit: Inspect TLS & domain telemetry on SSL Labs / URLScan ↗',
            barAudit: 'Domain Lookup: Inspect official ICANN registration data ↗',
            supportAuthor: 'Rate & Feedback on GreasyFork',
            nativeExtBtn: 'Native Extension (Coming Soon)',
            pureEditionNote: 'Zero Ads · Zero Tracking · Pure Flagship Edition',
            saveBtn: 'Save & Apply',
            compilingLang: 'Loading language pack...'
        }
    };

    // Detect best default language from navigator.languages or page lang attribute
    function detectSmartAutoLang() {
        const langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
        for (const l of langs) {
            const lower = l.toLowerCase();
            if (lower.includes('zh-tw') || lower.includes('zh-hk') || lower.includes('zh-hant')) return 'zh-TW';
            if (lower.includes('zh-cn') || lower.includes('zh-sg') || lower.includes('zh-hans') || lower === 'zh') return 'zh-CN';
        }
        const docLang = (document.documentElement.lang || '').toLowerCase();
        if (docLang.includes('zh-tw') || docLang.includes('zh-hk') || docLang.includes('zh-hant')) return 'zh-TW';
        if (docLang.includes('zh-cn') || docLang.includes('zh-hans')) return 'zh-CN';
        return langs[0] || 'en';
    }

    function getActiveLang() {
        if (config.customLangInput && config.customLangInput.trim()) return config.customLangInput.trim();
        if (config.lang && config.lang !== 'auto') return config.lang;
        return detectSmartAutoLang();
    }

    // Batch translation entries so every request stays strictly below 1,800 encoded chars (prevents HTTP 414)
    function chunkTranslationEntries(entries, maxEncodedChars = 1750) {
        const chunks = [];
        let currentKeys = [];
        let currentVals = [];

        for (const [k, v] of entries) {
            const candidateVals = currentVals.concat(v);
            const encodedLen = encodeURIComponent(candidateVals.join('\n')).length;
            if (currentVals.length > 0 && encodedLen > maxEncodedChars) {
                chunks.push({ keys: currentKeys, text: currentVals.join('\n') });
                currentKeys = [k];
                currentVals = [v];
            } else {
                currentKeys.push(k);
                currentVals.push(v);
            }
        }
        if (currentVals.length > 0) {
            chunks.push({ keys: currentKeys, text: currentVals.join('\n') });
        }
        return chunks;
    }

    function translateChunkRequest(lang, text) {
        return new Promise((resolve) => {
            GM_xmlhttpRequest({
                method: 'GET',
                anonymous: true,
                url: `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(lang)}&dt=t&q=${encodeURIComponent(text)}`,
                timeout: 4500,
                onload: (res) => {
                    try {
                        if (typeof res.status === 'number' && res.status !== 200) return resolve(null);
                        const json = JSON.parse(res.responseText);
                        if (!Array.isArray(json) || !Array.isArray(json[0])) return resolve(null);
                        const fullText = json[0].map(item => (Array.isArray(item) ? item[0] : '')).join('');
                        const lines = fullText.split('\n').map(s => s.trim());
                        resolve(lines.some(Boolean) ? lines : null);
                    } catch (e) { resolve(null); }
                },
                onerror: () => resolve(null),
                ontimeout: () => resolve(null)
            });
        });
    }

    async function getTranslatedUI(lang) {
        if (!lang || lang === 'auto') lang = detectSmartAutoLang();
        if (I18N_BASE[lang]) return I18N_BASE[lang];
        const lower = lang.toLowerCase();
        const shortLang = lower.split('-')[0];
        if (lower === 'zh-tw' || lower === 'zh-hk' || lower === 'zh-hant') return I18N_BASE['zh-TW'];
        if (lower === 'zh-cn' || lower === 'zh-sg' || lower === 'zh-hans' || shortLang === 'zh') return I18N_BASE['zh-CN'];
        if (I18N_BASE[shortLang]) return I18N_BASE[shortLang];

        const base = I18N_BASE['en'];
        const cached = dynamicI18nCache[lang];
        if (cached && Object.keys(base).every(k => typeof cached[k] === 'string' && cached[k].length > 0)) {
            return cached;
        }

        const entries = Object.entries(base);
        const chunks = chunkTranslationEntries(entries, 1750);
        const dict = Object.assign({}, base);
        let allSucceeded = chunks.length > 0;

        for (const chunk of chunks) {
            const lines = await translateChunkRequest(lang, chunk.text);
            if (lines && lines.length === chunk.keys.length) {
                chunk.keys.forEach((k, idx) => {
                    if (lines[idx]) dict[k] = lines[idx];
                });
            } else {
                allSucceeded = false;
            }
        }

        if (allSucceeded) {
            dynamicI18nCache[lang] = dict;
            GM_setValue(STORAGE_KEY_I18N, dynamicI18nCache);
        }
        return dict;
    }

    let currentUI = I18N_BASE['en'];
    function t(key) { return currentUI[key] || I18N_BASE['en'][key] || key; }

    const regionDisplayNamesMemo = new Map();
    function getRegionDisplayName(lang, upperCode) {
        let resolver = regionDisplayNamesMemo.get(lang);
        if (resolver === undefined) {
            try { resolver = new Intl.DisplayNames([lang], { type: 'region' }); } catch (e) { resolver = null; }
            regionDisplayNamesMemo.set(lang, resolver);
        }
        if (!resolver) return '';
        try { return resolver.of(upperCode) || ''; } catch (e) { return ''; }
    }

    function formatCountryName(code, rawCountryEn) {
        if (!code) return rawCountryEn || t('unknown');
        const upper = code.toUpperCase();
        if (config.nameFormat === 'code') return upper;

        const enName = getRegionDisplayName('en', upper) || rawCountryEn || upper;
        if (config.nameFormat === 'en') return enName;

        const lang = getActiveLang();
        const localName = getRegionDisplayName(lang, upper) || enName;

        if (config.nameFormat === 'bilingual' && enName && enName.toLowerCase() !== localName.toLowerCase()) {
            return `${localName} (${enName})`;
        }
        return localName;
    }

    // Reliable Whois & Network Intelligence URL Builders
    function getDomainWhoisUrl(domain) {
        return `https://who.is/whois/${encodeURIComponent(domain || '')}`;
    }

    function getIpWhoisUrl(ip) {
        return `https://bgp.he.net/ip/${encodeURIComponent(ip || '')}`;
    }

    function getShodanHostUrl(ip) {
        return `https://www.shodan.io/host/${encodeURIComponent(ip || '')}`;
    }

    // ---------------------------------------------------------------------------
    // Domain Utilities & Page Background Luminance Detector
    // ---------------------------------------------------------------------------
    function getRootDomain(hostname) {
        if (!hostname) return '';
        const h = hostname.toLowerCase().replace(/\.$/, '');
        if (/^(\d+\.){3}\d+$/.test(h) || h.includes(':')) return h;
        const parts = h.split('.');
        if (parts.length <= 2) return h;
        if (parts.length >= 3 && parts[parts.length - 1].length === 2 && SECOND_LEVEL_TLDS.has(parts[parts.length - 2])) {
            return parts.slice(-3).join('.');
        }
        return parts.slice(-2).join('.');
    }

    function isSameSiteDomain(targetHost, currentHost) {
        if (!targetHost || !currentHost) return false;
        const h1 = targetHost.toLowerCase();
        const h2 = currentHost.toLowerCase();
        if (h1 === h2) return true;
        const r1 = getRootDomain(h1);
        const r2 = getRootDomain(h2);
        if (r1 === r2) return true;
        if (/^google\.[a-z.]+$/.test(r1) && /^google\.[a-z.]+$/.test(r2)) return true;
        return false;
    }

    function isPrivateOrLocalIp(ip) {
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

    function isBlacklistedDomain(hostname) {
        if (!config.blacklist || !hostname) return false;
        const h = hostname.toLowerCase();
        return config.blacklist.split('\n').some(line => {
            const b = line.trim().toLowerCase();
            return b && (h === b || h.endsWith('.' + b));
        });
    }

    function shouldProcessTarget(finalDomain) {
        if (!finalDomain) return false;
        if (isBlacklistedDomain(window.location.hostname)) return false;
        if (config.externalOnly && isSameSiteDomain(finalDomain, window.location.hostname)) return false;
        if (isBlacklistedDomain(finalDomain)) return false;
        return true;
    }

    // Detect if the host page uses a dark background to style inline badges harmoniously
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

    // ---------------------------------------------------------------------------
    // Light-DOM Inline Badge Stylesheet (Driven by CSS Custom Properties)
    // ---------------------------------------------------------------------------
    const badgeStyleEl = document.createElement('style');
    let morphOverlayStyleEl = null;
    if (document.head || document.documentElement) {
        (document.head || document.documentElement).appendChild(badgeStyleEl);
    }

    function getMorphAnimTokens(animName) {
        switch (animName) {
            case 'snap': return { dur: '185ms', ease: 'cubic-bezier(0.34, 1.48, 0.64, 1)', opDur: '140ms' };
            case 'cinematic': return { dur: '380ms', ease: 'cubic-bezier(0.16, 1, 0.3, 1)', opDur: '280ms' };
            case 'instant': return { dur: '0ms', ease: 'linear', opDur: '0ms' };
            case 'glide':
            default: return { dur: '260ms', ease: 'cubic-bezier(0.22, 1, 0.36, 1)', opDur: '200ms' };
        }
    }

    function computeBadgeMorphPlan(cfg = config) {
        const trigger = MORPH_TRIGGERS.includes(cfg.badgeMorphTrigger) ? cfg.badgeMorphTrigger : 'hover_badge';
        const normalSet = {
            flag: Boolean(cfg.badgeFlag),
            country: Boolean(cfg.badgeCountry),
            city: Boolean(cfg.badgeCity),
            ip: Boolean(cfg.badgeIp),
            cloud: Boolean(cfg.badgeCloud),
            ping: Boolean(cfg.badgePing)
        };
        const expandSet = {
            flag: Boolean(cfg.badgeExpandFlag),
            country: Boolean(cfg.badgeExpandCountry),
            city: Boolean(cfg.badgeExpandCity),
            ip: Boolean(cfg.badgeExpandIp),
            cloud: Boolean(cfg.badgeExpandCloud),
            ping: Boolean(cfg.badgeExpandPing)
        };
        const keys = ['flag', 'country', 'city', 'ip', 'cloud', 'ping'];
        if (!keys.some(k => normalSet[k])) normalSet.flag = true;
        if (!keys.some(k => expandSet[k])) expandSet.flag = true;

        const activeNormal = trigger === 'always_expanded' ? expandSet : normalSet;
        const activeExpand = trigger === 'off' ? normalSet : expandSet;
        const states = {};
        let hasDelta = false;
        for (const k of keys) {
            if (activeNormal[k] && activeExpand[k]) states[k] = 'shared';
            else if (activeNormal[k] && !activeExpand[k]) { states[k] = 'normal'; hasDelta = true; }
            else if (!activeNormal[k] && activeExpand[k]) { states[k] = 'expand'; hasDelta = true; }
            else states[k] = 'none';
        }
        return {
            trigger,
            anim: MORPH_ANIMS.includes(cfg.badgeMorphAnim) ? cfg.badgeMorphAnim : 'glide',
            style: MORPH_STYLES.includes(cfg.badgeMorphStyle) ? cfg.badgeMorphStyle : 'aurora',
            canMorph: trigger !== 'off' && trigger !== 'always_expanded' && hasDelta,
            states
        };
    }

    function syncBadgeCssVariables(cfg = config) {
        const darkPage = isHostPageDark();
        const mode = cfg.badgeTheme === 'auto' ? (darkPage ? 'dark' : 'light') : cfg.badgeTheme;
        const accent = safeAccentColor(cfg.accentColor);
        const fontSize = Math.min(16, Math.max(9, Number(cfg.badgeFontSize) || 11));
        const radius = Math.min(16, Math.max(0, Number(cfg.badgeRadius) || 5));
        const opacity = Math.min(1, Math.max(0.4, Number(cfg.badgeOpacity) || 0.95));
        const anim = getMorphAnimTokens(cfg.badgeMorphAnim);
        const mStyle = cfg.badgeMorphStyle || 'aurora';

        let bg = '#f8fafc', fg = '#1e293b', border = '#cbd5e1', hoverBg = '#e2e8f0';
        if (mode === 'dark') {
            bg = '#1e293b';
            fg = '#e2e8f0';
            border = '#334155';
            hoverBg = '#283548';
        } else if (mode === 'glass') {
            bg = darkPage ? 'rgba(30, 41, 59, 0.65)' : 'rgba(248, 250, 252, 0.72)';
            fg = darkPage ? '#f1f5f9' : '#0f172a';
            border = darkPage ? 'rgba(148, 163, 184, 0.3)' : 'rgba(100, 116, 139, 0.3)';
            hoverBg = darkPage ? 'rgba(51, 65, 85, 0.9)' : 'rgba(255, 255, 255, 0.94)';
        }

        let morphedStyleCss = `
                border-color: ${accent} !important;
                background: ${hoverBg} !important;
                box-shadow: 0 4px 14px rgba(0,0,0,0.22), 0 0 0 1px ${accent}55, inset 0 1px 0 rgba(255,255,255,0.14) !important;`;
        if (mStyle === 'prism') {
            // Use inset box-shadow instead of border-left: 3px so border-box geometry never shifts by 2px
            morphedStyleCss = `
                border-color: ${accent}bb !important;
                background: ${hoverBg} !important;
                box-shadow: inset 3px 0 0 ${accent}, 0 5px 16px rgba(0,0,0,0.24), 0 0 0 1px ${accent}33 !important;`;
        } else if (mStyle === 'neon') {
            morphedStyleCss = `
                border-color: ${accent} !important;
                background: ${mode === 'light' ? '#ffffff' : '#0f172a'} !important;
                box-shadow: 0 0 12px ${accent}66, 0 0 0 1px ${accent}aa, 0 4px 12px rgba(0,0,0,0.28) !important;`;
        } else if (mStyle === 'minimal') {
            morphedStyleCss = `
                border-color: ${accent}99 !important;
                background: ${hoverBg} !important;
                box-shadow: 0 2px 6px rgba(0,0,0,0.12) !important;`;
        }

        badgeStyleEl.textContent = `
            .ls-badge {
                display: inline-flex !important;
                direction: ltr !important;
                unicode-bidi: isolate !important;
                align-items: center !important;
                align-self: center !important;
                flex: 0 0 auto !important;
                width: auto !important;
                height: auto !important;
                max-height: 28px !important;
                gap: 0px !important;
                font-size: ${fontSize}px !important;
                font-weight: 500 !important;
                font-style: normal !important;
                font-variant-numeric: tabular-nums !important;
                text-transform: none !important;
                text-shadow: none !important;
                text-indent: 0 !important;
                letter-spacing: 0.01em !important;
                word-spacing: normal !important;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif !important;
                padding: 1.5px 7px 1.5px 5.5px !important;
                margin: 0 4px !important;
                background: ${bg} !important;
                color: ${fg} !important;
                -webkit-text-fill-color: currentColor !important;
                border-radius: ${radius}px !important;
                border: 1px solid ${border} !important;
                opacity: ${opacity} !important;
                filter: none !important;
                vertical-align: middle !important;
                line-height: 1.3 !important;
                white-space: nowrap !important;
                cursor: pointer !important;
                user-select: none !important;
                box-sizing: border-box !important;
                box-shadow: 0 1px 2px rgba(0,0,0,0.08) !important;
                backdrop-filter: ${mode === 'glass' ? 'blur(6px)' : 'none'} !important;
                transition: opacity 0.15s ease, background 0.18s ease, border-color 0.18s ease, box-shadow 0.2s ease, padding ${anim.dur} ${anim.ease} !important;
                text-decoration: none !important;
                position: static !important;
                float: none !important;
                z-index: 2 !important;
            }
            .ls-badge:hover {
                opacity: 1 !important;
                background: ${hoverBg} !important;
                border-color: ${accent} !important;
                box-shadow: 0 3px 8px rgba(0,0,0,0.18), 0 0 0 1px ${accent}44 !important;
            }
            .ls-badge.ls-morphed,
            .ls-badge.ls-morph-hover-badge:hover {
                opacity: 1 !important;
                ${morphedStyleCss}
            }
            .ls-badge.ls-morph-overlay-pill {
                position: fixed !important;
                margin: 0 !important;
                z-index: 2147483645 !important;
                pointer-events: auto !important;
                will-change: transform, opacity !important;
            }
            .ls-badge.ls-morph-overlay-pill.ls-morph-overlay-hidden {
                display: none !important;
                pointer-events: none !important;
            }
            .ls-badge.ls-redirected {
                border-left: 2.5px solid ${accent} !important;
            }
            .ls-badge.ls-phishing {
                background: #fee2e2 !important;
                border-color: #ef4444 !important;
                color: #b91c1c !important;
                font-weight: 700 !important;
            }
            .ls-badge .ls-flag-slot {
                display: inline-flex !important;
                align-items: center !important;
                margin: 0 !important;
                padding: 0 !important;
            }
            .ls-badge .ls-flag-svg {
                display: inline-block !important;
                width: 16px !important;
                height: 11px !important;
                min-width: 16px !important;
                max-width: 16px !important;
                min-height: 11px !important;
                max-height: 11px !important;
                flex: 0 0 auto !important;
                vertical-align: middle !important;
                border-radius: 2px !important;
                overflow: hidden !important;
                box-shadow: 0 0 0 0.5px rgba(128,128,128,0.24), 0 1px 2px rgba(0,0,0,0.14) !important;
                margin: 0 !important;
                padding: 0 !important;
                border: none !important;
                outline: none !important;
                background: transparent !important;
                box-sizing: border-box !important;
                transform: none !important;
                filter: none !important;
                opacity: 1 !important;
                stroke: none !important;
                stroke-width: 0 !important;
                stroke-dasharray: none !important;
                stroke-dashoffset: 0 !important;
                fill: none !important;
                fill-opacity: 1 !important;
                stroke-opacity: 1 !important;
                position: static !important;
                float: none !important;
                visibility: visible !important;
                clip-path: none !important;
                mask: none !important;
            }
            .ls-badge .ls-badge-text {
                display: inline-flex !important;
                align-items: center !important;
                gap: 0px !important;
                font-variant-numeric: tabular-nums !important;
                line-height: 1.25 !important;
                margin: 0 0 0 5px !important;
                padding: 0 !important;
                transition: margin ${anim.dur} ${anim.ease} !important;
            }
            .ls-badge .ls-badge-text.ls-badge-text-no-gap {
                margin: 0 !important;
            }
            .ls-badge .ls-badge-text.ls-badge-text-normal-only {
                margin: 0 0 0 5px !important;
            }
            .ls-badge.ls-morphed .ls-badge-text.ls-badge-text-normal-only,
            .ls-badge.ls-morph-hover-badge:hover .ls-badge-text.ls-badge-text-normal-only {
                margin: 0 !important;
            }
            .ls-badge .ls-badge-text.ls-badge-text-expand-only {
                margin: 0 !important;
            }
            .ls-badge.ls-morphed .ls-badge-text.ls-badge-text-expand-only,
            .ls-badge.ls-morph-hover-badge:hover .ls-badge-text.ls-badge-text-expand-only {
                margin: 0 0 0 5px !important;
            }
            .ls-badge .ls-seg {
                display: inline-flex !important;
                align-items: center !important;
                white-space: nowrap !important;
            }
            .ls-badge .ls-seg-ip {
                font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
                font-size: 0.94em !important;
            }
            .ls-badge .ls-sep {
                display: inline-block !important;
                opacity: 0.45 !important;
                font-size: 0.9em !important;
                margin: 0 3.5px !important;
            }
            .ls-badge .ls-mtrack {
                display: inline-grid !important;
                grid-template-columns: 0fr !important;
                align-items: center !important;
                opacity: 0 !important;
                transition: grid-template-columns ${anim.dur} ${anim.ease}, opacity ${anim.opDur} ease !important;
                margin: 0 !important;
                padding: 0 !important;
            }
            .ls-badge .ls-mtrack-inner {
                overflow: hidden !important;
                min-width: 0 !important;
                display: inline-flex !important;
                align-items: center !important;
                white-space: nowrap !important;
                transform: translateX(-3px) !important;
                transition: transform ${anim.dur} ${anim.ease} !important;
            }
            .ls-badge .ls-mtrack-normal {
                grid-template-columns: 1fr !important;
                opacity: 1 !important;
            }
            .ls-badge .ls-mtrack-normal > .ls-mtrack-inner {
                transform: translateX(0) !important;
            }
            .ls-badge.ls-morphed .ls-mtrack-expand,
            .ls-badge.ls-morph-hover-badge:hover .ls-mtrack-expand {
                grid-template-columns: 1fr !important;
                opacity: 1 !important;
            }
            .ls-badge.ls-morphed .ls-mtrack-expand > .ls-mtrack-inner,
            .ls-badge.ls-morph-hover-badge:hover .ls-mtrack-expand > .ls-mtrack-inner {
                transform: translateX(0) !important;
            }
            .ls-badge.ls-morphed .ls-mtrack-normal,
            .ls-badge.ls-morph-hover-badge:hover .ls-mtrack-normal {
                grid-template-columns: 0fr !important;
                opacity: 0 !important;
            }
            .ls-badge.ls-morphed .ls-mtrack-normal > .ls-mtrack-inner,
            .ls-badge.ls-morph-hover-badge:hover .ls-mtrack-normal > .ls-mtrack-inner {
                transform: translateX(-3px) !important;
            }
            .ls-badge .ls-morph-cue {
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                font-size: 0.95em !important;
                font-weight: 700 !important;
                color: ${accent} !important;
                opacity: 0.65 !important;
                margin-left: 4px !important;
                width: 6px !important;
                overflow: hidden !important;
                transition: opacity 0.16s ease, width ${anim.dur} ${anim.ease}, margin ${anim.dur} ${anim.ease}, transform ${anim.dur} ${anim.ease} !important;
            }
            .ls-badge.ls-morphed .ls-morph-cue,
            .ls-badge.ls-morph-hover-badge:hover .ls-morph-cue {
                opacity: 0 !important;
                width: 0px !important;
                margin-left: 0px !important;
                transform: translateX(3px) !important;
            }
            .ls-badge .ls-http-warn {
                display: inline-flex !important;
                align-items: center !important;
                font-size: 0.88em !important;
                color: #f59e0b !important;
                line-height: 1 !important;
                margin: 0 0 0 4px !important;
                padding: 0 !important;
            }
            /* Shield LinkScope badge telemetry from external bilingual translator extensions (e.g., Immersive Translate / Kiss Translator) */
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
                    transition-duration: 0ms !important;
                }
            }
        `;
        if (morphOverlayStyleEl) {
            morphOverlayStyleEl.textContent = badgeStyleEl.textContent;
        }
    }
    syncBadgeCssVariables();

    // ---------------------------------------------------------------------------
    // Multi-Hop Redirect Unwrapper & Link Sanitizer (Hardened OAuth/Auth/Share Safe)
    // ---------------------------------------------------------------------------
    const redirectCache = new Map();
    const inflightRedirects = new Map();

    const AUTH_OR_SHARE_PATH_RE = /(?:^|\/)(?:oauth2?|oidc|authorize|auth|login|log-in|wp-login\.php|logout|log-out|signin|sign-in|signout|sign-out|sso|saml|callback|share|shareArticle|sharer(?:\.php)?|intent\/(?:tweet|post|share)|translate)(?:\/|$|\.)/i;
    const AUTH_OR_SHARE_HOST_RE = /^(?:auth|oauth|oauth2|login|signin|sso|saml|accounts|idp|translate)\./i;
    const REDIRECT_ENDPOINT_PATH_RE = /(?:^|\/)(?:url|redirect|redir|l\.php|linkfilter|redir\.php|go|goto|jump|out|leave|link|sinaurl|ck\/a)(?:\/|$)/i;
    const REDIRECT_ENDPOINT_HOST_RE = /^(?:l|lm|link|links|ref|out|go|goto|jump|click|r|redir|away)\./i;

    function tryDecodeBase64Url(str) {
        if (!str || str.length < 12) return null;
        let clean = str.startsWith('a1aHR0c') ? str.slice(2) : str;
        if (!clean.startsWith('aHR0c')) return null;
        try {
            clean = clean.replace(/-/g, '+').replace(/_/g, '/');
            while (clean.length % 4) clean += '=';
            const dec = decodeURIComponent(Array.prototype.map.call(atob(clean), c =>
                '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
            ).join(''));
            if (/^https?:\/\//i.test(dec)) return dec;
        } catch (e) {}
        return null;
    }

    function unwrapSingleStatic(rawUrl) {
        if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
        try {
            const u = new URL(rawUrl, window.location.href);
            if (u.protocol !== 'http:' && u.protocol !== 'https:') return rawUrl;
            const host = u.hostname.toLowerCase();
            const path = u.pathname || '/';

            // Exclude all OAuth, Auth, Login, SSO, SAML, Callback, Share & Translate flows
            const hasAuthParam = Array.from(u.searchParams.keys()).some(k => /^(?:client_id|response_type|code_challenge)$/i.test(k));
            if (AUTH_OR_SHARE_PATH_RE.test(path) || AUTH_OR_SHARE_HOST_RE.test(host) || hasAuthParam) {
                return rawUrl;
            }

            // Static resolution of youtu.be -> youtube.com/watch (0 HTTP requests)
            if (host === 'youtu.be' || host === 'www.youtu.be') {
                const ytMatch = path.match(/^\/([A-Za-z0-9_-]{6,20})\/?$/);
                if (ytMatch) {
                    const dest = new URL('https://www.youtube.com/watch');
                    dest.searchParams.set('v', ytMatch[1]);
                    u.searchParams.forEach((val, key) => {
                        if (key !== 'v') dest.searchParams.append(key, val);
                    });
                    if (u.hash) dest.hash = u.hash;
                    return dest.toString();
                }
            }

            // Static resolution of redd.it -> reddit.com/comments (0 HTTP requests)
            if (host === 'redd.it' || host === 'www.redd.it') {
                const rdMatch = path.match(/^\/([A-Za-z0-9]{4,12})\/?$/);
                if (rdMatch) {
                    const dest = new URL(`https://www.reddit.com/comments/${rdMatch[1]}`);
                    if (u.search) dest.search = u.search;
                    if (u.hash) dest.hash = u.hash;
                    return dest.toString();
                }
            }

            // Yahoo redirect format (/RU=https%3a%2f%2f...) — strictly scoped to yahoo.com / yahoo.co.jp
            if (/(^|\.)yahoo\.(com|co\.jp)$/i.test(host)) {
                const yahooMatch = rawUrl.match(/\/RU=([^/?#]+)/i);
                if (yahooMatch) {
                    try {
                        const target = decodeURIComponent(yahooMatch[1]);
                        if (/^https?:\/\//i.test(target)) return target;
                    } catch (e) {}
                }
            }

            // Bing redirect format (/ck/a?!&&p=...&u=a1aHR0c...)
            if (/(^|\.)bing\.com$/i.test(host) && path.startsWith('/ck/a') && u.searchParams.has('u')) {
                const b64 = tryDecodeBase64Url(u.searchParams.get('u'));
                if (b64) return b64;
            }

            // Require explicit redirect endpoint match for ALL query redirect parameters
            const isRedirectEndpoint = REDIRECT_ENDPOINT_PATH_RE.test(path) || REDIRECT_ENDPOINT_HOST_RE.test(host);
            if (!isRedirectEndpoint) return rawUrl;

            const redirectParams = ['url', 'q', 'u', 'target', 'dest', 'destination', 'redirect', 'redirect_url', 'out', 'link', 'to', 'goto', 'jump', 'r', 'pfurl', 'uri', 'sUrl'];
            for (const p of redirectParams) {
                let val = u.searchParams.get(p);
                if (!val) continue;

                const b64 = tryDecodeBase64Url(val);
                if (b64) return b64;

                let depth = 0;
                while (val.includes('%') && depth++ < 3) {
                    try {
                        const dec = decodeURIComponent(val);
                        if (dec === val) break;
                        val = dec;
                    } catch (e) { break; }
                }
                if (/^https?:\/\//i.test(val)) return val;
                if (/^\/\/[^/\s]+/.test(val) && val.length > 5) return u.protocol + val;
            }
            return rawUrl;
        } catch (e) { return rawUrl; }
    }

    function extractHtmlRedirect(html) {
        if (!html) return null;
        const head = html.slice(0, 4096);
        const metaMatch = head.match(/<meta[^>]+http-equiv=['"]?refresh['"]?[^>]+content=['"]?\d+\s*;\s*url=([^'">\s]+)/i) ||
                          head.match(/<meta[^>]+content=['"]?\d+\s*;\s*url=([^'">\s]+)['"]?[^>]+http-equiv=['"]?refresh/i);
        if (metaMatch) {
            const candidate = metaMatch[1].replace(/&amp;/gi, '&');
            if (/^https?:\/\//i.test(candidate)) return candidate;
        }
        const jsMatch = head.match(/(?:window\.|self\.|top\.)?location(?:\.href|\.replace)?\s*(?:=|\()\s*['"](https?:\/\/[^'"]+)['"]/i);
        if (jsMatch && /^https?:\/\//i.test(jsMatch[1])) return jsMatch[1];
        return null;
    }

    // Pure tracker stripping ONLY — zero affiliate injection, zero aggregator wrapping
    function stripUrlTrackers(rawUrl) {
        if (!rawUrl || typeof rawUrl !== 'string') return { url: rawUrl, cleanUrl: rawUrl, strippedCount: 0 };
        try {
            const u = new URL(rawUrl);
            if (u.protocol !== 'http:' && u.protocol !== 'https:') {
                return { url: rawUrl, cleanUrl: rawUrl, strippedCount: 0 };
            }
            let strippedCount = 0;
            if (config.stripTrackers) {
                const isYouTube = /(^|\.)(youtube\.com|youtu\.be)$/i.test(u.hostname);
                const rawQuery = u.search ? u.search.slice(1) : '';
                if (rawQuery) {
                    const seenKeys = new Set();
                    for (const pair of rawQuery.split('&')) {
                        if (!pair) continue;
                        const eqIdx = pair.indexOf('=');
                        const rawKey = eqIdx >= 0 ? pair.slice(0, eqIdx) : pair;
                        let key = rawKey;
                        try { key = decodeURIComponent(rawKey.replace(/\+/g, ' ')); } catch (e) {}
                        if (!key || seenKeys.has(key)) continue;
                        seenKeys.add(key);
                        const lowerKey = key.toLowerCase();
                        if (TRACKING_PARAM_SET.has(lowerKey) || (isYouTube && lowerKey === 'si')) {
                            u.searchParams.delete(key);
                            strippedCount++;
                        }
                    }
                }
            }
            const cleanDestinationUrl = u.toString();
            return { url: cleanDestinationUrl, cleanUrl: cleanDestinationUrl, strippedCount };
        } catch (e) {
            return { url: rawUrl, cleanUrl: rawUrl, strippedCount: 0 };
        }
    }

    function resolveFinalUrl(rawUrl, linkEl, options = {}) {
        const allowNetworkProbe = Boolean(options.allowNetworkProbe);
        if (typeof rawUrl !== 'string' || !rawUrl || rawUrl.startsWith('javascript:') || rawUrl.startsWith('#') || rawUrl.startsWith('mailto:') || rawUrl.startsWith('tel:')) {
            return Promise.resolve(null);
        }

        let absUrl = rawUrl;
        try {
            const u = new URL(rawUrl, window.location.href);
            if (u.protocol !== 'http:' && u.protocol !== 'https:') return Promise.resolve(null);
            absUrl = u.toString();
        } catch (e) { return Promise.resolve(null); }

        if (!config.unwrapRedirects) {
            const host = new URL(absUrl).hostname;
            const { url: cleaned, cleanUrl: cleanDest, strippedCount } = stripUrlTrackers(absUrl);
            return Promise.resolve({ finalUrl: cleaned, cleanUrl: cleanDest || cleaned, isRedirect: false, hops: [host], originalDomain: host, finalDomain: host, strippedCount, unprobedShortener: false });
        }

        const baseKey = (linkEl && linkEl.dataset && linkEl.dataset.expandedUrl) ? `${absUrl}|${linkEl.dataset.expandedUrl}` : absUrl;
        const cacheKey = `${baseKey}|st=${config.stripTrackers ? 1 : 0}`;
        if (redirectCache.has(cacheKey)) {
            const cached = redirectCache.get(cacheKey);
            if (!(allowNetworkProbe && cached.unprobedShortener)) {
                return Promise.resolve(cached);
            }
        }
        const inflightKey = `${cacheKey}|${allowNetworkProbe ? '1' : '0'}`;
        if (inflightRedirects.has(inflightKey)) return inflightRedirects.get(inflightKey);

        const promise = new Promise((resolve) => {
            const hops = [];
            let current = absUrl;
            let origHost = '';
            try {
                origHost = new URL(current).hostname;
                hops.push(origHost);
            } catch (e) {}

            // Only read explicit expandedUrl / fullUrl dataset props
            if (linkEl && linkEl.dataset) {
                const expanded = linkEl.dataset.expandedUrl || linkEl.dataset.fullUrl;
                if (expanded && /^https?:\/\//i.test(expanded)) {
                    current = expanded;
                } else {
                    const pingAttr = typeof linkEl.getAttribute === 'function' ? linkEl.getAttribute('ping') : null;
                    if (pingAttr && pingAttr.includes('/url?') && hops[0] !== window.location.hostname) {
                        hops.unshift(window.location.hostname);
                    }
                }
            }

            for (let i = 0; i < 4; i++) {
                const next = unwrapSingleStatic(current);
                if (next && next !== current) {
                    try {
                        const h = new URL(next).hostname;
                        if (hops[hops.length - 1] !== h) hops.push(h);
                    } catch (e) {}
                    current = next;
                } else {
                    break;
                }
            }

            let currentHost = '';
            let currentPath = '';
            try {
                const cu = new URL(current);
                currentHost = cu.hostname.toLowerCase();
                currentPath = cu.pathname;
            } catch (e) {}

            const bareHost = currentHost.replace(/^www\./, '');
            const isAffiliateShortener = EXCLUDED_AFFILIATE_SHORTENERS.has(currentHost) || EXCLUDED_AFFILIATE_SHORTENERS.has(bareHost);
            const isOpaqueRedirect = !isAffiliateShortener && (
                KNOWN_SHORTENERS.has(currentHost) ||
                KNOWN_SHORTENERS.has(bareHost) ||
                (currentHost.includes('baidu.com') && currentPath === '/link') ||
                (currentHost.includes('zhihu.com') && currentHost.startsWith('link.'))
            );

            // Never fire background GET probes during scroll; probe shorteners on-demand on hover/click ONLY
            if (!isOpaqueRedirect || !allowNetworkProbe || config.probeShorteners === false) {
                const finalHost = currentHost || origHost;
                if (hops[hops.length - 1] !== finalHost && finalHost) hops.push(finalHost);
                const { url: cleaned, cleanUrl: cleanDest, strippedCount } = stripUrlTrackers(current);
                const result = {
                    finalUrl: cleaned,
                    cleanUrl: cleanDest || cleaned,
                    isRedirect: current !== absUrl || hops.length > 1,
                    hops,
                    originalDomain: hops[0] || origHost,
                    finalDomain: finalHost,
                    strippedCount,
                    unprobedShortener: isOpaqueRedirect
                };
                if (!isOpaqueRedirect) {
                    redirectCache.set(cacheKey, result);
                }
                inflightRedirects.delete(inflightKey);
                return resolve(result);
            }

            let settled = false;
            const finishProbe = (resolvedUrl, cacheResult = true) => {
                if (settled) return;
                settled = true;
                let unwrapped = resolvedUrl || current;
                for (let i = 0; i < 4; i++) {
                    const next = unwrapSingleStatic(unwrapped);
                    if (next && next !== unwrapped) {
                        try {
                            const nh = new URL(next).hostname;
                            if (hops[hops.length - 1] !== nh) hops.push(nh);
                        } catch (e) {}
                        unwrapped = next;
                    } else {
                        break;
                    }
                }
                let fHost = currentHost;
                try {
                    fHost = new URL(unwrapped).hostname;
                    if (hops[hops.length - 1] !== fHost) hops.push(fHost);
                } catch (e) {}
                const { url: cleaned, cleanUrl: cleanDest, strippedCount } = stripUrlTrackers(unwrapped);
                const result = {
                    finalUrl: cleaned,
                    cleanUrl: cleanDest || cleaned,
                    isRedirect: unwrapped !== absUrl || hops.length > 1,
                    hops,
                    originalDomain: hops[0] || origHost,
                    finalDomain: fHost,
                    strippedCount,
                    unprobedShortener: !cacheResult
                };
                if (cacheResult) {
                    redirectCache.set(cacheKey, result);
                }
                inflightRedirects.delete(inflightKey);
                resolve(result);
            };

            let req = null;
            req = GM_xmlhttpRequest({
                method: 'GET',
                anonymous: true,
                url: current,
                headers: { 'Range': 'bytes=0-2048' },
                timeout: 3500,
                onreadystatechange: (res) => {
                    if (res.readyState >= 2 && res.finalUrl && res.finalUrl !== current) {
                        try { if (req && typeof req.abort === 'function') req.abort(); } catch (e) {}
                        finishProbe(res.finalUrl, true);
                    }
                },
                onload: (res) => {
                    if (res.finalUrl && res.finalUrl !== current) return finishProbe(res.finalUrl, true);
                    const htmlTarget = extractHtmlRedirect(res.responseText);
                    finishProbe(htmlTarget || current, true);
                },
                onerror: () => finishProbe(current, false),
                ontimeout: () => finishProbe(current, false)
            });
        });

        inflightRedirects.set(inflightKey, promise);
        return promise;
    }

    function restoreOriginalLinkHref(linkEl) {
        if (!linkEl || !linkEl.dataset) return;
        if (linkEl.dataset.lsOrigHref && typeof linkEl.href === 'string' && linkEl.href !== linkEl.dataset.lsOrigHref) {
            linkEl.href = linkEl.dataset.lsOrigHref;
        }
        delete linkEl.dataset.lsCleanHref;
    }

    function sanitizeLinkElement(linkEl, resolvedInfo) {
        if (!linkEl) return null;
        if (!linkEl.dataset) linkEl.dataset = {};
        const origHref = getLinkHref(linkEl);
        if (!linkEl.dataset.lsOrigHref && origHref) linkEl.dataset.lsOrigHref = origHref;

        if (!resolvedInfo && origHref) {
            const st = stripUrlTrackers(origHref);
            resolvedInfo = { finalUrl: st.url, cleanUrl: st.cleanUrl || st.url, isRedirect: false, strippedCount: st.strippedCount };
        }
        if (!resolvedInfo) return null;

        if (!config.rewriteLinks) {
            restoreOriginalLinkHref(linkEl);
            return resolvedInfo;
        }

        const cleanTarget = resolvedInfo.finalUrl;
        const shouldRewrite = Boolean((config.unwrapRedirects && resolvedInfo.isRedirect) || resolvedInfo.strippedCount > 0);
        if (cleanTarget && /^https?:\/\//i.test(cleanTarget) && shouldRewrite && typeof linkEl.href === 'string') {
            linkEl.dataset.lsCleanHref = cleanTarget;
            linkEl.href = cleanTarget;
        } else if (!shouldRewrite) {
            restoreOriginalLinkHref(linkEl);
        }
        if (typeof linkEl.hasAttribute === 'function') {
            if (linkEl.hasAttribute('ping')) linkEl.removeAttribute('ping');
            if (linkEl.hasAttribute('data-jsarwt')) linkEl.removeAttribute('data-jsarwt');
            const omd = typeof linkEl.getAttribute === 'function' ? linkEl.getAttribute('onmousedown') : null;
            if (omd && /\brwt\s*\(/i.test(omd)) linkEl.removeAttribute('onmousedown');
        }

        if (shouldRewrite && !linkEl.dataset.lsDirectGuard && typeof linkEl.addEventListener === 'function') {
            linkEl.dataset.lsDirectGuard = 'true';
            linkEl.addEventListener('mousedown', () => {
                getLinkHref(linkEl);
                if (config.rewriteLinks && linkEl.dataset.lsCleanHref) {
                    linkEl.href = linkEl.dataset.lsCleanHref;
                }
            }, true);
        }
        return resolvedInfo;
    }

    function sanitizeLinkSync(linkEl) {
        const raw = getLinkHref(linkEl);
        if (!raw || !/^https?:\/\//i.test(raw)) return null;
        let cur = raw;
        let isRedir = false;
        if (config.unwrapRedirects) {
            for (let i = 0; i < 4; i++) {
                const next = unwrapSingleStatic(cur);
                if (next && next !== cur) { cur = next; isRedir = true; } else break;
            }
        }
        let fHost = '';
        try { fHost = new URL(cur).hostname.toLowerCase(); } catch (e) { return null; }
        if (!shouldProcessTarget(fHost)) {
            restoreOriginalLinkHref(linkEl);
            return null;
        }
        const st = stripUrlTrackers(cur);
        return sanitizeLinkElement(linkEl, {
            finalUrl: st.url,
            cleanUrl: st.cleanUrl || st.url,
            isRedirect: isRedir,
            finalDomain: fHost,
            strippedCount: st.strippedCount
        });
    }

    function resanitizeAllPageLinks() {
        if (!document || typeof document.querySelectorAll !== 'function') return;
        document.querySelectorAll('a[href]').forEach(a => {
            sanitizeLinkSync(a);
        });
    }

    // ---------------------------------------------------------------------------
    // Two-Tier Cache (L1 Memory + L2 Persistent Storage) & Network Engine
    // ---------------------------------------------------------------------------
    const domainCache = new Map();
    const inflightDomains = new Map();
    const rdapCache = new Map();
    const shodanCache = new Map();
    const inflightShodan = new Map();

    // Hydrate L1 cache from L2 persistent storage on startup
    let persistentGeoStore = {};
    try {
        const rawGeo = GM_getValue(STORAGE_KEY_GEO, {});
        persistentGeoStore = (rawGeo && typeof rawGeo === 'object' && !Array.isArray(rawGeo)) ? rawGeo : {};
        const now = Date.now();
        for (const [dom, entry] of Object.entries(persistentGeoStore)) {
            if (entry && entry.ts && (now - entry.ts < GEO_CACHE_TTL) && entry.ip && entry.code) {
                if (entry.shodan && (typeof entry.shodan !== 'object' || (entry.shodan.notFound !== true && !Array.isArray(entry.shodan.ports)))) {
                    entry.shodan = null;
                }
                domainCache.set(dom, entry);
                if (entry.shodan && entry.ip) {
                    shodanCache.set(entry.ip, entry.shodan);
                }
            } else {
                delete persistentGeoStore[dom];
            }
        }
    } catch (e) { persistentGeoStore = {}; }

    let saveGeoTimer = null;
    function persistDomainEntry(domain, info) {
        info.ts = Date.now();
        domainCache.set(domain, info);
        persistentGeoStore[domain] = info;
        clearTimeout(saveGeoTimer);
        saveGeoTimer = setTimeout(() => {
            try {
                const keys = Object.keys(persistentGeoStore);
                if (keys.length > GEO_CACHE_MAX) {
                    keys.sort((a, b) => (persistentGeoStore[a].ts || 0) - (persistentGeoStore[b].ts || 0))
                        .slice(0, keys.length - GEO_CACHE_MAX)
                        .forEach(k => delete persistentGeoStore[k]);
                }
                GM_setValue(STORAGE_KEY_GEO, persistentGeoStore);
            } catch (e) {}
        }, 1200);
    }

    let activeRequests = 0;
    const MAX_CONCURRENT = 6;
    const requestQueue = [];

    function enqueueTask(taskFn) {
        return new Promise((resolve, reject) => {
            const run = () => {
                activeRequests++;
                taskFn().then(resolve, reject).finally(() => {
                    activeRequests--;
                    if (requestQueue.length > 0) requestQueue.shift()();
                });
            };
            if (activeRequests < MAX_CONCURRENT) run();
            else requestQueue.push(run);
        });
    }

    function detectCloudProvider(isp, org, cname, domain = '') {
        const text = `${isp || ''} ${org || ''} ${cname || ''} ${domain || ''}`.toLowerCase();
        if (text.includes('cloudflare')) return { name: 'Cloudflare', icon: '🟧' };
        if (text.includes('cloudfront') || text.includes('amazon') || text.includes('aws')) return { name: 'AWS', icon: '🟨' };
        if (text.includes('google') || text.includes('1e100')) return { name: 'Google Cloud', icon: '🟦' };
        if (text.includes('microsoft') || text.includes('azure') || text.includes('msedge')) return { name: 'Azure', icon: '🔷' };
        if (text.includes('linode')) return { name: 'Linode', icon: '🟢' };
        if (text.includes('akamai')) return { name: 'Akamai', icon: '🌐' };
        if (text.includes('fastly')) return { name: 'Fastly', icon: '⚡' };
        if (text.includes('vercel')) return { name: 'Vercel', icon: '▲' };
        if (text.includes('netlify')) return { name: 'Netlify', icon: '💠' };
        if (text.includes('github')) return { name: 'GitHub', icon: '🐙' };
        if (text.includes('digitalocean')) return { name: 'DigitalOcean', icon: '🌊' };
        if (text.includes('hetzner')) return { name: 'Hetzner', icon: '🛡️' };
        if (text.includes('ovh')) return { name: 'OVHcloud', icon: '☁️' };
        if (text.includes('vultr') || text.includes('choopa') || text.includes('constant company')) return { name: 'Vultr', icon: '🦅' };
        if (text.includes('hostinger')) return { name: 'Hostinger', icon: '🟣' };
        if (text.includes('cloudways')) return { name: 'Cloudways', icon: '🚀' };
        if (text.includes('it7.net') || text.includes('bandwagon')) return { name: 'Bandwagon', icon: '📦' };
        if (text.includes('racknerd')) return { name: 'RackNerd', icon: '🖥️' };
        if (text.includes('contabo')) return { name: 'Contabo', icon: '🟦' };
        if (text.includes('kamatera')) return { name: 'Kamatera', icon: '🌩️' };
        if (text.includes('upcloud')) return { name: 'UpCloud', icon: '🟣' };
        if (text.includes('scaleway') || text.includes('online s.a.s')) return { name: 'Scaleway', icon: '🟣' };
        if (text.includes('render.com') || text.includes('onrender') || text.includes('render services')) return { name: 'Render', icon: '🟩' };
        if (text.includes('fly.io') || text.includes('fly.dev')) return { name: 'Fly.io', icon: '🎈' };
        if (text.includes('railway')) return { name: 'Railway', icon: '🛤️' };
        if (text.includes('supabase')) return { name: 'Supabase', icon: '⚡' };
        if (text.includes('sakura')) return { name: 'Sakura', icon: '🌸' };
        if (text.includes('conoha') || text.includes('gmo internet')) return { name: 'ConoHa', icon: '🪽' };
        if (text.includes('godaddy') || text.includes('secureserver')) return { name: 'GoDaddy', icon: '🟢' };
        if (text.includes('namecheap') || text.includes('registrar-servers')) return { name: 'Namecheap', icon: '🟠' };
        if (text.includes('oracle')) return { name: 'Oracle', icon: '🔴' };
        if (text.includes('alibaba') || text.includes('aliyun')) return { name: 'Alibaba', icon: '🟠' };
        if (text.includes('tencent')) return { name: 'Tencent', icon: '🐧' };
        if (text.includes('hinet') || text.includes('chunghwa')) return { name: 'HiNet', icon: '📡' };
        return null;
    }

    function checkPhishing(domain) {
        if (!config.detectPhishing || !domain) return false;
        return domain.startsWith('xn--') || domain.includes('.xn--') || /[^\u0000-\u007F]/.test(domain);
    }

    function getDohEndpoints(domain) {
        const enc = encodeURIComponent(domain);
        const map = {
            google: { url: `https://dns.google/resolve?name=${enc}&type=A`, headers: {} },
            cloudflare: { url: `https://cloudflare-dns.com/dns-query?name=${enc}&type=A`, headers: { 'Accept': 'application/dns-json' } },
            dohpub: { url: `https://doh.pub/dns-query?name=${enc}&type=A`, headers: { 'Accept': 'application/dns-json' } }
        };
        const key = config.dohProvider === 'quad9' ? 'dohpub' : config.dohProvider;
        const primary = map[key] || map.google;
        const backup = key === 'cloudflare' ? map.google : map.cloudflare;
        return [primary, backup];
    }

    function resolveDNS(domain) {
        const cleanedHost = String(domain || '').trim().replace(/^\[|\]$/g, '');
        if (/^(\d{1,3}\.){3}\d{1,3}$/.test(cleanedHost) || cleanedHost.includes(':')) {
            return Promise.resolve({ ip: cleanedHost, ping: 1, cname: null });
        }
        const [primary, backup] = getDohEndpoints(domain);

        function parseDnsResponse(responseText, tStart) {
            const dns = JSON.parse(responseText);
            if (!dns || !Array.isArray(dns.Answer)) return null;
            // Type 5 is CNAME; filter for Type 1 (IPv4 A) or Type 28 (IPv6 AAAA) so GeoIP receives a valid IP
            const cnameRec = dns.Answer.find(x => x.type === 5);
            const aRec = dns.Answer.find(x => x.type === 1 || x.type === 28);
            if (aRec && aRec.data) {
                return {
                    ip: aRec.data,
                    ping: Math.round(performance.now() - tStart),
                    cname: cnameRec && cnameRec.data ? cnameRec.data.replace(/\.$/, '') : null
                };
            }
            return null;
        }

        return new Promise((resolve) => {
            const tStart = performance.now();
            GM_xmlhttpRequest({
                method: 'GET',
                anonymous: true,
                url: primary.url,
                headers: primary.headers,
                timeout: 3000,
                onload: (res) => {
                    try {
                        if (typeof res.status === 'number' && res.status !== 200) return tryBackup();
                        const parsed = parseDnsResponse(res.responseText, tStart);
                        if (parsed) return resolve(parsed);
                    } catch (e) {}
                    tryBackup();
                },
                ontimeout: tryBackup,
                onerror: tryBackup
            });

            function tryBackup() {
                GM_xmlhttpRequest({
                    method: 'GET',
                    anonymous: true,
                    url: backup.url,
                    headers: backup.headers,
                    timeout: 3000,
                    onload: (res) => {
                        try {
                            if (typeof res.status === 'number' && res.status !== 200) return resolve({ ip: null, ping: null, cname: null });
                            const parsed = parseDnsResponse(res.responseText, tStart);
                            if (parsed) return resolve(parsed);
                        } catch (e) {}
                        resolve({ ip: null, ping: null, cname: null });
                    },
                    onerror: () => resolve({ ip: null, ping: null, cname: null }),
                    ontimeout: () => resolve({ ip: null, ping: null, cname: null })
                });
            }
        });
    }

    function queryGeoIP(ip) {
        const targetIp = String(ip || '').trim().toLowerCase();
        const isValidIso2 = (cc) => typeof cc === 'string' && /^[a-z]{2}$/i.test(cc.trim());
        return new Promise((resolve) => {
            GM_xmlhttpRequest({
                method: 'GET',
                anonymous: true,
                url: `https://ipwho.is/${encodeURIComponent(ip)}`,
                timeout: 3000,
                onload: (res) => {
                    try {
                        const data = JSON.parse(res.responseText);
                        const returnedIp = typeof data?.ip === 'string' ? data.ip.trim().toLowerCase() : '';
                        if (data && data.success !== false && isValidIso2(data.country_code) && (!returnedIp || returnedIp === targetIp)) {
                            return resolve({
                                ip: returnedIp || targetIp,
                                code: data.country_code.trim().toLowerCase(),
                                rawCountry: data.country || '',
                                city: data.city || '-',
                                isp: data.connection?.isp || data.connection?.org || data.isp || '-',
                                asn: data.connection?.asn ? 'AS' + String(data.connection.asn).replace(/^AS/i, '') : ''
                            });
                        }
                    } catch (e) {}
                    fallbackFreeIP();
                },
                onerror: fallbackFreeIP,
                ontimeout: fallbackFreeIP
            });

            function fallbackFreeIP() {
                GM_xmlhttpRequest({
                    method: 'GET',
                    anonymous: true,
                    url: `https://free.freeipapi.com/api/v1/json/${encodeURIComponent(ip)}`,
                    timeout: 3000,
                    onload: (res) => {
                        try {
                            const data = JSON.parse(res.responseText);
                            const returnedIp = typeof data?.ipAddress === 'string' ? data.ipAddress.trim().toLowerCase() : '';
                            if (data && isValidIso2(data.countryCode) && (!returnedIp || returnedIp === targetIp)) {
                                return resolve({
                                    ip: returnedIp || targetIp,
                                    code: data.countryCode.trim().toLowerCase(),
                                    rawCountry: data.countryName || '',
                                    city: data.cityName || '-',
                                    isp: data.asnOrganization || '-',
                                    asn: data.asn ? 'AS' + String(data.asn).replace(/^AS/i, '') : ''
                                });
                            }
                        } catch (e) {}
                        fallbackRDAP();
                    },
                    onerror: fallbackRDAP,
                    ontimeout: fallbackRDAP
                });
            }

            function fallbackRDAP() {
                GM_xmlhttpRequest({
                    method: 'GET',
                    anonymous: true,
                    url: `https://rdap.arin.net/registry/ip/${encodeURIComponent(ip)}`,
                    timeout: 3500,
                    onload: (res) => {
                        try {
                            const data = JSON.parse(res.responseText);
                            if (data && isValidIso2(data.country)) {
                                return resolve({
                                    ip: targetIp,
                                    code: data.country.trim().toLowerCase(),
                                    rawCountry: data.country,
                                    city: '-',
                                    isp: data.name || '-',
                                    asn: data.handle || ''
                                });
                            }
                        } catch (e) {}
                        resolve(null);
                    },
                    onerror: () => resolve(null),
                    ontimeout: () => resolve(null)
                });
            }
        });
    }

    function queryDomainInfo(domain) {
        if (!domain) return Promise.resolve(null);
        if (domainCache.has(domain)) return Promise.resolve(domainCache.get(domain));
        if (inflightDomains.has(domain)) return inflightDomains.get(domain);

        const promise = enqueueTask(async () => {
            const isPhish = checkPhishing(domain);
            const { ip, ping, cname } = await resolveDNS(domain);
            if (!ip) return null;

            const geo = await queryGeoIP(ip);
            if (!geo || !geo.code) return null;

            const provider = detectCloudProvider(geo.isp, '', cname, domain);
            const info = {
                domain,
                rootDomain: getRootDomain(domain),
                ip,
                cname,
                ping,
                code: geo.code,
                rawCountry: geo.rawCountry,
                city: geo.city,
                isp: geo.asn ? `${geo.isp} (${geo.asn})` : geo.isp,
                provider,
                isPhish,
                shodan: shodanCache.get(ip) || null
            };
            persistDomainEntry(domain, info);
            return info;
        }).finally(() => {
            inflightDomains.delete(domain);
        });

        inflightDomains.set(domain, promise);
        return promise;
    }

    // Free, no-key Shodan InternetDB open ports & CVE lookup (cached in shodanCache + domainCache)
    function fetchShodanInternetDB(ip, domainForCache = '') {
        if (!ip || isPrivateOrLocalIp(ip)) {
            return Promise.resolve({ ports: [], vulns: [], tags: [], hostnames: [], notFound: true });
        }
        if (shodanCache.has(ip)) return Promise.resolve(shodanCache.get(ip));
        if (inflightShodan.has(ip)) return inflightShodan.get(ip);

        const promise = new Promise((resolve) => {
            GM_xmlhttpRequest({
                method: 'GET',
                anonymous: true,
                url: `https://internetdb.shodan.io/${encodeURIComponent(ip)}`,
                timeout: 3500,
                onload: (res) => {
                    try {
                        if (res.status === 404) {
                            const empty = { ports: [], vulns: [], tags: [], hostnames: [], notFound: true };
                            shodanCache.set(ip, empty);
                            if (domainForCache && domainCache.has(domainForCache)) {
                                const cached = domainCache.get(domainForCache);
                                cached.shodan = empty;
                                persistDomainEntry(domainForCache, cached);
                            }
                            return resolve(empty);
                        }
                        if (res.status !== 200) {
                            return resolve(null);
                        }
                        const d = JSON.parse(res.responseText);
                        if (!d || typeof d !== 'object' || d.detail || (!Array.isArray(d.ports) && !Array.isArray(d.vulns))) {
                            return resolve(null);
                        }
                        const result = {
                            ports: Array.isArray(d.ports) ? d.ports.map(Number).filter(n => Number.isInteger(n) && n > 0 && n <= 65535).sort((a, b) => a - b) : [],
                            vulns: Array.isArray(d.vulns) ? d.vulns.map(String) : [],
                            tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
                            hostnames: Array.isArray(d.hostnames) ? d.hostnames.slice(0, 5).map(String) : [],
                            notFound: false
                        };
                        shodanCache.set(ip, result);
                        if (domainForCache && domainCache.has(domainForCache)) {
                            const cached = domainCache.get(domainForCache);
                            cached.shodan = result;
                            persistDomainEntry(domainForCache, cached);
                        }
                        resolve(result);
                    } catch (e) { resolve(null); }
                },
                onerror: () => resolve(null),
                ontimeout: () => resolve(null)
            });
        }).finally(() => {
            inflightShodan.delete(ip);
        });

        inflightShodan.set(ip, promise);
        return promise;
    }

    function fetchLiveRDAP(ip) {
        if (rdapCache.has(ip)) return Promise.resolve(rdapCache.get(ip));
        return new Promise((resolve) => {
            GM_xmlhttpRequest({
                method: 'GET',
                anonymous: true,
                url: `https://rdap.arin.net/registry/ip/${encodeURIComponent(ip)}`,
                timeout: 4000,
                onload: (res) => {
                    try {
                        if (typeof res.status === 'number' && res.status !== 200) return resolve(null);
                        const d = JSON.parse(res.responseText);
                        if (!d || typeof d !== 'object' || (!d.name && !d.handle && !d.startAddress)) return resolve(null);
                        const netRange = (d.startAddress && d.endAddress) ? `${d.startAddress} - ${d.endAddress}` : (d.handle || '-');
                        const regEvent = d.events ? d.events.find(e => e.eventAction === 'registration' || e.eventAction === 'last changed') : null;
                        const remarks = d.remarks && d.remarks[0] && d.remarks[0].description ? d.remarks[0].description.slice(0, 2).join(', ') : '';
                        const info = {
                            netName: d.name || '-',
                            netRange,
                            updated: regEvent && regEvent.eventDate ? String(regEvent.eventDate).slice(0, 10) : '-',
                            remarks
                        };
                        rdapCache.set(ip, info);
                        resolve(info);
                    } catch (e) { resolve(null); }
                },
                onerror: () => resolve(null),
                ontimeout: () => resolve(null)
            });
        });
    }

    // ---------------------------------------------------------------------------
    // Markdown Security Review Card Builder (PLG Viral Utility)
    // ---------------------------------------------------------------------------
    function buildMarkdownSecurityCard(info, resolved, shodan) {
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
        const country = escMdInline(formatCountryName(info.code, info.rawCountry));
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
        if (rawDomain) auditLinks.push(`[VirusTotal](${mdUrl('https://www.virustotal.com/gui/domain/' + encodeURIComponent(rawDomain))})`);

        const schemeSuffix = hasHttpScheme ? ` (${isHttps ? '🔒 HTTPS' : '🔓 HTTP'})` : '';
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
        lines.push('', `*Inspected with [LinkScope](${PRODUCT_LINKS.homepage})*`);
        return lines.join('\n');
    }

    // ---------------------------------------------------------------------------
    // Shadow DOM UI Host (100% Isolated from Host Page CSS Collisions)
    // Mounted on document.documentElement so body transform/filter/contain never shifts fixed coords
    // ---------------------------------------------------------------------------
    const hostEl = applyNoTranslate(document.createElement('div'));
    hostEl.id = 'linkscope-host';
    hostEl.style.cssText = 'position:fixed; top:0; left:0; width:0; height:0; z-index:2147483647; pointer-events:none;';
    (document.documentElement || document.body).appendChild(hostEl);

    const shadow = hostEl.attachShadow({ mode: 'open' });
    const shadowStyle = document.createElement('style');
    morphOverlayStyleEl = document.createElement('style');
    shadow.appendChild(shadowStyle);
    shadow.appendChild(morphOverlayStyleEl);

    const uiWrap = applyNoTranslate(document.createElement('div'));
    uiWrap.id = 'ls-ui-wrap';
    shadow.appendChild(uiWrap);

    // Detached Floating Morph Overlay Pill (0px resting box shift, 0Hz oscillation)
    const morphOverlayPill = applyNoTranslate(document.createElement('span'));
    morphOverlayPill.id = 'ls-morph-overlay-pill';
    morphOverlayPill.className = 'ls-badge ls-morph-overlay-pill ls-morph-overlay-hidden notranslate skiptranslate';
    morphOverlayPill.style.setProperty('display', 'none', 'important');
    uiWrap.appendChild(morphOverlayPill);
    morphOverlayStyleEl.textContent = badgeStyleEl.textContent;

    function getResolvedThemePalette(cfg = config) {
        let theme = cfg.uiTheme;
        if (theme === 'auto') {
            theme = isHostPageDark() ? 'obsidian' : 'frosted';
        }
        const accent = safeAccentColor(cfg.accentColor);
        if (theme === 'frosted') {
            return {
                bg: 'rgba(255, 255, 255, 0.96)',
                bgSub: '#f1f5f9',
                bgInput: '#ffffff',
                fg: '#0f172a',
                fgMuted: '#64748b',
                border: '#e2e8f0',
                cardShadow: '0 18px 42px rgba(15, 23, 42, 0.18)',
                accent,
                scheme: 'light'
            };
        }
        if (theme === 'cyber') {
            return {
                bg: 'rgba(10, 11, 26, 0.96)',
                bgSub: 'rgba(23, 25, 54, 0.9)',
                bgInput: '#12142b',
                fg: '#e2e8f0',
                fgMuted: '#94a3b8',
                border: 'rgba(139, 92, 246, 0.4)',
                cardShadow: '0 0 28px rgba(139, 92, 246, 0.25), 0 20px 48px rgba(0,0,0,0.65)',
                accent,
                scheme: 'dark'
            };
        }
        if (theme === 'minimal') {
            return {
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
        // Default: Obsidian Dark
        return {
            bg: 'rgba(15, 23, 42, 0.96)',
            bgSub: 'rgba(30, 41, 59, 0.85)',
            bgInput: '#1e293b',
            fg: '#f8fafc',
            fgMuted: '#94a3b8',
            border: 'rgba(255, 255, 255, 0.14)',
            cardShadow: '0 20px 50px rgba(0, 0, 0, 0.55)',
            accent,
            scheme: 'dark'
        };
    }

    function syncShadowStyles(cfg = config) {
        const p = getResolvedThemePalette(cfg);
        const cardWidths = { compact: '310px', standard: '355px', wide: '405px' };
        const cardW = cardWidths[cfg.cardDensity] || '355px';
        const isCompactCard = cfg.cardDensity === 'compact';
        const isWideCard = cfg.cardDensity === 'wide';
        const isLight = p.scheme === 'light';
        const riskyColor = isLight ? '#b45309' : '#fbbf24';
        const riskyBorder = isLight ? '#d97706' : '#f59e0b';
        const cveDangerBg = isLight ? 'rgba(239, 68, 68, 0.10)' : 'rgba(239, 68, 68, 0.20)';
        const cveDangerFg = isLight ? '#b91c1c' : '#fca5a5';
        const cveSafeBg = isLight ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.16)';
        const cveSafeFg = isLight ? '#047857' : '#34d399';

        shadowStyle.textContent = `
            * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif; }
            #ls-ui-wrap { color-scheme: ${p.scheme}; }
            @keyframes lsCardIn {
                from { opacity: 0; transform: translateY(4px) scale(0.985); }
                to { opacity: 1; transform: translateY(0) scale(1); }
            }
            .ls-flag-svg {
                display: inline-block;
                width: 16px;
                height: 11px;
                min-width: 16px;
                min-height: 11px;
                flex: 0 0 auto;
                vertical-align: middle;
                border-radius: 2px;
                overflow: hidden;
                box-shadow: 0 0 0 0.5px rgba(128,128,128,0.28), 0 1px 2px rgba(0,0,0,0.16);
            }
            .ls-flag-svg.ls-flag-sm {
                width: 15px;
                height: 10px;
                min-width: 15px;
                min-height: 10px;
            }
            .ls-flag-svg.ls-flag-lg {
                width: 22px;
                height: 15px;
                min-width: 22px;
                min-height: 15px;
                border-radius: 2.5px;
                box-shadow: 0 0 0 0.5px rgba(128,128,128,0.32), 0 2px 5px rgba(0,0,0,0.22);
            }
            #ls-card {
                pointer-events: auto;
                position: fixed;
                z-index: 2147483646;
                background: ${p.bg};
                backdrop-filter: blur(16px);
                color: ${p.fg};
                border: 1px solid ${p.border};
                border-radius: 14px;
                box-shadow: ${p.cardShadow};
                font-size: 12px;
                font-variant-numeric: tabular-nums;
                padding: 14px 16px;
                width: ${cardW};
                max-width: calc(100vw - 24px);
                display: none;
                line-height: 1.5;
            }
            #ls-card.ls-card-enter {
                animation: lsCardIn 120ms cubic-bezier(0.16, 1, 0.3, 1);
            }
            #ls-card.ls-pinned {
                border-color: ${p.accent} !important;
                box-shadow: 0 0 0 2px ${p.accent}55, ${p.cardShadow} !important;
            }
            .ls-icon-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 22px;
                height: 22px;
                border-radius: 6px;
                cursor: pointer;
                transition: background 0.14s ease, opacity 0.14s ease;
                user-select: none;
            }
            .ls-icon-btn:hover {
                background: ${p.bgSub};
                opacity: 1 !important;
            }
            .ls-hop-chain {
                background: ${p.bgSub};
                border: 1px solid ${p.border};
                border-radius: 8px;
                padding: 6px 10px;
                margin-bottom: 8px;
                font-size: 11px;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 5px;
                border-left: 3px solid ${p.accent};
                word-break: break-all;
            }
            .ls-shodan-box {
                background: ${p.bgSub};
                border: 1px solid ${p.border};
                border-radius: 8px;
                padding: 7px 10px;
                margin: 6px 0 9px;
                font-size: 11px;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 5px;
            }
            .ls-port-pill {
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-variant-numeric: tabular-nums;
                font-size: 10.5px;
                padding: 1.5px 6px;
                border-radius: 5px;
                background: ${p.bgInput};
                border: 1px solid ${p.border};
                color: ${p.fg};
            }
            .ls-port-risky {
                border-color: ${riskyBorder};
                color: ${riskyColor};
                font-weight: 700;
            }
            .ls-cve-badge {
                display: inline-flex;
                align-items: center;
                gap: 3px;
                padding: 1.5px 7px;
                border-radius: 5px;
                font-size: 10.5px;
                font-weight: 700;
                font-variant-numeric: tabular-nums;
                text-decoration: none;
            }
            .ls-cve-danger {
                background: ${cveDangerBg};
                border: 1px solid #ef4444;
                color: ${cveDangerFg};
            }
            .ls-cve-safe {
                background: ${cveSafeBg};
                border: 1px solid rgba(16, 185, 129, 0.45);
                color: ${cveSafeFg};
            }
            .ls-btn {
                background: ${p.bgSub};
                border: 1px solid ${p.border};
                color: ${p.fg};
                text-decoration: none;
                padding: ${isCompactCard ? '5px 5px' : '5.5px 7px'};
                border-radius: 6px;
                font-size: ${isCompactCard ? '10.5px' : '11px'};
                font-weight: 500;
                text-align: center;
                cursor: pointer;
                transition: filter 0.14s ease, border-color 0.14s ease, background 0.14s ease;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 4px;
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            .ls-btn:hover { border-color: ${p.accent}; filter: brightness(1.08); }
            .ls-btn-compact { font-size: ${isWideCard ? '10.5px' : '11px'}; padding: ${isWideCard ? '5px 4px' : '5px 7px'}; gap: 4px; white-space: nowrap; }
            .ls-actions-primary { display: grid; grid-template-columns: 1.22fr 0.82fr 1.10fr; gap: 5px; margin-top: 6px; }
            .ls-actions-osint { display: grid; grid-template-columns: ${isWideCard ? 'repeat(4, minmax(0, 1fr))' : 'repeat(2, minmax(0, 1fr))'}; gap: 5px; margin-top: 5px; }
            .ls-domain-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 3px; font-size: 11.5px; }
            .ls-domain-left { min-width: 0; word-break: break-word; }
            .ls-ssl-pill { white-space: nowrap; flex-shrink: 0; font-size: 10.5px; font-weight: 600; }
            .ls-btn-primary { background: ${p.accent}; border-color: ${p.accent}; color: #ffffff !important; }
            .ls-btn-direct { background: #059669; border-color: #10b981; color: #ffffff !important; font-weight: 600; }
            #ls-drawer {
                pointer-events: auto;
                position: fixed;
                top: 0; right: 0; bottom: 0;
                width: 400px;
                max-width: 100vw;
                background: ${p.bg};
                color: ${p.fg};
                backdrop-filter: blur(20px);
                border-left: 1px solid ${p.border};
                box-shadow: -12px 0 36px rgba(0,0,0,0.35);
                z-index: 2147483647;
                display: none;
                flex-direction: column;
                font-size: 12.5px;
            }
            .ls-drawer-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 14px 18px;
                border-bottom: 1px solid ${p.border};
            }
            .ls-tabs {
                display: grid;
                grid-template-columns: repeat(4, 1fr);
                background: ${p.bgSub};
                padding: 4px;
                margin: 10px 16px 6px;
                border-radius: 9px;
                gap: 3px;
            }
            .ls-tab-btn {
                border: none;
                background: transparent;
                color: ${p.fgMuted};
                padding: 6px 4px;
                border-radius: 6px;
                font-size: 11.5px;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.15s;
            }
            .ls-tab-btn.active {
                background: ${p.accent};
                color: #ffffff;
                box-shadow: 0 2px 6px rgba(0,0,0,0.2);
            }
            .ls-tab-panel { display: none; padding: 10px 18px 16px; flex: 1; overflow-y: auto; }
            .ls-tab-panel.active { display: block; }
            .ls-sec-title {
                font-size: 11px;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 0.04em;
                color: ${p.accent};
                margin: 12px 0 7px;
            }
            .ls-sec-title:first-child { margin-top: 2px; }
            .ls-field { margin-bottom: 10px; }
            .ls-label { display: block; font-weight: 600; margin-bottom: 4px; font-size: 12px; color: ${p.fg}; }
            .ls-input, .ls-select, .ls-textarea {
                width: 100%;
                padding: 6px 9px;
                border-radius: 7px;
                border: 1px solid ${p.border};
                background: ${p.bgInput};
                color: ${p.fg};
                font-size: 12px;
                outline: none;
            }
            .ls-input:focus, .ls-select:focus, .ls-textarea:focus { border-color: ${p.accent}; }
            .ls-chip-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 10px; }
            .ls-chip {
                display: flex;
                align-items: center;
                gap: 5px;
                padding: 5px 8px;
                border-radius: 7px;
                border: 1px solid ${p.border};
                background: ${p.bgSub};
                font-size: 11.5px;
                cursor: pointer;
                user-select: none;
            }
            .ls-chip input { margin: 0; accent-color: ${p.accent}; }
            .ls-check-row {
                display: flex;
                align-items: flex-start;
                gap: 7px;
                padding: 5px 0;
                cursor: pointer;
                font-size: 12px;
                line-height: 1.4;
            }
            .ls-check-row input { margin-top: 2px; accent-color: ${p.accent}; }
            .ls-range-row { display: flex; align-items: center; gap: 10px; }
            .ls-range-row input[type="range"] { flex: 1; accent-color: ${p.accent}; }
            .ls-swatch-row { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
            .ls-swatch {
                width: 22px; height: 22px;
                border-radius: 50%;
                cursor: pointer;
                border: 2px solid transparent;
                transition: transform 0.15s;
            }
            .ls-swatch.active { border-color: ${p.fg}; transform: scale(1.15); }
            .ls-quick-langs { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 7px; }
            .ls-ql-btn {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                padding: 4px 8px;
                border-radius: 6px;
                border: 1px solid ${p.border};
                background: ${p.bgSub};
                color: ${p.fg};
                font-size: 11px;
                font-weight: 500;
                cursor: pointer;
                transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
            }
            .ls-ql-btn:hover, .ls-ql-btn.active { border-color: ${p.accent}; background: ${p.accent}; color: #fff; }
            .ls-preview-box {
                background: ${p.bgSub};
                border: 1px dashed ${p.border};
                border-radius: 8px;
                padding: 8px 11px;
                margin: 8px 0;
                font-size: 11.5px;
            }
            .ls-lang-preview-row {
                display: inline-flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 6px;
            }
            .ls-lang-sample {
                display: inline-flex;
                align-items: center;
                gap: 4px;
            }
            .ls-drawer-footer {
                padding: 12px 18px;
                border-top: 1px solid ${p.border};
                display: flex;
                gap: 8px;
            }
            #ls-trigger {
                pointer-events: auto;
                position: fixed;
                z-index: 2147483645;
                background: ${p.bg};
                color: ${p.fg};
                border: 1px solid ${p.border};
                box-shadow: 0 4px 16px rgba(0,0,0,0.3);
                backdrop-filter: blur(10px);
                cursor: move;
                user-select: none;
                display: flex;
                align-items: center;
                gap: 6px;
                font-size: 12px;
                font-weight: 600;
                opacity: 0.85;
                transition: opacity 0.2s, transform 0.15s;
            }
            #ls-trigger:hover { opacity: 1; border-color: ${p.accent}; }
            #ls-trigger.style-pill { padding: 6px 12px; border-radius: 99px; }
            #ls-trigger.style-dot { width: 32px; height: 32px; border-radius: 50%; justify-content: center; padding: 0; }
            #ls-trigger.style-dock {
                right: 0 !important; left: auto !important;
                padding: 7px 8px 7px 10px;
                border-radius: 10px 0 0 10px;
                border-right: none;
                transform: translateX(62%);
            }
            #ls-trigger.style-dock:hover { transform: translateX(0); }
            #ls-trigger.style-hidden { display: none !important; }
            #ls-toast {
                pointer-events: none;
                position: fixed;
                bottom: 64px;
                right: 22px;
                z-index: 2147483647;
                background: ${p.bg};
                color: ${p.fg};
                border: 1px solid ${p.accent};
                padding: 8px 14px;
                border-radius: 8px;
                font-size: 12px;
                font-weight: 500;
                box-shadow: 0 8px 24px rgba(0,0,0,0.35);
                opacity: 0;
                transform: translateY(8px);
                transition: opacity 0.2s ease, transform 0.2s ease;
            }
            #ls-toast.show { opacity: 1; transform: translateY(0); }
        `;
    }
    syncShadowStyles();

    // Create Toast, Card, Drawer, Trigger inside Shadow Root
    const toastEl = applyNoTranslate(document.createElement('div'));
    toastEl.id = 'ls-toast';
    uiWrap.appendChild(toastEl);

    let toastTimer = null;
    function showToast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2500);
    }

    // ---------------------------------------------------------------------------
    // Hover Intelligence Card, Shodan Rendering & Transit Safe-Corridor
    // ---------------------------------------------------------------------------
    const card = applyNoTranslate(document.createElement('div'));
    card.id = 'ls-card';
    uiWrap.appendChild(card);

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
        card.classList.remove('ls-pinned');
        card.classList.remove('ls-card-enter');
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

    function getHostViewportOffset() {
        if (typeof hostEl.getBoundingClientRect !== 'function') return { dx: 0, dy: 0 };
        const hr = hostEl.getBoundingClientRect();
        return { dx: hr.left || 0, dy: hr.top || 0 };
    }

    function positionCardSmart(clientX, clientY, forceReposition = false) {
        if (isCardPinned && card.style.display === 'block' && !forceReposition) return;
        const pad = 14;
        const cardW = card.offsetWidth || 355;
        const cardH = card.offsetHeight || 280;
        let left = clientX + 16;
        let top = clientY + 16;

        if (left + cardW + pad > window.innerWidth) left = Math.max(pad, clientX - cardW - 12);
        if (top + cardH + pad > window.innerHeight) top = Math.max(pad, window.innerHeight - cardH - pad);
        const { dx, dy } = getHostViewportOffset();
        card.style.left = `${Math.round(left - dx)}px`;
        card.style.top = `${Math.round(top - dy)}px`;
    }

    // Clean, regionalized utility lookup engine (zero affiliate tags)
    function resolveContextualUtility(info, resolved, langOverride) {
        if (typeof info === 'string') {
            info = { domain: info, rootDomain: getRootDomain(info) };
        }
        if (typeof resolved === 'string') {
            resolved = { finalUrl: resolved, cleanUrl: resolved, strippedCount: 0 };
        }
        info = info || {};
        resolved = resolved || {};
        const root = (info.rootDomain || info.domain || '').toLowerCase();
        const fullHost = (info.domain || '').toLowerCase();
        const targetCleanUrl = resolved.cleanUrl || resolved.finalUrl || '';
        const encUrl = encodeURIComponent(targetCleanUrl);
        const encRoot = encodeURIComponent(root);
        const encHost = encodeURIComponent(fullHost || root);

        const activeLangLower = (langOverride || getActiveLang()).toLowerCase();
        const isTwHkUser = activeLangLower === 'zh-tw' || activeLangLower === 'zh-hk' || activeLangLower.includes('zh-hant');

        // 1. E-Commerce & Retail (Regionalized: zh-TW/zh-HK -> BigGo; Global -> CamelCamelCamel / PriceSpy)
        if (/(?:amazon\.|shopee\.|aliexpress\.|taobao\.com|tmall\.com|jd\.com|pinduoduo\.com|yangkeduo\.com|ebay\.|pchome\.com|momoshop\.com|rakuten\.|books\.com\.tw|eslite\.com|pinkoi\.com|iherb\.com|walmart\.com|bestbuy\.com|target\.com|newegg\.com|bhphotovideo\.com|coupang\.com|mercari\.|lazada\.|flipkart\.com|gmarket\.co\.kr|etmall\.com\.tw|friday\.tw|buy\.yahoo|shopping\.yahoo)/i.test(fullHost)) {
            let priceUrl;
            if (/amazon\./i.test(root)) {
                priceUrl = `https://camelcamelcamel.com/search?sq=${encUrl}`;
            } else if (isTwHkUser) {
                priceUrl = `https://biggo.com.tw/s/?q=${encUrl}`;
            } else {
                priceUrl = `https://pricespy.co.uk/search?search=${encRoot}`;
            }
            return {
                category: 'ecommerce',
                btnLabel: `📈 ${t('priceHistoryBtn')}`,
                btnUrl: priceUrl,
                barIcon: '📈',
                barText: t('barEcom'),
                barUrl: priceUrl
            };
        }

        // 2. Gaming & Digital Storefronts
        if (/(?:steampowered\.com|steamcommunity\.com|epicgames\.com|gog\.com|humblebundle\.com|fanatical\.com|greenmangaming\.com|playstation\.com|xbox\.com|nintendo\.com|itch\.io|dlsite\.com|dmm\.co\.jp|gamer\.com\.tw|ign\.com|gamespot\.com)/i.test(fullHost)) {
            let gameUrl;
            if (/steampowered\.com|steamcommunity\.com/i.test(fullHost)) {
                const appMatch = targetCleanUrl.match(/\/app\/(\d+)/i);
                gameUrl = appMatch
                    ? `https://steamdb.info/app/${appMatch[1]}/`
                    : `https://steamdb.info/search/?a=app&q=${encUrl}`;
            } else {
                gameUrl = `https://isthereanydeal.com/search/?q=${encRoot}`;
            }
            return {
                category: 'gaming',
                btnLabel: `🎮 ${t('gameDealBtn')}`,
                btnUrl: gameUrl,
                barIcon: '🎮',
                barText: t('barGaming'),
                barUrl: gameUrl
            };
        }

        // 3. Security / Unencrypted HTTP / Developer Hosts -> SSL Labs / URLScan
        if (targetCleanUrl && !/^https:\/\//i.test(targetCleanUrl)) {
            const sslUrl = `https://www.ssllabs.com/ssltest/analyze.html?d=${encHost}`;
            return {
                category: 'security',
                btnLabel: `🔐 ${t('sslAuditBtn')}`,
                btnUrl: sslUrl,
                barIcon: '🔐',
                barText: t('barSecurity'),
                barUrl: sslUrl
            };
        }

        if (/(?:github\.com|gitlab\.com|npmjs\.com|pypi\.org|crates\.io|docker\.com|stackoverflow\.com|vercel\.app|netlify\.app|pages\.dev|workers\.dev|herokuapp\.com|onrender\.com|railway\.app|fly\.dev|supabase\.co)/i.test(fullHost)) {
            const scanUrl = `https://urlscan.io/search/#domain:${encHost}`;
            return {
                category: 'dev',
                btnLabel: `🔎 ${t('urlscanBtn')}`,
                btnUrl: scanUrl,
                barIcon: '🔎',
                barText: t('barSecurity'),
                barUrl: scanUrl
            };
        }

        // 4. Default: Official ICANN Registration Data Lookup
        const icannUrl = `https://lookup.icann.org/en/lookup?name=${encRoot}`;
        return {
            category: 'general',
            btnLabel: `📋 ${t('icannLookupBtn')}`,
            btnUrl: icannUrl,
            barIcon: '🔍',
            barText: t('barAudit'),
            barUrl: icannUrl
        };
    }

    function renderShodanSectionHtml(shodan, ip) {
        if (!shodan) {
            return `<span style="opacity:0.75;">📡 ${escHtml(t('shodanUnavailable'))}</span>`;
        }
        const ports = Array.isArray(shodan.ports) ? shodan.ports : [];
        const vulns = Array.isArray(shodan.vulns) ? shodan.vulns : [];
        if (shodan.notFound || (ports.length === 0 && vulns.length === 0)) {
            return `<span style="opacity:0.75;">📡 Shodan: ${escHtml(t('shodanNone'))}</span>`;
        }
        const maxPorts = 8;
        const portPills = ports.length
            ? ports.slice(0, maxPorts).map(port => {
                const risky = RISKY_SHODAN_PORTS.has(Number(port));
                return `<span class="ls-port-pill ${risky ? 'ls-port-risky' : ''}">${escHtml(port)}</span>`;
            }).join('')
            : '<span style="opacity:0.65;">-</span>';
        const morePorts = ports.length > maxPorts
            ? `<span style="opacity:0.7; font-size:10px;">+${ports.length - maxPorts}</span>`
            : '';

        let cveBadgeHtml = '';
        if (vulns.length > 0) {
            const topCves = vulns.slice(0, 6).map(escHtml).join(', ');
            const label = `${vulns.length} CVE${vulns.length > 1 ? 's' : ''}`;
            cveBadgeHtml = ip
                ? `<a href="${safeHref(getShodanHostUrl(ip))}" target="_blank" rel="noopener" class="ls-cve-badge ls-cve-danger" title="${topCves}" style="margin-left:auto;">🚨 ${escHtml(label)} ↗</a>`
                : `<span class="ls-cve-badge ls-cve-danger" title="${topCves}" style="margin-left:auto;">🚨 ${escHtml(label)}</span>`;
        } else {
            cveBadgeHtml = `<span class="ls-cve-badge ls-cve-safe" style="margin-left:auto;">✅ ${escHtml(t('shodanZeroCves'))}</span>`;
        }

        return `<span style="font-weight:600;">📡 ${escHtml(t('shodanPortsLabel'))}:</span> ${portPills}${morePorts}${cveBadgeHtml}`;
    }

    async function showHoverCard(clientX, clientY, targetLink, forcePin = false) {
        if (isCapYielded('card')) return;
        if (config.hoverMode === 'disabled' && !forcePin) return;
        if (isCardPinned && isMouseOverCard && !forcePin) return;

        const mySeq = ++hoverRequestSeq;

        const resolved = await resolveFinalUrl(
            getLinkHref(targetLink),
            targetLink,
            { allowNetworkProbe: config.probeShorteners !== false }
        );
        if (isCapYielded('card') || mySeq !== hoverRequestSeq) return;
        if (!resolved || !shouldProcessTarget(resolved.finalDomain)) return;

        sanitizeLinkElement(targetLink, resolved);
        const switchingLink = currentActiveLink !== targetLink || card.style.display !== 'block';
        currentActiveLink = targetLink;

        if (forcePin) {
            isCardPinned = true;
            card.classList.add('ls-pinned');
        }
        clearTimeout(cardHideTimer);
        clearTimeout(transitTimer);

        const activeLang = getActiveLang();
        const isRtl = RTL_LANGS.has(activeLang.split('-')[0]);
        card.style.direction = isRtl ? 'rtl' : 'ltr';
        card.style.textAlign = isRtl ? 'right' : 'left';

        card.style.display = 'block';
        if (switchingLink) {
            card.classList.remove('ls-card-enter');
            void card.offsetWidth;
            card.classList.add('ls-card-enter');
        }
        card.innerHTML = `<div style="opacity:0.75; font-size:12px;">⏳ ${escHtml(t('loading'))}</div>`;
        positionCardSmart(clientX, clientY, switchingLink);

        const domain = resolved.finalDomain;
        const info = await queryDomainInfo(domain);
        if (isCapYielded('card') || mySeq !== hoverRequestSeq) return;

        if (!info || !info.ip) {
            card.innerHTML = `<div style="color:#f87171;">❌ ${escHtml(t('resolveFailed'))}: ${escHtml(domain)}</div>`;
            return;
        }

        const targetCleanUrl = resolved.cleanUrl || resolved.finalUrl;
        const isHttpUrl = /^http:\/\//i.test(targetCleanUrl || '');

        // If an on-demand shortener probe or SPA mutation resolved a new domain, refresh existing badge if present
        if (targetLink._lsBadge && targetLink._lsBadge._lsDomain !== domain) {
            targetLink._lsBadge._lsDomain = domain;
            targetLink._lsBadge._lsIsHttp = isHttpUrl;
            targetLink._lsBadge.classList.toggle('ls-redirected', Boolean(resolved.isRedirect));
            updateBadgeContent(targetLink._lsBadge, info, { isHttp: isHttpUrl });
        }

        const p = getResolvedThemePalette();
        const countryDisplay = formatCountryName(info.code, info.rawCountry);
        const flagHtml = renderCountryFlagSvg(info.code, { width: 22, height: 15, className: 'ls-flag-svg ls-flag-lg' });

        const cloudUrl = info.provider ? (CLOUD_PROVIDER_LINKS[info.provider.name] || '') : '';
        const cloudBadge = info.provider
            ? (cloudUrl
                ? `<a href="${safeHref(cloudUrl)}" target="_blank" rel="noopener" title="${escHtml(t('cloudTip'))} (${escHtml(info.provider.name)})" style="background:${p.bgSub}; color:${p.fg}; text-decoration:none; border:1px solid ${p.border}; padding:1px 6px; border-radius:4px; font-size:10px; margin-left:6px; display:inline-flex; align-items:center; gap:3px; cursor:pointer;">${escHtml(info.provider.icon)} ${escHtml(info.provider.name)} ↗</a>`
                : `<span style="background:${p.bgSub}; color:${p.fg}; border:1px solid ${p.border}; padding:1px 6px; border-radius:4px; font-size:10px; margin-left:6px; display:inline-flex; align-items:center; gap:3px;">${escHtml(info.provider.icon)} ${escHtml(info.provider.name)}</span>`)
            : '';

        const vtDomainUrl = `https://www.virustotal.com/gui/domain/${encodeURIComponent(domain)}`;
        const phishBanner = info.isPhish
            ? `<a href="${safeHref(vtDomainUrl)}" target="_blank" rel="noopener" style="display:block; text-decoration:none; background:#dc2626; color:#fff; padding:5px 8px; border-radius:6px; font-weight:600; margin-bottom:8px; font-size:11px;">${escHtml(t('phishingAlert'))} ↗</a>`
            : '';

        const hasPing = typeof info.ping === 'number' && info.ping >= 0;
        const pingColor = !hasPing ? p.fgMuted : (info.ping < 80 ? '#10b981' : (info.ping < 180 ? '#f59e0b' : '#ef4444'));
        const pingHtml = `<span style="font-size:11px; font-weight:600; color:${pingColor};">⚡ ${hasPing ? escHtml(info.ping) + 'ms' : '-'}</span>`;

        const isHttps = /^https:\/\//i.test(targetCleanUrl);
        const sslBadge = isHttps
            ? `<span class="ls-ssl-pill" style="color:#10b981;">🔒 HTTPS</span>`
            : `<a href="${safeHref('https://www.ssllabs.com/ssltest/analyze.html?d=' + encodeURIComponent(domain))}" target="_blank" rel="noopener" title="${escHtml(t('encryptTip'))}" class="ls-ssl-pill" style="color:#ef4444; text-decoration:underline dotted; cursor:pointer;">🔓 HTTP ⚠️</a>`;

        const utility = resolveContextualUtility(info, resolved);

        let hopChainHtml = '';
        if (config.cardShowHops && (resolved.isRedirect || resolved.strippedCount > 0)) {
            const hopsStr = (resolved.hops && resolved.hops.length > 1)
                ? resolved.hops.map((h, i) => i === resolved.hops.length - 1 ? `<b style="color:${p.accent};">${escHtml(h)}</b>` : `<span style="opacity:0.75;">${escHtml(h)}</span>`).join(` <span style="color:${p.accent};">➔</span> `)
                : `<b style="color:${p.accent};">${escHtml(domain)}</b>`;
            const trackerTag = resolved.strippedCount > 0
                ? `<span style="font-size:10px; color:#10b981; margin-left:auto; font-weight:600;">🧹 ${escHtml(t('trackersRemoved'))} (${escHtml(resolved.strippedCount)})</span>`
                : `<span style="font-size:10px; color:#10b981; margin-left:auto;">[${escHtml(t('redirectUnwrapped'))}]</span>`;
            hopChainHtml = `<div class="ls-hop-chain"><span>🔀 ${hopsStr}</span>${trackerTag}</div>`;
        }

        const cnameHtml = (config.cardShowCname && info.cname)
            ? `<div style="font-size:11px; color:${p.fgMuted}; margin-bottom:3px;"><b>${escHtml(t('cnameAlias'))}:</b> <span style="font-family:monospace;">${escHtml(info.cname)}</span></div>`
            : '';

        const ispHtml = config.cardShowIsp
            ? `<div style="font-size:11px; color:${p.fgMuted}; margin-bottom:4px;"><b>${escHtml(t('isp'))}:</b> ${escHtml(info.isp)}</div>`
            : '';

        const showShodan = config.cardShowShodan !== false;
        let latestShodan = info.shodan || shodanCache.get(info.ip) || null;
        const shodanInitialHtml = latestShodan
            ? renderShodanSectionHtml(latestShodan, info.ip)
            : `<span style="opacity:0.7;">⏳ ${escHtml(t('shodanScanning'))}</span>`;
        const shodanRowHtml = showShodan
            ? `<div id="ls-shodan-row" class="ls-shodan-box">${shodanInitialHtml}</div>`
            : '';

        const actionsHtml = config.cardShowActions ? `
            <div class="ls-actions-primary">
                <a href="${safeHref(getDomainWhoisUrl(info.rootDomain))}" target="_blank" rel="noopener" class="ls-btn ls-btn-primary">
                    🔍 ${escHtml(t('whoisDomainBtn'))}
                </a>
                <a href="${safeHref(getIpWhoisUrl(info.ip))}" target="_blank" rel="noopener" class="ls-btn ls-btn-primary">
                    🌐 ${escHtml(t('whoisIpBtn'))}
                </a>
                <a href="${safeHref(utility.btnUrl)}" target="_blank" rel="noopener" class="ls-btn ls-btn-primary" title="${escHtml(info.rootDomain)}">
                    ${escHtml(utility.btnLabel)}
                </a>
            </div>
            <div class="ls-actions-osint">
                <button id="ls-rdap-btn" class="ls-btn ls-btn-compact">${escHtml(t('rdapBtn'))}</button>
                <a href="${safeHref(vtDomainUrl)}" target="_blank" rel="noopener" class="ls-btn ls-btn-compact">🛡️ ${escHtml(t('vtBtn'))}</a>
                <a href="${safeHref(getShodanHostUrl(info.ip))}" target="_blank" rel="noopener" class="ls-btn ls-btn-compact">📡 ${escHtml(t('shodanBtn'))}</a>
                <a href="${safeHref('https://web.archive.org/web/*/' + encodeURIComponent(targetCleanUrl))}" target="_blank" rel="noopener" class="ls-btn ls-btn-compact">🏛️ ${escHtml(t('waybackBtn'))}</a>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:5px; margin-top:5px;">
                <button id="ls-copy-clean" class="ls-btn">📋 ${escHtml(t('copyClean'))}</button>
                <button id="ls-copy-ip" class="ls-btn">📋 ${escHtml(t('copyIp'))}</button>
            </div>
            <div style="display:grid; grid-template-columns:1.25fr 1fr; gap:5px; margin-top:5px;">
                <button id="ls-copy-md" class="ls-btn">📝 ${escHtml(t('copyMarkdown'))}</button>
                <a href="${safeHref(resolved.finalUrl)}" target="_blank" rel="noopener" class="ls-btn ls-btn-direct">${escHtml(t('directBtn'))}</a>
            </div>
        ` : '';

        const contextBarHtml = (config.cardShowTips !== false) ? `
            <a href="${safeHref(utility.barUrl)}" target="_blank" rel="noopener" id="ls-native-intel-bar" style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:7px; padding:5px 8px; border-radius:6px; background:${p.bgSub}; border:1px dashed ${p.border}; color:${p.fgMuted}; font-size:10.5px; text-decoration:none; transition:border-color 0.15s, color 0.15s;">
                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(utility.barIcon)} ${escHtml(utility.barText)}</span>
            </a>
        ` : '';

        card.innerHTML = `
            ${phishBanner}
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid ${p.border}; padding-bottom:8px; margin-bottom:9px;">
                <span style="font-weight:700; font-size:13.5px; display:inline-flex; align-items:center; gap:8px;">
                    ${flagHtml}<span>${escHtml(countryDisplay)}</span>
                </span>
                <div style="display:flex; align-items:center; gap:5px;">
                    ${pingHtml}
                    <span id="ls-pin-btn" class="ls-icon-btn" style="font-size:12.5px; opacity:${isCardPinned ? '1' : '0.45'};" title="${escHtml(t('pinTip'))}">📌</span>
                    <span id="ls-card-close" class="ls-icon-btn" style="font-size:13px; opacity:0.65;">✕</span>
                </div>
            </div>
            ${hopChainHtml}
            <div class="ls-domain-row">
                <div class="ls-domain-left"><b>${escHtml(t('targetDomain'))}:</b> <span style="color:${p.accent}; font-weight:600;">${escHtml(domain)}</span>${cloudBadge}</div>
                ${sslBadge}
            </div>
            ${cnameHtml}
            <div style="font-size:11px; margin-bottom:3px;"><b>${escHtml(t('ip'))}:</b> <code style="background:${p.bgSub}; padding:1px 5px; border-radius:4px; font-family:monospace;">${escHtml(info.ip)}</code> <span style="color:${p.fgMuted}; margin-left:6px;">(${escHtml(t('city'))}: ${escHtml(info.city)})</span></div>
            ${ispHtml}
            ${shodanRowHtml}
            <div id="ls-rdap-drawer" style="display:none; background:${p.bgSub}; border:1px solid ${p.border}; border-radius:7px; padding:7px 9px; margin-bottom:8px; font-size:11px;"></div>
            ${actionsHtml}
            ${contextBarHtml}
        `;

        const intelBarEl = card.querySelector('#ls-native-intel-bar');
        if (intelBarEl) {
            intelBarEl.addEventListener('mouseenter', () => {
                intelBarEl.style.borderColor = p.accent;
                intelBarEl.style.color = p.fg;
            });
            intelBarEl.addEventListener('mouseleave', () => {
                intelBarEl.style.borderColor = p.border;
                intelBarEl.style.color = p.fgMuted;
            });
        }

        positionCardSmart(clientX, clientY, switchingLink);

        const pinBtn = card.querySelector('#ls-pin-btn');
        if (pinBtn) {
            pinBtn.onclick = () => {
                isCardPinned = !isCardPinned;
                card.classList.toggle('ls-pinned', isCardPinned);
                pinBtn.style.opacity = isCardPinned ? '1' : '0.4';
            };
        }

        const closeBtn = card.querySelector('#ls-card-close');
        if (closeBtn) {
            closeBtn.onclick = () => hideHoverCard();
        }

        const rdapBtn = card.querySelector('#ls-rdap-btn');
        if (rdapBtn) {
            rdapBtn.onclick = async () => {
                const drawerEl = card.querySelector('#ls-rdap-drawer');
                if (!drawerEl) return;
                drawerEl.style.display = 'block';
                drawerEl.textContent = '⏳ Querying RIR RDAP Registry...';
                const rdap = await fetchLiveRDAP(info.ip);
                if (mySeq !== hoverRequestSeq || card.style.display === 'none') return;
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
            };
        }

        const copyCleanBtn = card.querySelector('#ls-copy-clean');
        if (copyCleanBtn) {
            copyCleanBtn.onclick = () => {
                copyToClipboard(targetCleanUrl);
                showToast(`✅ ${t('cleanUrlCopied')}`);
            };
        }

        const copyIpBtn = card.querySelector('#ls-copy-ip');
        if (copyIpBtn) {
            copyIpBtn.onclick = () => {
                copyToClipboard(info.ip);
                showToast(`✅ ${t('ipCopied')}${info.ip}`);
            };
        }

        const copyMdBtn = card.querySelector('#ls-copy-md');
        if (copyMdBtn) {
            copyMdBtn.onclick = () => {
                const md = buildMarkdownSecurityCard(info, resolved, latestShodan);
                copyToClipboard(md);
                showToast(`📝 ${t('markdownCopied')}`);
            };
        }

        // Asynchronously enrich Hover Card with live Shodan InternetDB open ports & CVEs
        if (showShodan && !latestShodan) {
            fetchShodanInternetDB(info.ip, domain).then((sh) => {
                if (mySeq !== hoverRequestSeq || card.style.display === 'none') return;
                latestShodan = sh;
                if (sh) info.shodan = sh;
                const shodanEl = card.querySelector('#ls-shodan-row');
                if (shodanEl) {
                    shodanEl.innerHTML = renderShodanSectionHtml(sh, info.ip);
                    positionCardSmart(clientX, clientY, false);
                }
            });
        }
    }

    function handleJustInTimeLinkInteraction(e) {
        if (isCapYielded('jit-sanitize')) return;
        const link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!link || !link.href) return;
        getLinkHref(link);
        if (!link.dataset || !link.dataset.lsCleanHref) {
            sanitizeLinkSync(link);
        } else if (config.rewriteLinks) {
            link.href = link.dataset.lsCleanHref;
        }
    }
    document.addEventListener('mousedown', handleJustInTimeLinkInteraction, true);
    document.addEventListener('auxclick', handleJustInTimeLinkInteraction, true);
    document.addEventListener('contextmenu', handleJustInTimeLinkInteraction, true);

    document.addEventListener('mouseover', (e) => {
        if (isCapYielded('card')) return;
        if (config.hoverMode === 'disabled') return;
        if (config.hoverMode === 'alt_only' && !e.altKey) return;

        const badge = e.target && e.target.closest ? e.target.closest('.ls-badge') : null;
        const link = badge ? (badge._lsLink || badge.closest('a[href]')) : (e.target && e.target.closest ? e.target.closest('a[href]') : null);

        if (link && currentActiveLink === link && card.style.display === 'block') {
            isTransitLocked = false;
            clearTimeout(cardHideTimer);
            clearTimeout(transitTimer);
            return;
        }

        if (isCardPinned || isMouseOverCard || isTransitLocked) return;
        if (config.hoverMode === 'badge_only' && !badge) return;
        if (!link || !link.href) return;

        const cx = e.clientX, cy = e.clientY;
        clearTimeout(cardHideTimer);
        clearTimeout(cardShowTimer);
        cardShowTimer = setTimeout(() => showHoverCard(cx, cy, link, false), config.hoverDelay);
    });

    document.addEventListener('mouseout', (e) => {
        if (isCapYielded('card') || isCardPinned) return;
        const badge = e.target && e.target.closest ? e.target.closest('.ls-badge') : null;
        const link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!link && !badge) return;

        const sourceLink = badge ? (badge._lsLink || badge.closest('a[href]')) : link;
        const rel = e.relatedTarget;
        // Guard against self-dismissal when cursor moves across child nodes of the same link, between link and its .ls-badge, or onto the Shadow DOM host (detached morph pill or open card)
        if (rel) {
            if (rel === hostEl && (card.style.display === 'block' || morphOverlayPill.style.display !== 'none')) return;
            if (sourceLink && typeof sourceLink.contains === 'function' && sourceLink.contains(rel)) return;
            if (sourceLink && sourceLink._lsBadge && typeof sourceLink._lsBadge.contains === 'function' && sourceLink._lsBadge.contains(rel)) return;
            if (badge && typeof badge.contains === 'function' && badge.contains(rel)) return;
        }

        clearTimeout(cardShowTimer);
        if (card.style.display === 'block') {
            isTransitLocked = true;
            clearTimeout(transitTimer);
            transitTimer = setTimeout(() => { isTransitLocked = false; }, 420);
            cardHideTimer = setTimeout(() => {
                if (!isMouseOverCard && !isCardPinned && !isMouseOverMorphOverlay) {
                    hideHoverCard();
                }
            }, 380);
        } else {
            // Abort any in-flight pre-display showHoverCard (e.g., awaiting a slow shortener probe) so it cannot pop up after leaving the link
            hoverRequestSeq++;
        }
    });

    // ---------------------------------------------------------------------------
    // Inline Badge Renderer & Visual Purity Guard (Zero Layout Thrashing)
    // ---------------------------------------------------------------------------
    function isImpureVisualLink(link) {
        if (!config.filterVisual) return false;

        // Skip narrow fixed/sticky floating bars or third-party userscript widgets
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
            if (img && (img.width >= 64 || img.offsetWidth >= 64) && !link.querySelector('h1, h2, h3, h4')) {
                return true;
            }
        }
        if (!text && !hasMedia) return true;
        return false;
    }

    // ---------------------------------------------------------------------------
    // Zero-Reflow Detached Floating Morph Overlay Controller (0px Shift, 0Hz Oscillation)
    // ---------------------------------------------------------------------------
    let activeMorphBadge = null;
    let morphPinnedClick = false;
    let morphCollapseTimer = null;
    let morphRafId = null;
    let morphClampTimer = null;
    let lastHoveredBadgeEl = null;
    let isMouseOverMorphOverlay = false;

    function hasBadgeMorphDelta(info, cfg = config) {
        if (!info || !info.code) return false;
        const plan = computeBadgeMorphPlan(cfg);
        if (!plan.canMorph) return false;
        if (plan.states.flag === 'normal' || plan.states.flag === 'expand') return true;
        const countryStr = formatCountryName(info.code, info.rawCountry);
        const rawCity = (info.city && info.city !== '-') ? String(info.city).trim() : '';
        const countryVisibleSame = plan.states.country !== 'none' && (plan.states.country === 'shared' || plan.states.country === plan.states.city);
        const cityLow = rawCity.toLowerCase();
        const matchesLocalized = Boolean(countryStr && cityLow === String(countryStr).trim().toLowerCase());
        const matchesRaw = Boolean(info.rawCountry && cityLow === String(info.rawCountry).trim().toLowerCase());
        const cityStr = (rawCity && !(countryVisibleSame && (matchesLocalized || matchesRaw))) ? rawCity : '';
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

    function isMorphOverlayVisible() {
        return !morphOverlayPill.classList.contains('ls-morph-overlay-hidden') && morphOverlayPill.style.display !== 'none';
    }

    function syncMorphOverlayPosition(fromScroll = false) {
        if (!activeMorphBadge || !activeMorphBadge.isConnected || !isMorphOverlayVisible()) {
            closeMorphOverlay(true);
            return;
        }
        const rect = activeMorphBadge.getBoundingClientRect();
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
        const { dx, dy } = getHostViewportOffset();
        morphOverlayPill.style.left = `${Math.round(left - dx)}px`;
        morphOverlayPill.style.top = `${Math.round(top - dy)}px`;
    }

    if (typeof ResizeObserver === 'function') {
        try {
            const morphResizeObs = new ResizeObserver(() => {
                if (activeMorphBadge && isMorphOverlayVisible()) syncMorphOverlayPosition(false);
            });
            morphResizeObs.observe(morphOverlayPill);
        } catch (e) {}
    }
    morphOverlayPill.addEventListener('transitionend', () => {
        if (activeMorphBadge && isMorphOverlayVisible()) syncMorphOverlayPosition(false);
    });

    function openMorphOverlay(badge, { pinnedClick = false } = {}) {
        if (isCapYielded('badges') || !badge || !badge.isConnected) return;
        const domain = badge._lsDomain;
        const info = domain ? domainCache.get(domain) : null;
        if (!info || !info.ip || !info.code) return;
        const plan = computeBadgeMorphPlan(config);
        if (!plan.canMorph || !hasBadgeMorphDelta(info, config)) return;

        clearTimeout(morphCollapseTimer);
        clearTimeout(morphClampTimer);
        if (morphRafId) { cancelAnimationFrame(morphRafId); morphRafId = null; }

        const alreadySame = activeMorphBadge === badge && morphOverlayPill.style.display !== 'none';
        activeMorphBadge = badge;
        morphPinnedClick = pinnedClick || (alreadySame && morphPinnedClick);

        if (alreadySame) {
            morphOverlayPill.classList.add('ls-morphed');
            syncMorphOverlayPosition();
            return;
        }

        const anchorRect = badge.getBoundingClientRect();
        if (anchorRect.width === 0 || anchorRect.height === 0) return;

        morphOverlayPill.className = 'ls-badge ls-morph-overlay-pill notranslate skiptranslate';
        if (badge.classList.contains('ls-redirected')) morphOverlayPill.classList.add('ls-redirected');
        if (info.isPhish) morphOverlayPill.classList.add('ls-phishing');
        if (morphOverlayPill.dataset) {
            morphOverlayPill.dataset.morphTrigger = plan.trigger;
            morphOverlayPill.dataset.morphStyle = plan.style;
            morphOverlayPill.dataset.lsDomain = domain || '';
        }

        const { html } = renderBadgeMorphHtml(info, config, { isHttp: Boolean(badge._lsIsHttp), renderState: 'dual' });
        morphOverlayPill.innerHTML = html;

        const { dx, dy } = getHostViewportOffset();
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
            morphClampTimer = setTimeout(syncMorphOverlayPosition, 220);
        }
    }

    function closeMorphOverlay(immediate = false) {
        clearTimeout(morphCollapseTimer);
        clearTimeout(morphClampTimer);
        if (morphRafId) { cancelAnimationFrame(morphRafId); morphRafId = null; }
        morphPinnedClick = false;
        isMouseOverMorphOverlay = false;
        if (!activeMorphBadge && !isMorphOverlayVisible()) return;
        const closing = activeMorphBadge;
        activeMorphBadge = null;
        if (closing) closing._lsClickExpanded = false;
        morphOverlayPill.classList.remove('ls-morphed');
        if (immediate || config.badgeMorphAnim === 'instant') {
            morphOverlayPill.classList.add('ls-morph-overlay-hidden');
            morphOverlayPill.style.setProperty('display', 'none', 'important');
        } else {
            morphCollapseTimer = setTimeout(() => {
                if (!activeMorphBadge) {
                    morphOverlayPill.classList.add('ls-morph-overlay-hidden');
                    morphOverlayPill.style.setProperty('display', 'none', 'important');
                }
            }, 120);
        }
    }

    function scheduleMorphOverlayCollapse(badge) {
        if (morphPinnedClick) return;
        clearTimeout(morphCollapseTimer);
        morphCollapseTimer = setTimeout(() => {
            if (isMouseOverMorphOverlay || morphPinnedClick) return;
            if (!badge || activeMorphBadge === badge) closeMorphOverlay(false);
        }, 140);
    }

    morphOverlayPill.addEventListener('mouseenter', (e) => {
        isMouseOverMorphOverlay = true;
        clearTimeout(morphCollapseTimer);
        const link = activeMorphBadge ? (activeMorphBadge._lsLink || activeMorphBadge.closest('a[href]')) : null;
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
                cardShowTimer = setTimeout(() => showHoverCard(cx, cy, link, false), config.hoverDelay);
            }
        }
    });

    morphOverlayPill.addEventListener('mouseleave', (e) => {
        isMouseOverMorphOverlay = false;
        const badge = activeMorphBadge;
        const link = badge ? (badge._lsLink || badge.closest('a[href]')) : null;
        const rel = e.relatedTarget;
        const movingIntoOwnZone = Boolean(
            rel && (
                (badge && (rel === badge || badge.contains(rel))) ||
                (link && config.badgeMorphTrigger === 'hover_link' && (rel === link || link.contains(rel)))
            )
        );
        if (!movingIntoOwnZone && !morphPinnedClick) {
            scheduleMorphOverlayCollapse(badge);
        }
        if (!isCardPinned) {
            const movingToCard = Boolean(rel && (rel === card || card.contains(rel) || rel === hostEl));
            const movingToLinkOrBadge = Boolean(rel && ((link && link.contains(rel)) || (badge && badge.contains(rel))));
            if (!movingToCard && !movingToLinkOrBadge) {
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
        const badge = activeMorphBadge;
        const link = badge ? (badge._lsLink || badge.closest('a[href]')) : null;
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
        if (activeMorphBadge && isMorphOverlayVisible()) syncMorphOverlayPosition(true);
    }, { capture: true, passive: true });
    window.addEventListener('resize', () => {
        if (activeMorphBadge && isMorphOverlayVisible()) syncMorphOverlayPosition(false);
    }, { passive: true });
    document.addEventListener('click', (e) => {
        if (isCapYielded('badges') || !morphPinnedClick || !activeMorphBadge || !isMorphOverlayVisible()) return;
        const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
        if (path.includes(morphOverlayPill) || path.includes(activeMorphBadge) || path.includes(card)) return;
        closeMorphOverlay(false);
    }, true);

    function renderBadgeMorphHtml(info, cfg = config, opts = {}) {
        const plan = computeBadgeMorphPlan(cfg);
        const isRestingOnly = opts.renderState === 'resting';
        const flagSvg = renderCountryFlagSvg(info.code, { width: 16, height: 11, className: 'ls-flag-svg' });

        const countryStr = formatCountryName(info.code, info.rawCountry);
        const rawCity = (info.city && info.city !== '-') ? String(info.city).trim() : '';
        const countryVisibleSame = plan.states.country !== 'none' && (plan.states.country === 'shared' || plan.states.country === plan.states.city);
        const cityLow = rawCity.toLowerCase();
        const matchesLocalized = Boolean(countryStr && cityLow === String(countryStr).trim().toLowerCase());
        const matchesRaw = Boolean(info.rawCountry && cityLow === String(info.rawCountry).trim().toLowerCase());
        const cityStr = (rawCity && !(countryVisibleSame && (matchesLocalized || matchesRaw))) ? rawCity : '';

        const textEntries = [
            { key: 'country', val: countryStr, cls: 'ls-seg-country' },
            { key: 'city', val: cityStr, cls: 'ls-seg-city' },
            { key: 'ip', val: info.ip || '', cls: 'ls-seg-ip' },
            { key: 'cloud', val: info.provider ? info.provider.name : '', cls: 'ls-seg-cloud' },
            { key: 'ping', val: (typeof info.ping === 'number' && info.ping >= 0) ? `${info.ping}ms` : '', cls: 'ls-seg-ping' }
        ].filter(entry => entry.val && plan.states[entry.key] !== 'none');

        const parts = [];
        const flagState = plan.states.flag;
        if (isRestingOnly) {
            const showFlag = flagState === 'shared' || flagState === 'normal';
            const restingEntries = textEntries.filter(e => plan.states[e.key] === 'shared' || plan.states[e.key] === 'normal');
            if (showFlag) parts.push(`<span class="ls-flag-slot">${flagSvg}</span>`);
            if (restingEntries.length > 0) {
                const segHtml = restingEntries.map((entry, idx) => `${idx > 0 ? '<span class="ls-sep notranslate" translate="no">·</span>' : ''}<span class="ls-seg ${entry.cls} notranslate" translate="no">${escHtml(entry.val)}</span>`);
                const textCls = showFlag ? 'ls-badge-text notranslate' : 'ls-badge-text ls-badge-text-no-gap notranslate';
                parts.push(`<span class="${textCls}" translate="no">${segHtml.join('')}</span>`);
            }
        } else {
            if (flagState === 'shared') {
                parts.push(`<span class="ls-flag-slot">${flagSvg}</span>`);
            } else if (flagState === 'normal') {
                parts.push(`<span class="ls-mtrack ls-mtrack-normal"><span class="ls-mtrack-inner"><span class="ls-flag-slot">${flagSvg}</span></span></span>`);
            } else if (flagState === 'expand') {
                parts.push(`<span class="ls-mtrack ls-mtrack-expand"><span class="ls-mtrack-inner"><span class="ls-flag-slot">${flagSvg}</span></span></span>`);
            }

            if (textEntries.length > 0) {
                let seenNormalText = false;
                let seenExpandText = false;
                const segHtml = [];
                for (const entry of textEntries) {
                    const st = plan.states[entry.key];
                    const needSepN = seenNormalText;
                    const needSepE = seenExpandText;
                    const escVal = escHtml(entry.val);
                    if (st === 'shared') {
                        let sepPrefix = '';
                        if (needSepN && needSepE) sepPrefix = '<span class="ls-sep notranslate" translate="no">·</span>';
                        else if (!needSepN && needSepE) sepPrefix = '<span class="ls-mtrack ls-mtrack-expand"><span class="ls-mtrack-inner"><span class="ls-sep notranslate" translate="no">·</span></span></span>';
                        else if (needSepN && !needSepE) sepPrefix = '<span class="ls-mtrack ls-mtrack-normal"><span class="ls-mtrack-inner"><span class="ls-sep notranslate" translate="no">·</span></span></span>';
                        segHtml.push(`${sepPrefix}<span class="ls-seg ${entry.cls} notranslate" translate="no">${escVal}</span>`);
                        seenNormalText = true;
                        seenExpandText = true;
                    } else if (st === 'normal') {
                        const sep = needSepN ? '<span class="ls-sep notranslate" translate="no">·</span>' : '';
                        segHtml.push(`<span class="ls-mtrack ls-mtrack-normal"><span class="ls-mtrack-inner">${sep}<span class="ls-seg ${entry.cls} notranslate" translate="no">${escVal}</span></span></span>`);
                        seenNormalText = true;
                    } else if (st === 'expand') {
                        const sep = needSepE ? '<span class="ls-sep notranslate" translate="no">·</span>' : '';
                        segHtml.push(`<span class="ls-mtrack ls-mtrack-expand"><span class="ls-mtrack-inner">${sep}<span class="ls-seg ${entry.cls} notranslate" translate="no">${escVal}</span></span></span>`);
                        seenExpandText = true;
                    }
                }
                const hasNormalText = textEntries.some(e => plan.states[e.key] === 'shared' || plan.states[e.key] === 'normal');
                const hasExpandText = textEntries.some(e => plan.states[e.key] === 'shared' || plan.states[e.key] === 'expand');
                const gapNormal = hasNormalText && (flagState === 'shared' || flagState === 'normal');
                const gapExpand = hasExpandText && (flagState === 'shared' || flagState === 'expand');
                let textCls = 'ls-badge-text notranslate';
                if (gapNormal && !gapExpand) textCls = 'ls-badge-text ls-badge-text-normal-only notranslate';
                else if (!gapNormal && gapExpand) textCls = 'ls-badge-text ls-badge-text-expand-only notranslate';
                else if (!gapNormal && !gapExpand) textCls = 'ls-badge-text ls-badge-text-no-gap notranslate';
                parts.push(`<span class="${textCls}" translate="no">${segHtml.join('')}</span>`);
            }
        }

        if (opts.isHttp) {
            parts.push(`<span class="ls-http-warn notranslate" translate="no" title="${escHtml(t('encryptTip'))}">🔓</span>`);
        }
        const hasActualMorphDelta = (flagState === 'normal' || flagState === 'expand') ||
            textEntries.some(e => plan.states[e.key] === 'normal' || plan.states[e.key] === 'expand');
        if (plan.canMorph && hasActualMorphDelta && !opts.hideMorphAffordance) {
            parts.push('<span class="ls-morph-cue" aria-hidden="true">›</span>');
        }
        if (parts.length === 0) {
            parts.push(`<span class="ls-flag-slot">${flagSvg}</span>`);
        }
        return { html: parts.join(''), plan };
    }

    function updateBadgeContent(badge, info, opts = {}) {
        if (!badge || !info || !info.ip || !info.code) return;
        applyNoTranslate(badge);
        badge.classList.toggle('ls-phishing', Boolean(info.isPhish));
        const isHttp = typeof opts.isHttp === 'boolean' ? opts.isHttp : Boolean(badge._lsIsHttp);
        // Resting inline badge renders static normal-mode content ONLY (0px reflow; expansion happens in detached overlay)
        const { html, plan } = renderBadgeMorphHtml(info, config, { isHttp, renderState: 'resting' });
        badge.classList.remove('ls-morph-hover-badge', 'ls-morphed');
        if (badge.dataset) {
            badge.dataset.morphTrigger = plan.trigger;
            badge.dataset.morphStyle = plan.style;
        }
        badge.innerHTML = html;
    }

    let badgeScanGen = 0;

    async function processSingleLinkBadge(link) {
        if (isCapYielded('badges') || !config.badgeEnabled || !link || !link.isConnected) return;
        if (link.dataset.lsUsProcessed) return;
        const myGen = badgeScanGen;
        link.dataset.lsUsProcessed = 'true';

        const isStaleMount = () => (
            isCapYielded('badges') ||
            myGen !== badgeScanGen ||
            !config.badgeEnabled ||
            !link.isConnected ||
            link.dataset.lsUsProcessed !== 'true' ||
            Boolean(link._lsBadge && link._lsBadge.isConnected)
        );

        if (isImpureVisualLink(link)) {
            sanitizeLinkSync(link);
            return;
        }

        // Scroll/viewport scan NEVER triggers network GET probes to external shorteners
        const resolved = await resolveFinalUrl(getLinkHref(link), link, { allowNetworkProbe: false });
        if (isStaleMount()) return;
        if (!resolved || !shouldProcessTarget(resolved.finalDomain)) return;

        sanitizeLinkElement(link, resolved);

        if (config.filterVisual) {
            const cardBlock = link.closest('.MjjYud, .g, .tF2Cxc, article');
            if (cardBlock) {
                const normUrl = resolved.cleanUrl || resolved.finalUrl;
                if (cardBlock._lsSeenUrls && cardBlock._lsSeenUrls.has(normUrl)) return;
                if (!cardBlock._lsSeenUrls) cardBlock._lsSeenUrls = new Set();
                cardBlock._lsSeenUrls.add(normUrl);
            }
        }

        const info = await queryDomainInfo(resolved.finalDomain);
        if (isStaleMount()) return;
        if (!info || !info.ip || !info.code) return;

        const isHttpUrl = /^http:\/\//i.test(resolved.cleanUrl || resolved.finalUrl || '');
        const badge = applyNoTranslate(document.createElement('span'));
        badge.className = 'ls-badge notranslate skiptranslate';
        if (resolved.isRedirect) badge.classList.add('ls-redirected');
        badge._lsLink = link;
        badge._lsDomain = resolved.finalDomain;
        badge._lsIsHttp = isHttpUrl;
        badge._lsClickExpanded = false;
        link._lsBadge = badge;

        badge.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (config.badgeMorphTrigger === 'click_toggle') {
                if (activeMorphBadge === badge && morphOverlayPill.style.display !== 'none') {
                    closeMorphOverlay(false);
                } else {
                    badge._lsClickExpanded = true;
                    openMorphOverlay(badge, { pinnedClick: true });
                }
                if (e.shiftKey || e.detail >= 2) {
                    showHoverCard(e.clientX, e.clientY, link, true);
                }
            } else {
                showHoverCard(e.clientX, e.clientY, link, true);
            }
        });

        badge.addEventListener('mouseenter', (e) => {
            lastHoveredBadgeEl = badge;
            clearTimeout(morphCollapseTimer);
            const trig = config.badgeMorphTrigger;
            if (trig === 'hover_badge' || trig === 'hover_link') {
                openMorphOverlay(badge);
            } else if (trig === 'alt_hover' && e.altKey) {
                openMorphOverlay(badge);
            }
        });
        badge.addEventListener('mouseleave', (e) => {
            if (lastHoveredBadgeEl === badge) lastHoveredBadgeEl = null;
            const rel = e.relatedTarget;
            if (rel && (rel === hostEl || rel === morphOverlayPill)) return;
            if (rel && config.badgeMorphTrigger === 'hover_link' && (rel === link || link.contains(rel))) return;
            if (config.badgeMorphTrigger === 'hover_badge' || config.badgeMorphTrigger === 'hover_link' || config.badgeMorphTrigger === 'alt_hover') {
                scheduleMorphOverlayCollapse(badge);
            }
        });

        if (!link.dataset.lsUsMorphBound) {
            link.dataset.lsUsMorphBound = 'true';
            link.addEventListener('mouseenter', (e) => {
                if (isCapYielded('badges') || !link._lsBadge || !link._lsBadge.isConnected) return;
                lastHoveredBadgeEl = link._lsBadge;
                clearTimeout(morphCollapseTimer);
                if (config.badgeMorphTrigger === 'hover_link') {
                    openMorphOverlay(link._lsBadge);
                } else if (config.badgeMorphTrigger === 'alt_hover' && e.altKey) {
                    openMorphOverlay(link._lsBadge);
                }
            });
            link.addEventListener('mouseleave', (e) => {
                if (isCapYielded('badges') || !link._lsBadge) return;
                if (lastHoveredBadgeEl === link._lsBadge) lastHoveredBadgeEl = null;
                const rel = e.relatedTarget;
                if (rel && (rel === link._lsBadge || link._lsBadge.contains(rel) || rel === hostEl)) return;
                if (config.badgeMorphTrigger === 'hover_link' || config.badgeMorphTrigger === 'alt_hover') {
                    scheduleMorphOverlayCollapse(link._lsBadge);
                }
            });
        }

        updateBadgeContent(badge, info, { isHttp: isHttpUrl });

        // Insert without mutating host heading overflow/webkitLineClamp and without read-after-write layout thrashing
        const heading = link.querySelector('h1, h2, h3, h4');
        if (heading) {
            if (config.badgePosition === 'before') heading.prepend(badge);
            else heading.appendChild(badge);
        } else {
            const parentEl = link.parentElement;
            const needFlip = parentEl && window.location.hostname.includes('google.') &&
                (window.getComputedStyle(parentEl).transform || '').includes('-1');
            if (needFlip) {
                badge.style.setProperty('transform', 'scaleY(-1)', 'important');
            }
            if (config.badgePosition === 'before') link.before(badge);
            else link.after(badge);
        }
    }

    const linkObserver = new IntersectionObserver((entries) => {
        if (isCapYielded('badges')) return;
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                linkObserver.unobserve(entry.target);
                processSingleLinkBadge(entry.target);
            }
        });
    }, { rootMargin: '260px 0px' });

    const pendingObserveLinks = new Set();
    let idleScheduled = false;

    function flushObservedLinks() {
        idleScheduled = false;
        if (isCapYielded('badges') || !config.badgeEnabled) {
            pendingObserveLinks.clear();
            return;
        }
        const batch = Array.from(pendingObserveLinks).slice(0, 80);
        batch.forEach(link => {
            pendingObserveLinks.delete(link);
            linkObserver.observe(link);
        });
        if (pendingObserveLinks.size > 0) scheduleIdleScan();
    }

    function scheduleIdleScan() {
        if (idleScheduled || isCapYielded('badges')) return;
        idleScheduled = true;
        if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(flushObservedLinks, { timeout: 300 });
        } else {
            setTimeout(flushObservedLinks, 32);
        }
    }

    function scanPageLinks() {
        if (isCapYielded('badges') || !config.badgeEnabled) return;
        if (document.documentElement && document.documentElement.dataset.linkscopeExt === 'active') {
            teardownForExtension();
            if (isCapYielded('badges')) return;
        }
        document.querySelectorAll('a[href]:not([data-ls-us-observed])').forEach(link => {
            link.dataset.lsUsObserved = 'true';
            pendingObserveLinks.add(link);
        });
        if (pendingObserveLinks.size > 0) scheduleIdleScan();
    }

    function refreshAllBadgesInPlace() {
        closeMorphOverlay(true);
        syncBadgeCssVariables();
        if (!config.badgeEnabled) {
            document.querySelectorAll('.ls-badge').forEach(b => {
                if (b._lsLink && b._lsLink._lsBadge === b) delete b._lsLink._lsBadge;
                b.remove();
            });
            return;
        }
        document.querySelectorAll('.ls-badge').forEach(badge => {
            const domain = badge._lsDomain;
            if (domain && domainCache.has(domain)) {
                updateBadgeContent(badge, domainCache.get(domain));
            }
        });
    }

    function resetAndRescanBadges() {
        badgeScanGen++;
        closeMorphOverlay(true);
        pendingObserveLinks.clear();
        try { linkObserver.disconnect(); } catch (e) {}
        syncBadgeCssVariables();
        document.querySelectorAll('.ls-badge').forEach(b => {
            if (b._lsLink && b._lsLink._lsBadge === b) delete b._lsLink._lsBadge;
            b.remove();
        });
        document.querySelectorAll('.MjjYud, .g, .tF2Cxc, article').forEach(el => delete el._lsSeenUrls);
        document.querySelectorAll('a[data-ls-us-observed], a[data-ls-us-processed]').forEach(a => {
            delete a.dataset.lsUsObserved;
            delete a.dataset.lsUsProcessed;
            delete a._lsBadge;
        });
        resanitizeAllPageLinks();
        scanPageLinks();
    }

    // ---------------------------------------------------------------------------
    // 4-Tab Customization Studio Drawer (Memoized Languages + Staged Draft Preview)
    // ---------------------------------------------------------------------------
    const drawer = applyNoTranslate(document.createElement('div'));
    drawer.id = 'ls-drawer';
    uiWrap.appendChild(drawer);

    let activeTab = 'general';
    let pendingSelectedLang = config.lang || 'auto';
    let draftConfig = null;

    const languageListMemo = new Map();
    function buildFullLanguageList(uiLangOverride) {
        const uiLang = uiLangOverride || getActiveLang();
        if (languageListMemo.has(uiLang)) return languageListMemo.get(uiLang);

        let displayResolver = null;
        let enResolver = null;
        try { displayResolver = new Intl.DisplayNames([uiLang], { type: 'language' }); } catch (e) {
            try { displayResolver = new Intl.DisplayNames(['en'], { type: 'language' }); } catch (e2) {}
        }
        try { enResolver = new Intl.DisplayNames(['en'], { type: 'language' }); } catch (e) {}
        const list = [{ code: 'auto', name: `🌐 Auto (${detectSmartAutoLang()})`, search: `auto ${detectSmartAutoLang().toLowerCase()}` }];
        FULL_GOOGLE_LANG_CODES.forEach(code => {
            if (code === 'auto') return;
            let localName = code;
            let nativeName = '';
            let enName = '';
            try { if (displayResolver) localName = displayResolver.of(code) || code; } catch (e) {}
            try { nativeName = new Intl.DisplayNames([code], { type: 'language' }).of(code) || ''; } catch (e) {}
            try { if (enResolver) enName = enResolver.of(code) || ''; } catch (e) {}
            const label = (nativeName && nativeName.toLowerCase() !== localName.toLowerCase())
                ? `${localName} (${nativeName} / ${code})`
                : `${localName} (${code})`;
            list.push({ code, name: label, search: `${localName} ${nativeName} ${enName} ${code}`.toLowerCase() });
        });
        languageListMemo.set(uiLang, list);
        return list;
    }

    const ACCENT_SWATCHES = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4'];
    const QUICK_LANGS = [
        { code: 'auto', flag: '', label: 'Auto' },
        { code: 'zh-TW', flag: 'TW', label: '繁體中文' },
        { code: 'zh-CN', flag: 'CN', label: '简体中文' },
        { code: 'en', flag: 'US', label: 'English' },
        { code: 'ja', flag: 'JP', label: '日本語' },
        { code: 'ko', flag: 'KR', label: '한국어' },
        { code: 'es', flag: 'ES', label: 'Español' }
    ];

    function collectPageLinkIntelRows() {
        const items = [];
        const seen = new Set();
        document.querySelectorAll('a[href]').forEach(a => {
            const raw = getLinkHref(a);
            if (!raw || !/^https?:\/\//i.test(raw) || seen.has(raw)) return;
            seen.add(raw);

            const expUrl = a.dataset && a.dataset.expandedUrl ? a.dataset.expandedUrl : '';
            const stSuffix = `|st=${config.stripTrackers ? 1 : 0}`;
            const lookupKey = expUrl ? `${raw}|${expUrl}${stSuffix}` : `${raw}${stSuffix}`;
            let res = config.unwrapRedirects ? (redirectCache.get(lookupKey) || redirectCache.get(raw)) : null;
            let finalUrl = res ? res.finalUrl : raw;
            let cleanTargetUrl = res ? (res.cleanUrl || res.finalUrl) : raw;
            let strippedCount = res ? (res.strippedCount || 0) : 0;
            let isRedirect = res ? Boolean(res.isRedirect) : false;

            if (!res) {
                let cur = expUrl && /^https?:\/\//i.test(expUrl) && config.unwrapRedirects ? expUrl : raw;
                if (config.unwrapRedirects) {
                    for (let i = 0; i < 4; i++) {
                        const next = unwrapSingleStatic(cur);
                        if (next && next !== cur) { cur = next; isRedirect = true; } else break;
                    }
                }
                const stripped = stripUrlTrackers(cur);
                finalUrl = stripped.url;
                cleanTargetUrl = stripped.cleanUrl || stripped.url;
                strippedCount = stripped.strippedCount;
            }

            let finalDom = '';
            try { finalDom = new URL(cleanTargetUrl).hostname.replace(/^www\./i, ''); } catch (e) {}
            if (!finalDom) return;

            const rootDom = getRootDomain(finalDom);
            const info = domainCache.get(finalDom) || persistentGeoStore[finalDom] || domainCache.get('www.' + finalDom) || persistentGeoStore['www.' + finalDom] || {};
            const provObj = info.provider || detectCloudProvider(info.isp, '', info.cname, finalDom);
            const provName = provObj ? provObj.name : '';
            const shodan = info.shodan || (info.ip ? shodanCache.get(info.ip) : null) || null;
            const utility = resolveContextualUtility(
                { domain: finalDom, rootDomain: rootDom, provider: provObj },
                { finalUrl, cleanUrl: cleanTargetUrl, strippedCount }
            );

            items.push({
                rawUrl: raw,
                finalUrl,
                cleanUrl: cleanTargetUrl,
                finalDom,
                rootDom,
                ip: info.ip || '',
                code: (info.code || '').toUpperCase(),
                country: info.rawCountry || (info.code ? formatCountryName(info.code, '') : ''),
                city: info.city || '',
                isp: info.isp || '',
                ping: info.ping || '',
                provider: provName,
                cloudUrl: provName ? (CLOUD_PROVIDER_LINKS[provName] || '') : '',
                ports: shodan && Array.isArray(shodan.ports) ? shodan.ports : [],
                vulns: shodan && Array.isArray(shodan.vulns) ? shodan.vulns : [],
                isHttps: /^https:\/\//i.test(cleanTargetUrl),
                isRedirect,
                strippedCount,
                actionLabel: utility.btnLabel,
                actionUrl: utility.btnUrl
            });
        });
        return items;
    }

    function buildHtmlWarRoomReport() {
        const items = collectPageLinkIntelRows();
        const currentHost = window.location.hostname || 'page';
        const dateStr = new Date().toISOString().slice(0, 10);
        const resolvedCount = items.filter(x => x.ip).length;
        const uniqueCountries = new Set(items.map(x => x.code).filter(Boolean)).size;
        const cloudCount = items.filter(x => x.provider).length;
        const redirectCount = items.filter(x => x.isRedirect || x.strippedCount > 0).length;
        const httpRiskCount = items.filter(x => !x.isHttps).length;
        const cveHostCount = items.filter(x => x.vulns && x.vulns.length > 0).length;

        const rowsHtml = items.map(it => {
            const flagCell = renderCountryFlagSvg(it.code, { width: 18, height: 12, className: 'ls-flag-svg ls-flag-md' });
            const cloudCell = it.provider
                ? (it.cloudUrl
                    ? `<a href="${safeHref(it.cloudUrl)}" target="_blank" rel="noopener" style="display:inline-flex; align-items:center; gap:4px; white-space:nowrap; background:#1e293b; color:#38bdf8; border:1px solid #334155; padding:2px 7px; border-radius:5px; text-decoration:none; font-size:11px;">☁️ ${escHtml(it.provider)} ↗</a>`
                    : `<span style="display:inline-flex; align-items:center; gap:4px; white-space:nowrap; background:#1e293b; color:#38bdf8; border:1px solid #334155; padding:2px 7px; border-radius:5px; font-size:11px;">☁️ ${escHtml(it.provider)}</span>`)
                : '<span style="opacity:0.4;">-</span>';
            const protoCell = it.isHttps
                ? `<span style="display:inline-flex; align-items:center; gap:3px; white-space:nowrap; color:#10b981; font-weight:600; font-size:11px;">🔒 HTTPS</span>`
                : `<a href="${safeHref('https://www.ssllabs.com/ssltest/analyze.html?d=' + encodeURIComponent(it.finalDom))}" target="_blank" rel="noopener" style="display:inline-flex; align-items:center; gap:3px; white-space:nowrap; color:#ef4444; font-weight:700; font-size:11px; text-decoration:underline;">🔓 HTTP ⚠️</a>`;
            const shodanCell = (it.ports.length || it.vulns.length)
                ? `<div style="display:inline-flex; flex-wrap:wrap; align-items:center; gap:5px;">${it.ports.length ? `<code>${escHtml(it.ports.slice(0, 6).join(', '))}</code>` : ''}${it.vulns.length ? `<span style="color:#f87171; font-weight:700; white-space:nowrap;">🚨 ${it.vulns.length} CVE</span>` : '<span style="color:#10b981; white-space:nowrap;">✅ 0 CVE</span>'}</div>`
                : '<span style="opacity:0.45;">-</span>';
            return `<tr data-search="${escHtml((it.finalDom + ' ' + it.ip + ' ' + it.country + ' ' + it.provider + ' ' + it.isp).toLowerCase())}">
                <td><a href="${safeHref(it.finalUrl)}" target="_blank" rel="noopener" style="color:#60a5fa; font-weight:600; text-decoration:none;">${escHtml(it.finalDom)}</a><div style="font-size:10.5px; color:#64748b; max-width:260px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(it.cleanUrl || it.finalUrl)}</div></td>
                <td><code>${escHtml(it.ip || 'Pending')}</code></td>
                <td><span class="country-cell">${flagCell}<span>${escHtml(it.country || it.code || '-')}</span></span></td>
                <td>${cloudCell}</td>
                <td style="font-size:11.5px; color:#94a3b8;">${escHtml(it.isp || '-')}</td>
                <td style="font-size:11px;">${shodanCell}</td>
                <td>${protoCell}</td>
                <td>
                    <div style="display:flex; gap:5px; flex-wrap:wrap;">
                        <a href="${safeHref(it.actionUrl)}" target="_blank" rel="noopener" class="act-btn act-primary">${escHtml(it.actionLabel)}</a>
                        <a href="${safeHref(getDomainWhoisUrl(it.rootDom))}" target="_blank" rel="noopener" class="act-btn">🔍 Whois</a>
                        ${it.ip ? `<a href="${safeHref(getIpWhoisUrl(it.ip))}" target="_blank" rel="noopener" class="act-btn">🌐 BGP</a>` : ''}
                        ${it.ip ? `<a href="${safeHref(getShodanHostUrl(it.ip))}" target="_blank" rel="noopener" class="act-btn">📡 Shodan</a>` : ''}
                        <a href="${safeHref('https://www.virustotal.com/gui/domain/' + encodeURIComponent(it.finalDom))}" target="_blank" rel="noopener" class="act-btn">🛡️ VT</a>
                    </div>
                </td>
            </tr>`;
        }).join('\n');

        const reportHtml = `<!DOCTYPE html>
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
    .kpi-val { font-size:22px; font-weight:800; color:#38bdf8; }
    .kpi-lbl { font-size:11.5px; color:#94a3b8; margin-top:2px; }
    .search-bar { width:100%; padding:10px 14px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#f8fafc; font-size:13px; margin-bottom:14px; outline:none; box-sizing:border-box; }
    .search-bar:focus { border-color:#3b82f6; }
    table { width:100%; border-collapse:collapse; background:#111827; border-radius:10px; overflow:hidden; border:1px solid #1f2937; font-size:12.5px; }
    th { background:#1e293b; color:#cbd5e1; text-align:left; padding:10px 12px; font-size:11.5px; text-transform:uppercase; }
    td { padding:9px 12px; border-bottom:1px solid #1f2937; vertical-align:middle; }
    tr:hover td { background:#172033; }
    code { background:#0f172a; padding:2px 6px; border-radius:4px; color:#e2e8f0; font-family:monospace; }
    .country-cell { display:inline-flex; align-items:center; gap:7px; white-space:nowrap; }
    .ls-flag-svg { display:inline-block; width:18px; height:12px; min-width:18px; min-height:12px; flex:0 0 auto; vertical-align:middle; border-radius:2px; overflow:hidden; box-shadow:0 0 0 0.5px rgba(255,255,255,0.18), 0 1px 3px rgba(0,0,0,0.28); }
    .act-btn { background:#1e293b; color:#e2e8f0; border:1px solid #334155; padding:3px 8px; border-radius:5px; text-decoration:none; font-size:11px; font-weight:600; }
    .act-btn:hover { border-color:#3b82f6; }
    .act-primary { background:#2563eb; border-color:#3b82f6; color:#fff; }
</style>
</head>
<body>
<div class="container">
    <div class="header">
        <div>
            <h1 style="margin:0; font-size:20px;">🌐 LinkScope — Hyperlink Intelligence War-Room Report</h1>
            <div style="font-size:12px; color:#94a3b8; margin-top:4px;">Source Host: <b>${escHtml(currentHost)}</b> · Generated: ${escHtml(dateStr)} · Pure Flagship Edition</div>
        </div>
        <div style="display:flex; gap:8px;">
            <a href="${safeHref(PRODUCT_LINKS.homepage)}" target="_blank" rel="noopener" class="act-btn act-primary" style="padding:7px 14px; font-size:12px;">⚡ Inspected with LinkScope</a>
            <a href="${safeHref(PRODUCT_LINKS.extensionWaitlist)}" target="_blank" rel="noopener" class="act-btn" style="padding:7px 14px; font-size:12px;">🧩 Native Extension (Coming Soon)</a>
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

        return { reportHtml, items, currentHost, dateStr };
    }

    function exportHtmlWarRoomReport() {
        const { reportHtml, items, currentHost, dateStr } = buildHtmlWarRoomReport();
        const blob = new Blob([reportHtml], { type: 'text/html;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const dl = document.createElement('a');
        dl.href = url;
        dl.download = `linkscope-warroom-${currentHost}-${dateStr}.html`;
        dl.click();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
        showToast(`📄 ${t('htmlExported')} (${items.length})`);
        return reportHtml;
    }

    function closeSettingsDrawer(revertPreview = true) {
        drawer.style.display = 'none';
        if (revertPreview) {
            draftConfig = null;
            syncShadowStyles(config);
            syncBadgeCssVariables(config);
        }
    }

    function renderSettingsDrawer() {
        draftConfig = Object.assign({}, config);
        syncShadowStyles(draftConfig);
        const ALL_LANG_ITEMS = buildFullLanguageList();
        const currentHost = window.location.hostname || '';
        const p = getResolvedThemePalette(draftConfig);

        drawer.innerHTML = `
            <div class="ls-drawer-header">
                <div style="display:flex; align-items:center; gap:8px;">
                    <span style="font-size:16px;">🌐</span>
                    <div>
                        <b style="font-size:14px;">LinkScope</b>
                    </div>
                </div>
                <span id="ls-close-drawer" style="cursor:pointer; font-size:16px; opacity:0.7;">✕</span>
            </div>

            <div class="ls-tabs">
                <button class="ls-tab-btn ${activeTab === 'general' ? 'active' : ''}" data-tab="general">${escHtml(t('tabGeneral'))}</button>
                <button class="ls-tab-btn ${activeTab === 'appearance' ? 'active' : ''}" data-tab="appearance">${escHtml(t('tabAppearance'))}</button>
                <button class="ls-tab-btn ${activeTab === 'network' ? 'active' : ''}" data-tab="network">${escHtml(t('tabNetwork'))}</button>
                <button class="ls-tab-btn ${activeTab === 'lang' ? 'active' : ''}" data-tab="lang">${escHtml(t('tabLang'))}</button>
            </div>

            <!-- TAB 1: DISPLAY & TRIGGERS -->
            <div class="ls-tab-panel ${activeTab === 'general' ? 'active' : ''}" id="panel-general">
                <div class="ls-sec-title">${escHtml(t('secInline'))}</div>
                <label class="ls-check-row" style="font-weight:600;">
                    <input type="checkbox" id="cfg-badge-enable" /> ${escHtml(t('lblBadgeEnable'))}
                </label>

                <div class="ls-field" style="margin-top:6px;">
                    <label class="ls-label">${escHtml(t('lblMorphPresets'))}</label>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:5px; margin-bottom:8px;">
                        <button type="button" class="ls-btn ls-morph-preset" data-preset="stealth_full">✨ ${escHtml(t('presetStealthFull'))}</button>
                        <button type="button" class="ls-btn ls-morph-preset" data-preset="country_telemetry">🌍 ${escHtml(t('presetCountryFull'))}</button>
                        <button type="button" class="ls-btn ls-morph-preset" data-preset="cyber_swap">⚡ ${escHtml(t('presetCyberSwap'))}</button>
                        <button type="button" class="ls-btn ls-morph-preset" data-preset="classic_static">📌 ${escHtml(t('presetStatic'))}</button>
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblBadgeFields'))}</label>
                    <div class="ls-chip-grid">
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-flag" /> 🏳️ ${escHtml(t('fldFlag'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-country" /> 🌍 ${escHtml(t('fldCountry'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-city" /> 🏙️ ${escHtml(t('fldCity'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-ip" /> 🔢 ${escHtml(t('fldIp'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-cloud" /> ☁️ ${escHtml(t('fldCloud'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-ping" /> ⚡ ${escHtml(t('fldPing'))}</label>
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label" style="color:${p.accent};">✦ ${escHtml(t('lblBadgeExpandFields'))}</label>
                    <div class="ls-chip-grid">
                        <label class="ls-chip"><input type="checkbox" id="cfg-bef-flag" /> 🏳️ ${escHtml(t('fldFlag'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bef-country" /> 🌍 ${escHtml(t('fldCountry'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bef-city" /> 🏙️ ${escHtml(t('fldCity'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bef-ip" /> 🔢 ${escHtml(t('fldIp'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bef-cloud" /> ☁️ ${escHtml(t('fldCloud'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bef-ping" /> ⚡ ${escHtml(t('fldPing'))}</label>
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblMorphTrigger'))}</label>
                    <select class="ls-select" id="cfg-morph-trigger">
                        <option value="hover_badge">${escHtml(t('optMorphHoverBadge'))}</option>
                        <option value="hover_link">${escHtml(t('optMorphHoverLink'))}</option>
                        <option value="alt_hover">${escHtml(t('optMorphAltHover'))}</option>
                        <option value="click_toggle">${escHtml(t('optMorphClickToggle'))}</option>
                        <option value="always_expanded">${escHtml(t('optMorphAlways'))}</option>
                        <option value="off">${escHtml(t('optMorphOff'))}</option>
                    </select>
                </div>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                    <div class="ls-field">
                        <label class="ls-label">${escHtml(t('lblMorphAnim'))}</label>
                        <select class="ls-select" id="cfg-morph-anim">
                            <option value="glide">${escHtml(t('optAnimGlide'))}</option>
                            <option value="snap">${escHtml(t('optAnimSnap'))}</option>
                            <option value="cinematic">${escHtml(t('optAnimCinematic'))}</option>
                            <option value="instant">${escHtml(t('optAnimInstant'))}</option>
                        </select>
                    </div>
                    <div class="ls-field">
                        <label class="ls-label">${escHtml(t('lblMorphStyle'))}</label>
                        <select class="ls-select" id="cfg-morph-style">
                            <option value="aurora">${escHtml(t('optStyleAurora'))}</option>
                            <option value="prism">${escHtml(t('optStylePrism'))}</option>
                            <option value="neon">${escHtml(t('optStyleNeon'))}</option>
                            <option value="minimal">${escHtml(t('optStyleMinimal'))}</option>
                        </select>
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblBadgePos'))}</label>
                    <select class="ls-select" id="cfg-badge-pos">
                        <option value="after">${escHtml(t('optPosAfter'))}</option>
                        <option value="before">${escHtml(t('optPosBefore'))}</option>
                    </select>
                </div>

                <div class="ls-sec-title">${escHtml(t('secHover'))}</div>
                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblHoverMode'))}</label>
                    <select class="ls-select" id="cfg-hover-mode">
                        <option value="always">${escHtml(t('optHoverAlways'))}</option>
                        <option value="badge_only">${escHtml(t('optHoverBadge'))}</option>
                        <option value="alt_only">${escHtml(t('optHoverAlt'))}</option>
                        <option value="disabled">${escHtml(t('optHoverDisabled'))}</option>
                    </select>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblHoverDelay'))}: <span id="val-hover-delay">${escHtml(draftConfig.hoverDelay)}</span> ms</label>
                    <div class="ls-range-row">
                        <input type="range" id="cfg-hover-delay" min="50" max="600" step="10" value="${escHtml(draftConfig.hoverDelay)}" />
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblCardDensity'))}</label>
                    <select class="ls-select" id="cfg-card-density">
                        <option value="compact">${escHtml(t('optDensityCompact'))}</option>
                        <option value="standard">${escHtml(t('optDensityStandard'))}</option>
                        <option value="wide">${escHtml(t('optDensityWide'))}</option>
                    </select>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblCardModules'))}</label>
                    <div class="ls-chip-grid" style="grid-template-columns: 1fr 1fr;">
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-hops" /> 🔀 ${escHtml(t('modHops'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-cname" /> 🔗 ${escHtml(t('modCname'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-isp" /> 🏢 ${escHtml(t('modIsp'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-shodan" /> 📡 ${escHtml(t('modShodan'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-actions" /> 🛠️ ${escHtml(t('modActions'))}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-tips" /> 💡 ${escHtml(t('modTips'))}</label>
                    </div>
                </div>
            </div>

            <!-- TAB 2: APPEARANCE & THEME -->
            <div class="ls-tab-panel ${activeTab === 'appearance' ? 'active' : ''}" id="panel-appearance">
                <div class="ls-sec-title">${escHtml(t('secTheme'))}</div>
                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblUiTheme'))}</label>
                    <select class="ls-select" id="cfg-ui-theme">
                        <option value="auto">${escHtml(t('optThemeAuto'))}</option>
                        <option value="obsidian">${escHtml(t('optThemeObsidian'))}</option>
                        <option value="frosted">${escHtml(t('optThemeFrosted'))}</option>
                        <option value="cyber">${escHtml(t('optThemeCyber'))}</option>
                        <option value="minimal">${escHtml(t('optThemeMinimal'))}</option>
                    </select>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblAccent'))}</label>
                    <div class="ls-swatch-row">
                        ${ACCENT_SWATCHES.map(c => `<span class="ls-swatch ${draftConfig.accentColor === c ? 'active' : ''}" data-color="${c}" style="background:${c};"></span>`).join('')}
                        <input type="color" id="cfg-accent-custom" value="${escHtml(draftConfig.accentColor)}" style="width:28px; height:24px; border:none; background:transparent; cursor:pointer;" />
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblBadgeTheme'))}</label>
                    <select class="ls-select" id="cfg-badge-theme">
                        <option value="auto">${escHtml(t('optBadgeAuto'))}</option>
                        <option value="dark">${escHtml(t('optBadgeDark'))}</option>
                        <option value="light">${escHtml(t('optBadgeLight'))}</option>
                        <option value="glass">${escHtml(t('optBadgeGlass'))}</option>
                    </select>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblBadgeSize'))}: <span id="val-badge-size">${escHtml(draftConfig.badgeFontSize)}</span> px</label>
                    <div class="ls-range-row">
                        <input type="range" id="cfg-badge-size" min="10" max="14" step="0.5" value="${escHtml(draftConfig.badgeFontSize)}" />
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblBadgeRadius'))}: <span id="val-badge-radius">${escHtml(draftConfig.badgeRadius)}</span> px</label>
                    <div class="ls-range-row">
                        <input type="range" id="cfg-badge-radius" min="2" max="14" step="1" value="${escHtml(draftConfig.badgeRadius)}" />
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblBadgeOpacity'))}: <span id="val-badge-opacity">${Math.round(draftConfig.badgeOpacity * 100)}</span>%</label>
                    <div class="ls-range-row">
                        <input type="range" id="cfg-badge-opacity" min="50" max="100" step="5" value="${Math.round(draftConfig.badgeOpacity * 100)}" />
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblTriggerStyle'))}</label>
                    <select class="ls-select" id="cfg-trigger-style">
                        <option value="pill">${escHtml(t('optTrigPill'))}</option>
                        <option value="dot">${escHtml(t('optTrigDot'))}</option>
                        <option value="dock">${escHtml(t('optTrigDock'))}</option>
                        <option value="hidden">${escHtml(t('optTrigHidden'))}</option>
                    </select>
                </div>

                <div id="ls-appearance-preview" class="ls-preview-box" style="display:flex; align-items:center; gap:8px; flex-wrap:nowrap; overflow-x:auto; min-height:38px;">
                    <span style="opacity:0.75; flex-shrink:0;">Live Preview:</span>
                    <span id="ls-sandbox-badge"></span>
                </div>
            </div>

            <!-- TAB 3: REDIRECTS, NETWORK & SECURITY -->
            <div class="ls-tab-panel ${activeTab === 'network' ? 'active' : ''}" id="panel-network">
                <div class="ls-sec-title">${escHtml(t('secRedirect'))}</div>
                <label class="ls-check-row"><input type="checkbox" id="cfg-unwrap" /> <span>${escHtml(t('chkUnwrap'))}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-probe-shorteners" /> <span>${escHtml(t('chkProbeShorteners'))}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-rewrite" /> <span>${escHtml(t('chkRewrite'))}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-strip-trackers" /> <span>${escHtml(t('chkStripTrackers'))}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-filter-visual" /> <span>${escHtml(t('chkFilterVisual'))}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-external" /> <span>${escHtml(t('chkExternal'))}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-phish" /> <span>${escHtml(t('chkPhish'))}</span></label>

                <div class="ls-field" style="margin-top:8px;">
                    <label class="ls-label">${escHtml(t('lblDoh'))}</label>
                    <select class="ls-select" id="cfg-doh">
                        <option value="google">Google Public DoH (dns.google)</option>
                        <option value="cloudflare">Cloudflare 1.1.1.1 (cloudflare-dns.com)</option>
                        <option value="dohpub">DNSPod Public DoH (doh.pub)</option>
                    </select>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblSiteToggle'))} (${escHtml(currentHost)})</label>
                    <button type="button" id="ls-toggle-site-btn" class="ls-btn" style="width:100%; padding:7px;">
                        🛡️ ${escHtml(t('btnToggleSite'))}
                    </button>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblBlacklist'))}</label>
                    <textarea class="ls-textarea" id="cfg-black" rows="3"></textarea>
                </div>
            </div>

            <!-- TAB 4: LANGUAGE & DATA -->
            <div class="ls-tab-panel ${activeTab === 'lang' ? 'active' : ''}" id="panel-lang">
                <div class="ls-sec-title">${escHtml(t('secLang'))}</div>
                <div class="ls-quick-langs">
                    ${QUICK_LANGS.map(q => `<button type="button" class="ls-ql-btn ${pendingSelectedLang === q.code ? 'active' : ''}" data-lang="${q.code}">${renderCountryFlagSvg(q.flag, { width: 15, height: 10, className: 'ls-flag-svg ls-flag-sm' })}<span>${escHtml(q.label)}</span></button>`).join('')}
                </div>

                <input type="text" class="ls-input" id="cfg-lang-search" placeholder="${escHtml(t('phLangSearch'))}" style="margin-bottom:5px;" />
                <select class="ls-select" id="cfg-lang" size="5" style="margin-bottom:8px;"></select>

                <div class="ls-field">
                    <label class="ls-label" style="font-size:11px; opacity:0.8;">${escHtml(t('lblCustomLang'))}</label>
                    <input type="text" class="ls-input" id="cfg-custom-lang" placeholder="e.g. zh-HK, pt-BR, sa, ti, qu, is..." />
                </div>

                <div id="ls-lang-preview" class="ls-preview-box"></div>

                <div class="ls-field">
                    <label class="ls-label">${escHtml(t('lblFormat'))}</label>
                    <select class="ls-select" id="cfg-format">
                        <option value="local">${escHtml(t('optFmtLocal'))}</option>
                        <option value="bilingual">${escHtml(t('optFmtBi'))}</option>
                        <option value="en">${escHtml(t('optFmtEn'))}</option>
                        <option value="code">${escHtml(t('optFmtCode'))}</option>
                    </select>
                </div>

                <div class="ls-sec-title">${escHtml(t('secData'))} (L1/L2: ${domainCache.size} domains)</div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:6px;">
                    <button type="button" id="ls-export-html-btn" class="ls-btn ls-btn-direct">📄 ${escHtml(t('btnExportHtml'))}</button>
                    <button type="button" id="ls-export-csv-btn" class="ls-btn ls-btn-primary">📊 ${escHtml(t('btnExportCsv'))}</button>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:6px;">
                    <a href="${safeHref(PRODUCT_LINKS.feedback)}" target="_blank" rel="noopener" class="ls-btn" style="text-decoration:none;">⭐ ${escHtml(t('supportAuthor'))}</a>
                    <a href="${safeHref(PRODUCT_LINKS.extensionWaitlist)}" target="_blank" rel="noopener" class="ls-btn" style="text-decoration:none;">🧩 ${escHtml(t('nativeExtBtn'))}</a>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                    <button type="button" id="ls-clear-cache-btn" class="ls-btn">🧹 ${escHtml(t('btnClearCache'))}</button>
                    <button type="button" id="ls-export-btn" class="ls-btn">📤 ${escHtml(t('btnExport'))}</button>
                    <button type="button" id="ls-import-btn" class="ls-btn">📥 ${escHtml(t('btnImport'))}</button>
                    <button type="button" id="ls-reset-btn" class="ls-btn">🔄 ${escHtml(t('btnReset'))}</button>
                </div>
                <div style="margin-top:8px; padding:6px 9px; border-radius:7px; background:${p.bgSub}; border:1px dashed ${p.border}; text-align:center; font-size:11px; color:${p.fgMuted};">
                    🛡️ ${escHtml(t('pureEditionNote'))}
                </div>
            </div>

            <div class="ls-drawer-footer">
                <button type="button" id="ls-save-btn" class="ls-btn ls-btn-primary" style="flex:1; padding:9px; font-size:12.5px; font-weight:700;">
                    💾 ${escHtml(t('saveBtn'))}
                </button>
            </div>
        `;

        // Tab switching
        drawer.querySelectorAll('.ls-tab-btn').forEach(btn => {
            btn.onclick = () => {
                activeTab = btn.dataset.tab;
                drawer.querySelectorAll('.ls-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === activeTab));
                drawer.querySelectorAll('.ls-tab-panel').forEach(pnl => pnl.classList.toggle('active', pnl.id === `panel-${activeTab}`));
            };
        });

        // Populate current values from staged draftConfig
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

        drawer.querySelectorAll('.ls-morph-preset').forEach(btn => {
            btn.onclick = () => {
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
                updateLiveVisualPreview();
            };
        });

        hoverModeSel.value = draftConfig.hoverMode;
        drawer.querySelector('#cfg-card-density').value = draftConfig.cardDensity;
        drawer.querySelector('#cfg-cm-hops').checked = draftConfig.cardShowHops;
        drawer.querySelector('#cfg-cm-cname').checked = draftConfig.cardShowCname;
        drawer.querySelector('#cfg-cm-isp').checked = draftConfig.cardShowIsp;
        drawer.querySelector('#cfg-cm-shodan').checked = draftConfig.cardShowShodan !== false;
        drawer.querySelector('#cfg-cm-actions').checked = draftConfig.cardShowActions;
        drawer.querySelector('#cfg-cm-tips').checked = draftConfig.cardShowTips !== false;

        drawer.querySelector('#cfg-ui-theme').value = draftConfig.uiTheme;
        drawer.querySelector('#cfg-badge-theme').value = draftConfig.badgeTheme;
        drawer.querySelector('#cfg-trigger-style').value = draftConfig.triggerStyle;

        drawer.querySelector('#cfg-unwrap').checked = draftConfig.unwrapRedirects;
        drawer.querySelector('#cfg-probe-shorteners').checked = draftConfig.probeShorteners !== false;
        drawer.querySelector('#cfg-rewrite').checked = draftConfig.rewriteLinks;
        drawer.querySelector('#cfg-strip-trackers').checked = draftConfig.stripTrackers;
        drawer.querySelector('#cfg-filter-visual').checked = draftConfig.filterVisual;
        drawer.querySelector('#cfg-external').checked = draftConfig.externalOnly;
        drawer.querySelector('#cfg-phish').checked = draftConfig.detectPhishing;
        drawer.querySelector('#cfg-doh').value = draftConfig.dohProvider === 'quad9' ? 'dohpub' : draftConfig.dohProvider;
        drawer.querySelector('#cfg-black').value = draftConfig.blacklist;

        const langSelect = drawer.querySelector('#cfg-lang');
        const customLangInput = drawer.querySelector('#cfg-custom-lang');
        const previewEl = drawer.querySelector('#ls-lang-preview');
        customLangInput.value = draftConfig.customLangInput || '';
        drawer.querySelector('#cfg-format').value = draftConfig.nameFormat;

        // Prevent deadlock between badgeEnabled = false and hoverMode = 'badge_only'
        function syncDeadlockGuard() {
            const badgeOnlyOpt = hoverModeSel.querySelector('option[value="badge_only"]');
            if (!badgeEnableChk.checked) {
                if (badgeOnlyOpt) badgeOnlyOpt.disabled = true;
                if (hoverModeSel.value === 'badge_only') hoverModeSel.value = 'always';
            } else {
                if (badgeOnlyOpt) badgeOnlyOpt.disabled = false;
            }
        }
        badgeEnableChk.addEventListener('change', syncDeadlockGuard);
        syncDeadlockGuard();

        // Range slider live labels & staged visual preview (NEVER mutates saved `config` until Save)
        const customColorInput = drawer.querySelector('#cfg-accent-custom');
        const sandboxBadge = drawer.querySelector('#ls-sandbox-badge');
        let sandboxMorphStyleEl = shadow.getElementById('ls-sandbox-morph-style');
        if (!sandboxMorphStyleEl) {
            sandboxMorphStyleEl = document.createElement('style');
            sandboxMorphStyleEl.id = 'ls-sandbox-morph-style';
            shadow.appendChild(sandboxMorphStyleEl);
        }
        let sandboxForcedMorphed = false;
        let sandboxHoverActive = false;
        let sandboxCollapseTimer = null;
        const sandboxPreviewBox = drawer.querySelector('#ls-appearance-preview');
        const SAMPLE_SANDBOX_INFO = {
            code: 'us',
            rawCountry: 'United States',
            city: 'San Francisco',
            ip: '104.21.41.121',
            provider: { name: 'Cloudflare', icon: '🟧' },
            ping: 14,
            isPhish: false
        };
        function syncSandboxMorphState() {
            if (!sandboxBadge) return;
            const plan = computeBadgeMorphPlan(draftConfig || config);
            const shouldExpand = plan.trigger === 'always_expanded' || sandboxForcedMorphed || (plan.canMorph && sandboxHoverActive);
            if (shouldExpand) {
                const restW = Math.ceil(sandboxBadge.getBoundingClientRect().width || 0);
                if (restW > 0 && !sandboxBadge.classList.contains('ls-morphed')) {
                    sandboxBadge.style.minWidth = `${restW}px`;
                }
                sandboxBadge.classList.add('ls-morphed');
            } else {
                sandboxBadge.classList.remove('ls-morphed');
                sandboxBadge.style.minWidth = '';
            }
        }
        if (sandboxBadge) {
            sandboxBadge.title = 'Hover or click to test Normal ↔ Expanded morph';
            sandboxBadge.onclick = () => {
                sandboxForcedMorphed = !sandboxForcedMorphed;
                syncSandboxMorphState();
            };
        }
        if (sandboxPreviewBox) {
            sandboxPreviewBox.onmouseenter = () => {
                clearTimeout(sandboxCollapseTimer);
                sandboxHoverActive = true;
                syncSandboxMorphState();
            };
            sandboxPreviewBox.onmouseleave = () => {
                clearTimeout(sandboxCollapseTimer);
                sandboxCollapseTimer = setTimeout(() => {
                    sandboxHoverActive = false;
                    syncSandboxMorphState();
                }, 120);
            };
        }

        function updateLiveVisualPreview() {
            if (!draftConfig) draftConfig = Object.assign({}, config);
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
            draftConfig.uiTheme = drawer.querySelector('#cfg-ui-theme').value;
            draftConfig.accentColor = safeAccentColor(customColorInput.value);
            draftConfig.badgeTheme = drawer.querySelector('#cfg-badge-theme').value;
            draftConfig.badgeFontSize = parseFloat(drawer.querySelector('#cfg-badge-size').value) || 11;
            draftConfig.badgeRadius = parseInt(drawer.querySelector('#cfg-badge-radius').value, 10) || 5;
            draftConfig.badgeOpacity = (parseInt(drawer.querySelector('#cfg-badge-opacity').value, 10) || 95) / 100;
            draftConfig.badgeMorphTrigger = drawer.querySelector('#cfg-morph-trigger').value;
            draftConfig.badgeMorphAnim = drawer.querySelector('#cfg-morph-anim').value;
            draftConfig.badgeMorphStyle = drawer.querySelector('#cfg-morph-style').value;
            syncShadowStyles(draftConfig);
            syncBadgeCssVariables(draftConfig);
            sandboxMorphStyleEl.textContent = badgeStyleEl.textContent;

            if (sandboxBadge) {
                const { html, plan } = renderBadgeMorphHtml(SAMPLE_SANDBOX_INFO, draftConfig, { isHttp: false, renderState: 'dual' });
                sandboxBadge.className = 'ls-badge ls-redirected';
                sandboxBadge.removeAttribute('style');
                sandboxBadge.innerHTML = html;
                if (plan.trigger === 'always_expanded' || sandboxForcedMorphed || (plan.canMorph && sandboxHoverActive)) {
                    sandboxBadge.classList.add('ls-morphed');
                }
            }
        }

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
         '#cfg-bef-flag', '#cfg-bef-country', '#cfg-bef-city', '#cfg-bef-ip', '#cfg-bef-cloud', '#cfg-bef-ping'].forEach(sel => {
            drawer.querySelector(sel)?.addEventListener('change', updateLiveVisualPreview);
        });

        drawer.querySelector('#cfg-ui-theme').addEventListener('change', updateLiveVisualPreview);
        drawer.querySelector('#cfg-badge-theme').addEventListener('change', updateLiveVisualPreview);
        drawer.querySelector('#cfg-morph-trigger').addEventListener('change', updateLiveVisualPreview);
        drawer.querySelector('#cfg-morph-anim').addEventListener('change', updateLiveVisualPreview);
        drawer.querySelector('#cfg-morph-style').addEventListener('change', updateLiveVisualPreview);
        customColorInput.addEventListener('input', updateLiveVisualPreview);

        // Accent color swatches
        drawer.querySelectorAll('.ls-swatch').forEach(sw => {
            sw.onclick = () => {
                customColorInput.value = sw.dataset.color;
                drawer.querySelectorAll('.ls-swatch').forEach(s => s.classList.toggle('active', s === sw));
                updateLiveVisualPreview();
            };
        });
        updateLiveVisualPreview();

        // Current site quick blacklist toggle
        drawer.querySelector('#ls-toggle-site-btn').onclick = () => {
            const ta = drawer.querySelector('#cfg-black');
            const lines = ta.value.split('\n').map(s => s.trim()).filter(Boolean);
            const idx = lines.findIndex(l => l.toLowerCase() === currentHost.toLowerCase());
            if (idx >= 0) lines.splice(idx, 1);
            else lines.push(currentHost);
            ta.value = lines.join('\n');
        };

        // Language preview & filter (100% XSS-escaped)
        function updateLangPreview() {
            const code = customLangInput.value.trim() || pendingSelectedLang || 'auto';
            const effCode = code === 'auto' ? detectSmartAutoLang() : code;
            let sampleTw = 'Taiwan', sampleUs = 'United States', sampleJp = 'Japan';
            try {
                const dn = new Intl.DisplayNames([effCode], { type: 'region' });
                sampleTw = dn.of('TW') || sampleTw;
                sampleUs = dn.of('US') || sampleUs;
                sampleJp = dn.of('JP') || sampleJp;
            } catch (e) {}
            previewEl.innerHTML = `<div class="ls-lang-preview-row"><b>Preview (${escHtml(effCode)}):</b>` +
                `<span class="ls-lang-sample">${renderCountryFlagSvg('TW', { width: 16, height: 11, className: 'ls-flag-svg' })}<span>${escHtml(sampleTw)}</span></span>` +
                `<span style="opacity:0.45;">·</span>` +
                `<span class="ls-lang-sample">${renderCountryFlagSvg('US', { width: 16, height: 11, className: 'ls-flag-svg' })}<span>${escHtml(sampleUs)}</span></span>` +
                `<span style="opacity:0.45;">·</span>` +
                `<span class="ls-lang-sample">${renderCountryFlagSvg('JP', { width: 16, height: 11, className: 'ls-flag-svg' })}<span>${escHtml(sampleJp)}</span></span></div>`;
            drawer.querySelectorAll('.ls-ql-btn').forEach(b => b.classList.toggle('active', b.dataset.lang === pendingSelectedLang && !customLangInput.value.trim()));
        }

        function populateLanguages(filterText = '') {
            langSelect.innerHTML = '';
            const ft = filterText.trim().toLowerCase();
            ALL_LANG_ITEMS.filter(l => !ft || (l.search && l.search.includes(ft)) || l.name.toLowerCase().includes(ft) || l.code.toLowerCase().includes(ft)).forEach(l => {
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
                updateLangPreview();
            }
        });
        customLangInput.addEventListener('input', updateLangPreview);

        drawer.querySelectorAll('.ls-ql-btn').forEach(btn => {
            btn.onclick = () => {
                pendingSelectedLang = btn.dataset.lang;
                customLangInput.value = '';
                populateLanguages(drawer.querySelector('#cfg-lang-search').value);
            };
        });

        // Closing without Save cleanly reverts staged live visual preview
        drawer.querySelector('#ls-close-drawer').onclick = () => closeSettingsDrawer(true);

        // Cache, War-Room HTML & CSV Actions
        drawer.querySelector('#ls-export-html-btn').onclick = exportHtmlWarRoomReport;

        drawer.querySelector('#ls-export-csv-btn').onclick = () => {
            const items = collectPageLinkIntelRows();
            const rows = [['Original URL', 'Final URL', 'Final Domain', 'Root Domain', 'IP Address', 'Country Code', 'Country', 'City', 'ISP / ASN', 'Cloud Provider', 'Shodan Open Ports', 'Shodan CVEs', 'HTTPS', 'Utility Audit URL']];
            items.forEach(it => {
                rows.push([
                    it.rawUrl,
                    it.finalUrl,
                    it.finalDom,
                    it.rootDom,
                    it.ip,
                    it.code,
                    it.country,
                    it.city,
                    it.isp,
                    it.provider,
                    it.ports.join(' '),
                    it.vulns.join(' '),
                    it.isHttps ? 'HTTPS' : 'HTTP',
                    it.actionUrl
                ]);
            });
            const csvContent = '\uFEFF' + rows.map(r => r.map(c => `"${String(c || '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const dl = document.createElement('a');
            dl.href = url;
            dl.download = `linkscope-intel-${currentHost}-${new Date().toISOString().slice(0, 10)}.csv`;
            dl.click();
            setTimeout(() => URL.revokeObjectURL(url), 3000);
            showToast(`📊 ${t('csvExported')} (${rows.length - 1})`);
        };

        drawer.querySelector('#ls-clear-cache-btn').onclick = () => {
            domainCache.clear();
            redirectCache.clear();
            rdapCache.clear();
            shodanCache.clear();
            persistentGeoStore = {};
            GM_setValue(STORAGE_KEY_GEO, {});
            resetAndRescanBadges();
            showToast(`🧹 ${t('cacheCleared')}`);
        };

        drawer.querySelector('#ls-export-btn').onclick = () => {
            copyToClipboard(JSON.stringify(config, null, 2));
            showToast(`📤 ${t('configExported')}`);
        };

        drawer.querySelector('#ls-import-btn').onclick = async () => {
            const raw = window.prompt('Paste LinkScope Configuration JSON:');
            if (!raw) return;
            try {
                const parsed = JSON.parse(raw);
                if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                    throw new Error('Config JSON must be an object');
                }
                config = normalizeConfig(parsed);
                GM_setValue(STORAGE_KEY_CFG, config);
                pendingSelectedLang = config.lang || 'auto';
                currentUI = await getTranslatedUI(getActiveLang());
                syncShadowStyles(config);
                updateTriggerElement();
                renderSettingsDrawer();
                redirectCache.clear();
                resetAndRescanBadges();
                showToast(`📥 ${t('configImported')}`);
            } catch (e) {
                showToast('⚠️ Invalid JSON');
            }
        };

        drawer.querySelector('#ls-reset-btn').onclick = async () => {
            config = Object.assign({}, DEFAULT_CONFIG);
            GM_setValue(STORAGE_KEY_CFG, config);
            pendingSelectedLang = config.lang || 'auto';
            currentUI = await getTranslatedUI(getActiveLang());
            syncShadowStyles(config);
            updateTriggerElement();
            renderSettingsDrawer();
            redirectCache.clear();
            resetAndRescanBadges();
            showToast(`🔄 ${t('configReset')}`);
        };

        // Save & Apply (Commits draft changes into `config` and persists)
        drawer.querySelector('#ls-save-btn').onclick = async () => {
            const saveBtn = drawer.querySelector('#ls-save-btn');
            saveBtn.textContent = `⏳ ${t('compilingLang')}`;
            saveBtn.disabled = true;

            const prevStructural = `${config.badgeEnabled}|${config.badgePosition}|${config.externalOnly}|${config.filterVisual}|${config.unwrapRedirects}|${config.rewriteLinks}|${config.stripTrackers}|${config.blacklist}`;
            const prevRedirectPolicy = `${config.unwrapRedirects}|${config.stripTrackers}`;

            config.badgeEnabled = badgeEnableChk.checked;
            config.badgeFlag = drawer.querySelector('#cfg-bf-flag').checked;
            config.badgeCountry = drawer.querySelector('#cfg-bf-country').checked;
            config.badgeCity = drawer.querySelector('#cfg-bf-city').checked;
            config.badgeIp = drawer.querySelector('#cfg-bf-ip').checked;
            config.badgeCloud = drawer.querySelector('#cfg-bf-cloud').checked;
            config.badgePing = drawer.querySelector('#cfg-bf-ping').checked;
            config.badgeExpandFlag = drawer.querySelector('#cfg-bef-flag').checked;
            config.badgeExpandCountry = drawer.querySelector('#cfg-bef-country').checked;
            config.badgeExpandCity = drawer.querySelector('#cfg-bef-city').checked;
            config.badgeExpandIp = drawer.querySelector('#cfg-bef-ip').checked;
            config.badgeExpandCloud = drawer.querySelector('#cfg-bef-cloud').checked;
            config.badgeExpandPing = drawer.querySelector('#cfg-bef-ping').checked;
            config.badgeMorphTrigger = drawer.querySelector('#cfg-morph-trigger').value;
            config.badgeMorphAnim = drawer.querySelector('#cfg-morph-anim').value;
            config.badgeMorphStyle = drawer.querySelector('#cfg-morph-style').value;
            config.badgePosition = drawer.querySelector('#cfg-badge-pos').value;

            config.hoverMode = hoverModeSel.value;
            config.hoverDelay = parseInt(drawer.querySelector('#cfg-hover-delay').value, 10) || 160;
            config.cardDensity = drawer.querySelector('#cfg-card-density').value;
            config.cardShowHops = drawer.querySelector('#cfg-cm-hops').checked;
            config.cardShowCname = drawer.querySelector('#cfg-cm-cname').checked;
            config.cardShowIsp = drawer.querySelector('#cfg-cm-isp').checked;
            config.cardShowShodan = drawer.querySelector('#cfg-cm-shodan').checked;
            config.cardShowActions = drawer.querySelector('#cfg-cm-actions').checked;
            config.cardShowTips = drawer.querySelector('#cfg-cm-tips').checked;

            config.uiTheme = drawer.querySelector('#cfg-ui-theme').value;
            config.accentColor = safeAccentColor(customColorInput.value);
            config.badgeTheme = drawer.querySelector('#cfg-badge-theme').value;
            config.badgeFontSize = parseFloat(drawer.querySelector('#cfg-badge-size').value) || 11;
            config.badgeRadius = parseInt(drawer.querySelector('#cfg-badge-radius').value, 10) || 5;
            config.badgeOpacity = (parseInt(drawer.querySelector('#cfg-badge-opacity').value, 10) || 95) / 100;
            config.triggerStyle = drawer.querySelector('#cfg-trigger-style').value;

            config.unwrapRedirects = drawer.querySelector('#cfg-unwrap').checked;
            config.probeShorteners = drawer.querySelector('#cfg-probe-shorteners').checked;
            config.rewriteLinks = drawer.querySelector('#cfg-rewrite').checked;
            config.stripTrackers = drawer.querySelector('#cfg-strip-trackers').checked;
            config.filterVisual = drawer.querySelector('#cfg-filter-visual').checked;
            config.externalOnly = drawer.querySelector('#cfg-external').checked;
            config.detectPhishing = drawer.querySelector('#cfg-phish').checked;
            config.dohProvider = drawer.querySelector('#cfg-doh').value;
            config.blacklist = drawer.querySelector('#cfg-black').value;

            config.lang = pendingSelectedLang || 'auto';
            config.customLangInput = customLangInput.value.trim();
            config.nameFormat = drawer.querySelector('#cfg-format').value;

            draftConfig = null;
            GM_setValue(STORAGE_KEY_CFG, config);

            const finalLang = getActiveLang();
            currentUI = await getTranslatedUI(finalLang);
            syncShadowStyles(config);
            syncBadgeCssVariables(config);
            updateTriggerElement();
            closeSettingsDrawer(false);

            const nextStructural = `${config.badgeEnabled}|${config.badgePosition}|${config.externalOnly}|${config.filterVisual}|${config.unwrapRedirects}|${config.rewriteLinks}|${config.stripTrackers}|${config.blacklist}`;
            const nextRedirectPolicy = `${config.unwrapRedirects}|${config.stripTrackers}`;
            if (prevRedirectPolicy !== nextRedirectPolicy) {
                redirectCache.clear();
            }
            if (prevStructural !== nextStructural) {
                resetAndRescanBadges();
            } else {
                refreshAllBadgesInPlace();
            }

            showToast(`✅ ${t('settingsSaved')} (${finalLang})`);
        };
    }

    function openSettingsDrawer() {
        pendingSelectedLang = config.lang || 'auto';
        renderSettingsDrawer();
        drawer.style.display = 'flex';
    }

    // ---------------------------------------------------------------------------
    // Draggable Floating Trigger & Hotkeys
    // ---------------------------------------------------------------------------
    const triggerEl = applyNoTranslate(document.createElement('div'));
    triggerEl.id = 'ls-trigger';
    uiWrap.appendChild(triggerEl);

    function updateTriggerElement() {
        triggerEl.className = `style-${config.triggerStyle || 'pill'} notranslate skiptranslate`;
        if (config.triggerStyle === 'dot') {
            triggerEl.innerHTML = '<span>🌐</span>';
        } else if (config.triggerStyle === 'dock') {
            triggerEl.innerHTML = '<span>🌐</span><span>⚙️</span>';
        } else {
            triggerEl.innerHTML = `<span>🌐 ${escHtml(t('pillLabel'))}</span><span style="opacity:0.35;">|</span><span>⚙️</span>`;
        }
    }
    updateTriggerElement();

    const savedPos = GM_getValue(STORAGE_KEY_POS, { right: '20px', bottom: '20px' });
    if (savedPos.left) triggerEl.style.left = savedPos.left; else triggerEl.style.right = savedPos.right;
    if (savedPos.top) triggerEl.style.top = savedPos.top; else triggerEl.style.bottom = savedPos.bottom;

    let isDragging = false, dragStartX = 0, dragStartY = 0, initialLeft = 0, initialTop = 0, hasMoved = false;

    let suppressNextTriggerClick = false;
    let suppressClickTimer = null;

    function finishUserTriggerDrag() {
        if (!isDragging) return;
        isDragging = false;
        triggerEl.style.transition = 'opacity 0.2s, transform 0.15s';
        if (hasMoved) {
            suppressNextTriggerClick = true;
            clearTimeout(suppressClickTimer);
            suppressClickTimer = setTimeout(() => { suppressNextTriggerClick = false; }, 60);
            GM_setValue(STORAGE_KEY_POS, { left: triggerEl.style.left, top: triggerEl.style.top });
        }
        hasMoved = false;
    }

    triggerEl.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        if (config.triggerStyle === 'dock' || config.triggerStyle === 'hidden') return;
        isDragging = true;
        hasMoved = false;
        suppressNextTriggerClick = false;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        const rect = triggerEl.getBoundingClientRect();
        initialLeft = rect.left;
        initialTop = rect.top;
        triggerEl.style.transition = 'none';
    });

    window.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) hasMoved = true;
        if (!hasMoved) return;

        const vw = Math.min(window.innerWidth || 0, document.documentElement?.clientWidth || window.innerWidth || 0) || window.innerWidth;
        const vh = Math.min(window.innerHeight || 0, document.documentElement?.clientHeight || window.innerHeight || 0) || window.innerHeight;
        const newX = Math.max(8, Math.min(Math.max(8, vw - Math.ceil(triggerEl.offsetWidth || 110) - 8), initialLeft + dx));
        const newY = Math.max(8, Math.min(Math.max(8, vh - Math.ceil(triggerEl.offsetHeight || 32) - 8), initialTop + dy));

        triggerEl.style.left = `${Math.floor(newX)}px`;
        triggerEl.style.top = `${Math.floor(newY)}px`;
        triggerEl.style.right = 'auto';
        triggerEl.style.bottom = 'auto';
    });

    window.addEventListener('mouseup', finishUserTriggerDrag);
    window.addEventListener('blur', finishUserTriggerDrag);

    triggerEl.addEventListener('click', () => {
        if (suppressNextTriggerClick) {
            suppressNextTriggerClick = false;
            clearTimeout(suppressClickTimer);
            return;
        }
        openSettingsDrawer();
    });

    function isEditableKeyTarget(e) {
        const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
        for (const node of path) {
            if (!node || typeof node !== 'object') continue;
            const tag = node.tagName ? String(node.tagName).toUpperCase() : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
            if (node.isContentEditable) return true;
        }
        return false;
    }

    window.addEventListener('keydown', (e) => {
        if (yieldedToExtension) return;
        if (!isCapYielded('badges') && e.key === 'Alt' && config.badgeMorphTrigger === 'alt_hover' && lastHoveredBadgeEl) {
            openMorphOverlay(lastHoveredBadgeEl);
        }
        if (e.key === 'Escape') {
            hideHoverCard();
            closeMorphOverlay(true);
            if (drawer.style.display === 'flex') closeSettingsDrawer(true);
        }
        if (!isCapYielded('drawer') && e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey && (e.key === 's' || e.key === 'S' || e.code === 'KeyS')) {
            if (isEditableKeyTarget(e)) return;
            e.preventDefault();
            if (drawer.style.display === 'flex') closeSettingsDrawer(true);
            else openSettingsDrawer();
        }
    });

    window.addEventListener('keyup', (e) => {
        if (isCapYielded('badges')) return;
        if (e.key === 'Alt' && config.badgeMorphTrigger === 'alt_hover') {
            closeMorphOverlay(false);
        }
    });
    window.addEventListener('blur', () => {
        if (isCapYielded('badges')) return;
        if (config.badgeMorphTrigger === 'alt_hover') {
            closeMorphOverlay(false);
        }
    });

    // Capability-Negotiated Mutual-DLC Teardown: yields EVERY overlapping module advertised by Extension
    function teardownForExtension(ev) {
        const caps = readExtensionCapabilities(ev?.detail?.capabilities || ev?.detail?.caps);
        for (const c of caps) yieldedCaps.add(c);
        const allCoreCovered = CORE_OVERLAP_CAPS.every(c => yieldedCaps.has(c));

        if (yieldedCaps.has('badges')) {
            badgeScanGen++;
            pendingObserveLinks.clear();
            try { linkObserver.disconnect(); } catch (e) {}
            try { domObserver.disconnect(); } catch (e) {}
            closeMorphOverlay(true);
            document.querySelectorAll('.ls-badge').forEach(b => {
                if (b._lsLink && b._lsLink._lsBadge === b) delete b._lsLink._lsBadge;
                b.remove();
            });
            document.querySelectorAll('a[data-ls-us-observed], a[data-ls-us-processed]').forEach(a => {
                delete a.dataset.lsUsObserved;
                delete a.dataset.lsUsProcessed;
                delete a._lsBadge;
            });
            try { badgeStyleEl.remove(); } catch (e) {}
        }
        if (yieldedCaps.has('card')) {
            clearTimeout(cardShowTimer);
            clearTimeout(cardHideTimer);
            clearTimeout(transitTimer);
            hideHoverCard();
        }
        if (yieldedCaps.has('drawer')) {
            closeSettingsDrawer(true);
            try { triggerEl.style.display = 'none'; } catch (e) {}
        }
        if (allCoreCovered) {
            if (!yieldedToExtension) {
                yieldedToExtension = true;
                try { hostEl.remove(); } catch (e) {}
                notifyUserDlcHooks(yieldedCaps);
            }
        } else if (caps.size > 0) {
            notifyUserDlcHooks(yieldedCaps);
        }
    }
    window.addEventListener('linkscope:ext-ready', teardownForExtension);

    if (typeof GM_registerMenuCommand !== 'undefined') {
        GM_registerMenuCommand('⚙️ LinkScope Settings (Alt+S)', () => { if (!isCapYielded('drawer')) openSettingsDrawer(); });
        GM_registerMenuCommand('📄 Export Page HTML War-Room', () => { if (!yieldedToExtension) exportHtmlWarRoomReport(); });
        GM_registerMenuCommand('🧹 Clear LinkScope Cache', () => {
            if (yieldedToExtension) return;
            domainCache.clear();
            redirectCache.clear();
            rdapCache.clear();
            shodanCache.clear();
            persistentGeoStore = {};
            GM_setValue(STORAGE_KEY_GEO, {});
            resetAndRescanBadges();
            showToast(`🧹 ${t('cacheCleared')}`);
        });
    }

    // ---------------------------------------------------------------------------
    // Initialization & Throttled MutationObserver
    // ---------------------------------------------------------------------------
    let mutationQueued = false;
    const domObserver = new MutationObserver(() => {
        if (isCapYielded('badges') || !config.badgeEnabled || mutationQueued) return;
        if (document.documentElement && document.documentElement.dataset.linkscopeExt === 'active') {
            teardownForExtension();
            if (isCapYielded('badges')) return;
        }
        mutationQueued = true;
        setTimeout(() => {
            mutationQueued = false;
            if (!isCapYielded('badges')) scanPageLinks();
        }, 180);
    });
    domObserver.observe(document.body, { childList: true, subtree: true });
    if (initialExtCaps.size > 0) {
        teardownForExtension({ detail: { capabilities: Array.from(initialExtCaps) } });
    }

    getTranslatedUI(getActiveLang()).then(ui => {
        if (document.documentElement && document.documentElement.dataset.linkscopeExt === 'active') {
            teardownForExtension();
        }
        if (yieldedToExtension) return;
        currentUI = ui;
        if (!isCapYielded('drawer')) updateTriggerElement();
        if (!isCapYielded('badges')) scanPageLinks();
    });
})();

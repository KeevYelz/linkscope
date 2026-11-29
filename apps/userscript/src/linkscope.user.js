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
// @version      2.1.0
// @description  Inspect destination IP, CSP-safe country flag, ASN/CDN provider, Shodan open ports & CVEs, and multi-hop redirects inline or on hover. Features Markdown security cards, HTML/CSV war-room export, 196+ languages, and zero-ad Shadow DOM UI.
// @description:en Inspect destination IP, CSP-safe country flag, ASN/CDN provider, Shodan open ports & CVEs, and multi-hop redirects inline or on hover. Features Markdown security cards, HTML/CSV war-room export, 196+ languages, and zero-ad Shadow DOM UI.
// @description:zh-TW 即時透視連結目標伺服器 IP、CSP 免疫國旗、34+ 雲端機房、Shodan 開放埠口與 CVE 漏洞、多層跳轉終點。內建 Markdown 資安審查卡、互動式 HTML/CSV 戰情室匯出、196+ 語種切換與純淨零廣告 Shadow DOM 介面。
// @description:zh-CN 即时透视链接目标服务器 IP、CSP 免疫国旗、34+ 云端机房、Shodan 开放端口与 CVE 漏洞、多层跳转终点。内置 Markdown 安全审查卡、交互式 HTML/CSV 战情室导出、196+ 语种切换与纯净零广告 Shadow DOM 界面。
// @description:ja リンク先のサーバーIP、CSP対応国旗、34以上のクラウド/CDN、Shodan開放ポート・CVE、多段階リダイレクト終点を表示。Markdownセキュリティカード、HTML/CSVレポート、196以上の言語、広告ゼロのShadow DOM UI搭載。
// @description:es Muestra la IP del servidor, bandera sin CSP, proveedor ASN/CDN, puertos abiertos y CVEs de Shodan, y redirecciones. Incluye tarjetas Markdown de seguridad, exportación HTML/CSV, más de 196 idiomas y UI Shadow DOM sin anuncios.
// @description:de Zeigt Ziel-IP, CSP-sichere Länderflagge, ASN/CDN-Anbieter, offene Shodan-Ports & CVEs sowie Weiterleitungsketten inline oder per Hover. Mit Markdown-Sicherheitskarten, HTML/CSV-Export, 196+ Sprachen und werbefreier Shadow-DOM-UI.
// @description:ru Показывает IP сервера, CSP-безопасный флаг, ASN/CDN, открытые порты и CVE из Shodan и цепочки редиректов. Включает Markdown-карточки безопасности, экспорт HTML/CSV, 196+ языков и чистый Shadow DOM UI без рекламы.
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
        return String.fromCodePoint(
            0x1F1E6 + upper.charCodeAt(0) - 65,
            0x1F1E6 + upper.charCodeAt(1) - 65
        );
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

    const DEFAULT_CONFIG = {
        // Inline badge settings
        badgeEnabled: true,
        badgePosition: 'after',       // 'after' | 'before'
        badgeFlag: true,
        badgeCountry: true,
        badgeCity: false,
        badgeIp: false,
        badgeCloud: false,
        badgePing: false,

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
            lblBadgeFields: '徽章顯示欄位組合 (可自由多選)',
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
            lblBadgeFields: '徽章显示字段组合 (可自由多选)',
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
            lblBadgeFields: 'Badge segments (Combine freely)',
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
    if (document.head || document.documentElement) {
        (document.head || document.documentElement).appendChild(badgeStyleEl);
    }

    function syncBadgeCssVariables(cfg = config) {
        const darkPage = isHostPageDark();
        const mode = cfg.badgeTheme === 'auto' ? (darkPage ? 'dark' : 'light') : cfg.badgeTheme;
        const accent = safeAccentColor(cfg.accentColor);
        const fontSize = Math.min(16, Math.max(9, Number(cfg.badgeFontSize) || 11));
        const radius = Math.min(16, Math.max(0, Number(cfg.badgeRadius) || 5));
        const opacity = Math.min(1, Math.max(0.4, Number(cfg.badgeOpacity) || 0.95));

        let bg = '#f8fafc', fg = '#1e293b', border = '#cbd5e1', hoverBg = '#e2e8f0';
        if (mode === 'dark') {
            bg = '#1e293b';
            fg = '#e2e8f0';
            border = '#334155';
            hoverBg = '#334155';
        } else if (mode === 'glass') {
            bg = darkPage ? 'rgba(30, 41, 59, 0.65)' : 'rgba(248, 250, 252, 0.72)';
            fg = darkPage ? '#f1f5f9' : '#0f172a';
            border = darkPage ? 'rgba(148, 163, 184, 0.3)' : 'rgba(100, 116, 139, 0.3)';
            hoverBg = darkPage ? 'rgba(51, 65, 85, 0.85)' : 'rgba(226, 232, 240, 0.9)';
        }

        badgeStyleEl.textContent = `
            .ls-badge {
                display: inline-flex !important;
                align-items: center !important;
                align-self: center !important;
                flex: 0 0 auto !important;
                width: auto !important;
                height: auto !important;
                max-height: 22px !important;
                gap: 4px !important;
                font-size: ${fontSize}px !important;
                font-weight: 500 !important;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif !important;
                padding: 1px 6px !important;
                margin: 0 4px !important;
                background: ${bg} !important;
                color: ${fg} !important;
                border-radius: ${radius}px !important;
                border: 1px solid ${border} !important;
                opacity: ${opacity} !important;
                vertical-align: middle !important;
                line-height: 1.3 !important;
                white-space: nowrap !important;
                cursor: pointer !important;
                user-select: none !important;
                box-shadow: 0 1px 2px rgba(0,0,0,0.06) !important;
                backdrop-filter: ${mode === 'glass' ? 'blur(6px)' : 'none'} !important;
                transition: opacity 0.15s ease, background 0.15s ease, border-color 0.15s ease, transform 0.12s ease !important;
                text-decoration: none !important;
                z-index: 2 !important;
            }
            .ls-badge:hover {
                opacity: 1 !important;
                background: ${hoverBg} !important;
                border-color: ${accent} !important;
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
            .ls-badge .ls-flag-emoji {
                display: inline-block !important;
                font-size: 1.05em !important;
                line-height: 1 !important;
                vertical-align: middle !important;
                margin: 0 !important;
                padding: 0 !important;
            }
            .ls-badge .ls-sep {
                opacity: 0.45 !important;
                font-size: 0.9em !important;
            }
        `;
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
                for (const key of new Set(u.searchParams.keys())) {
                    const lowerKey = key.toLowerCase();
                    if (TRACKING_PARAM_SET.has(lowerKey) || (isYouTube && lowerKey === 'si')) {
                        u.searchParams.delete(key);
                        strippedCount++;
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
        return new Promise((resolve) => {
            GM_xmlhttpRequest({
                method: 'GET',
                anonymous: true,
                url: `https://ipwho.is/${encodeURIComponent(ip)}`,
                timeout: 3000,
                onload: (res) => {
                    try {
                        const data = JSON.parse(res.responseText);
                        if (data && data.success !== false && data.country_code) {
                            return resolve({
                                code: data.country_code.toLowerCase(),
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
                            if (data && data.countryCode) {
                                return resolve({
                                    code: data.countryCode.toLowerCase(),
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
                            if (data && data.country) {
                                return resolve({
                                    code: data.country.toLowerCase(),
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
    // ---------------------------------------------------------------------------
    const hostEl = document.createElement('div');
    hostEl.id = 'linkscope-host';
    hostEl.style.cssText = 'position:fixed; top:0; left:0; width:0; height:0; z-index:2147483647; pointer-events:none;';
    document.body.appendChild(hostEl);

    const shadow = hostEl.attachShadow({ mode: 'open' });
    const shadowStyle = document.createElement('style');
    shadow.appendChild(shadowStyle);

    const uiWrap = document.createElement('div');
    uiWrap.id = 'ls-ui-wrap';
    shadow.appendChild(uiWrap);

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

        shadowStyle.textContent = `
            * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif; }
            #ls-ui-wrap { color-scheme: ${p.scheme}; }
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
                padding: 14px 16px;
                width: ${cardW};
                max-width: calc(100vw - 24px);
                display: none;
                line-height: 1.5;
            }
            #ls-card.ls-pinned {
                border-color: ${p.accent} !important;
                box-shadow: 0 0 0 2px ${p.accent}55, ${p.cardShadow} !important;
            }
            .ls-hop-chain {
                background: ${p.bgSub};
                border-radius: 7px;
                padding: 6px 9px;
                margin-bottom: 8px;
                font-size: 11px;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 4px;
                border-left: 3px solid ${p.accent};
                word-break: break-all;
            }
            .ls-shodan-box {
                background: ${p.bgSub};
                border: 1px solid ${p.border};
                border-radius: 7px;
                padding: 6px 9px;
                margin: 5px 0 8px;
                font-size: 11px;
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 5px;
            }
            .ls-port-pill {
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-size: 10px;
                padding: 1px 5px;
                border-radius: 4px;
                background: ${p.bgInput};
                border: 1px solid ${p.border};
                color: ${p.fg};
            }
            .ls-port-risky {
                border-color: #f59e0b;
                color: #f59e0b;
                font-weight: 600;
            }
            .ls-cve-badge {
                display: inline-flex;
                align-items: center;
                gap: 3px;
                padding: 1px 6px;
                border-radius: 4px;
                font-size: 10.5px;
                font-weight: 700;
                text-decoration: none;
            }
            .ls-cve-danger {
                background: rgba(239, 68, 68, 0.18);
                border: 1px solid #ef4444;
                color: #f87171;
            }
            .ls-cve-safe {
                background: rgba(16, 185, 129, 0.15);
                border: 1px solid rgba(16, 185, 129, 0.5);
                color: #10b981;
            }
            .ls-btn {
                background: ${p.bgSub};
                border: 1px solid ${p.border};
                color: ${p.fg};
                text-decoration: none;
                padding: 5px 8px;
                border-radius: 6px;
                font-size: 11px;
                font-weight: 500;
                text-align: center;
                cursor: pointer;
                transition: filter 0.15s, border-color 0.15s, background 0.15s;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 4px;
            }
            .ls-btn:hover { border-color: ${p.accent}; filter: brightness(1.08); }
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
                padding: 3px 8px;
                border-radius: 6px;
                border: 1px solid ${p.border};
                background: ${p.bgSub};
                color: ${p.fg};
                font-size: 11px;
                cursor: pointer;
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
    const toastEl = document.createElement('div');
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
    const card = document.createElement('div');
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
        const cardW = card.offsetWidth || 355;
        const cardH = card.offsetHeight || 280;
        let left = clientX + 16;
        let top = clientY + 16;

        if (left + cardW + pad > window.innerWidth) left = Math.max(pad, clientX - cardW - 12);
        if (top + cardH + pad > window.innerHeight) top = Math.max(pad, window.innerHeight - cardH - pad);
        card.style.left = `${left}px`;
        card.style.top = `${top}px`;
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
        if (config.hoverMode === 'disabled' && !forcePin) return;
        if (isCardPinned && isMouseOverCard && !forcePin) return;

        const mySeq = ++hoverRequestSeq;

        const resolved = await resolveFinalUrl(
            getLinkHref(targetLink),
            targetLink,
            { allowNetworkProbe: config.probeShorteners !== false }
        );
        if (mySeq !== hoverRequestSeq) return;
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
        card.innerHTML = `<div style="opacity:0.75; font-size:12px;">⏳ ${escHtml(t('loading'))}</div>`;
        positionCardSmart(clientX, clientY, switchingLink);

        const domain = resolved.finalDomain;
        const info = await queryDomainInfo(domain);
        if (mySeq !== hoverRequestSeq) return;

        if (!info || !info.ip) {
            card.innerHTML = `<div style="color:#f87171;">❌ ${escHtml(t('resolveFailed'))}: ${escHtml(domain)}</div>`;
            return;
        }

        // If an on-demand shortener probe or SPA mutation resolved a new domain, refresh existing badge if present
        if (targetLink._lsBadge && targetLink._lsBadge._lsDomain !== domain) {
            targetLink._lsBadge._lsDomain = domain;
            targetLink._lsBadge.classList.toggle('ls-redirected', Boolean(resolved.isRedirect));
            updateBadgeContent(targetLink._lsBadge, info);
        }

        const p = getResolvedThemePalette();
        const targetCleanUrl = resolved.cleanUrl || resolved.finalUrl;
        const countryDisplay = formatCountryName(info.code, info.rawCountry);
        const flagEmoji = countryCodeToFlagEmoji(info.code);
        const flagHtml = `<span role="img" aria-label="${escHtml((info.code || '').toUpperCase())}" style="font-size:15px; line-height:1; margin-${isRtl ? 'left' : 'right'}:6px;">${flagEmoji}</span>`;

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

        const pingColor = info.ping < 80 ? '#10b981' : (info.ping < 180 ? '#f59e0b' : '#ef4444');
        const pingHtml = `<span style="font-size:11px; font-weight:600; color:${pingColor};">⚡ ${info.ping ? escHtml(info.ping) + 'ms' : '-'}</span>`;

        const isHttps = /^https:\/\//i.test(targetCleanUrl);
        const sslBadge = isHttps
            ? `<span style="color:#10b981; font-size:10.5px; font-weight:600;">🔒 HTTPS</span>`
            : `<a href="${safeHref('https://www.ssllabs.com/ssltest/analyze.html?d=' + encodeURIComponent(domain))}" target="_blank" rel="noopener" title="${escHtml(t('encryptTip'))}" style="color:#ef4444; font-size:10.5px; font-weight:600; text-decoration:underline dotted; cursor:pointer;">🔓 HTTP ⚠️</a>`;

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
            <div style="display:grid; grid-template-columns:1.1fr 1fr 1.15fr; gap:5px; margin-top:6px;">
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
            <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:5px; margin-top:5px;">
                <button id="ls-rdap-btn" class="ls-btn">${escHtml(t('rdapBtn'))}</button>
                <a href="${safeHref(vtDomainUrl)}" target="_blank" rel="noopener" class="ls-btn">🛡️ ${escHtml(t('vtBtn'))}</a>
                <a href="${safeHref(getShodanHostUrl(info.ip))}" target="_blank" rel="noopener" class="ls-btn">📡 ${escHtml(t('shodanBtn'))}</a>
                <a href="${safeHref('https://web.archive.org/web/*/' + encodeURIComponent(targetCleanUrl))}" target="_blank" rel="noopener" class="ls-btn">🏛️ ${escHtml(t('waybackBtn'))}</a>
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
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid ${p.border}; padding-bottom:8px; margin-bottom:8px;">
                <span style="font-weight:700; font-size:13.5px; display:flex; align-items:center;">
                    ${flagHtml} ${escHtml(countryDisplay)}
                </span>
                <div style="display:flex; align-items:center; gap:8px;">
                    ${pingHtml}
                    <span id="ls-pin-btn" style="cursor:pointer; font-size:13px; opacity:${isCardPinned ? '1' : '0.4'};" title="${escHtml(t('pinTip'))}">📌</span>
                    <span id="ls-card-close" style="cursor:pointer; font-size:14px; opacity:0.65;">✕</span>
                </div>
            </div>
            ${hopChainHtml}
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px; font-size:11.5px;">
                <div><b>${escHtml(t('targetDomain'))}:</b> <span style="color:${p.accent}; font-weight:600;">${escHtml(domain)}</span>${cloudBadge}</div>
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
        if (isCardPinned) return;
        const badge = e.target && e.target.closest ? e.target.closest('.ls-badge') : null;
        const link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!link && !badge) return;

        const sourceLink = badge ? (badge._lsLink || badge.closest('a[href]')) : link;
        const rel = e.relatedTarget;
        // Guard against self-dismissal when cursor moves across child nodes of the same link, between link and its .ls-badge, or onto an open Shadow DOM host card
        if (rel) {
            if (rel === hostEl && card.style.display === 'block') return;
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
                if (!isMouseOverCard && !isCardPinned) {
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

        const hasMedia = link.querySelector('img, video, svg, canvas, picture');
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

    function updateBadgeContent(badge, info) {
        if (!badge || !info || !info.ip || !info.code) return;
        badge.classList.toggle('ls-phishing', Boolean(info.isPhish));

        const flagEmoji = countryCodeToFlagEmoji(info.code);
        const flagSpan = `<span class="ls-flag-emoji" role="img" aria-label="${escHtml(info.code.toUpperCase())}">${flagEmoji}</span>`;

        const parts = [];
        if (config.badgeFlag) {
            parts.push(flagSpan);
        }

        const textSegments = [];
        if (config.badgeCountry) textSegments.push(escHtml(formatCountryName(info.code, info.rawCountry)));
        if (config.badgeCity && info.city && info.city !== '-') textSegments.push(escHtml(info.city));
        if (config.badgeIp) textSegments.push(escHtml(info.ip));
        if (config.badgeCloud && info.provider) textSegments.push(escHtml(info.provider.name));
        if (config.badgePing && info.ping) textSegments.push(`${escHtml(info.ping)}ms`);

        if (textSegments.length > 0) {
            parts.push(`<span>${textSegments.join(' <span class="ls-sep">·</span> ')}</span>`);
        }

        // Fallback if user unchecked every segment while badgeEnabled is true
        if (parts.length === 0) {
            parts.push(flagSpan);
        }

        badge.innerHTML = parts.join('');
    }

    let badgeScanGen = 0;

    async function processSingleLinkBadge(link) {
        if (!config.badgeEnabled || !link || !link.isConnected) return;
        if (link.dataset.lsProcessed) return;
        const myGen = badgeScanGen;
        link.dataset.lsProcessed = 'true';

        const isStaleMount = () => (
            myGen !== badgeScanGen ||
            !config.badgeEnabled ||
            !link.isConnected ||
            link.dataset.lsProcessed !== 'true' ||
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

        const badge = document.createElement('span');
        badge.className = 'ls-badge';
        if (resolved.isRedirect) badge.classList.add('ls-redirected');
        badge._lsLink = link;
        badge._lsDomain = resolved.finalDomain;
        link._lsBadge = badge;

        badge.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            showHoverCard(e.clientX, e.clientY, link, true);
        });

        updateBadgeContent(badge, info);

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
        if (!config.badgeEnabled) {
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
        if (idleScheduled) return;
        idleScheduled = true;
        if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(flushObservedLinks, { timeout: 300 });
        } else {
            setTimeout(flushObservedLinks, 32);
        }
    }

    function scanPageLinks() {
        if (!config.badgeEnabled) return;
        document.querySelectorAll('a[href]:not([data-ls-observed])').forEach(link => {
            link.dataset.lsObserved = 'true';
            pendingObserveLinks.add(link);
        });
        if (pendingObserveLinks.size > 0) scheduleIdleScan();
    }

    function refreshAllBadgesInPlace() {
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
        pendingObserveLinks.clear();
        try { linkObserver.disconnect(); } catch (e) {}
        syncBadgeCssVariables();
        document.querySelectorAll('.ls-badge').forEach(b => {
            if (b._lsLink && b._lsLink._lsBadge === b) delete b._lsLink._lsBadge;
            b.remove();
        });
        document.querySelectorAll('.MjjYud, .g, .tF2Cxc, article').forEach(el => delete el._lsSeenUrls);
        document.querySelectorAll('a[data-ls-observed], a[data-ls-processed]').forEach(a => {
            delete a.dataset.lsObserved;
            delete a.dataset.lsProcessed;
            delete a._lsBadge;
        });
        resanitizeAllPageLinks();
        scanPageLinks();
    }

    // ---------------------------------------------------------------------------
    // 4-Tab Customization Studio Drawer (Memoized Languages + Staged Draft Preview)
    // ---------------------------------------------------------------------------
    const drawer = document.createElement('div');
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
        try { displayResolver = new Intl.DisplayNames([uiLang], { type: 'language' }); } catch (e) {
            try { displayResolver = new Intl.DisplayNames(['en'], { type: 'language' }); } catch (e2) {}
        }
        const list = [{ code: 'auto', name: `🌐 Auto (${detectSmartAutoLang()})` }];
        FULL_GOOGLE_LANG_CODES.forEach(code => {
            if (code === 'auto') return;
            let localName = code;
            let nativeName = '';
            try { if (displayResolver) localName = displayResolver.of(code) || code; } catch (e) {}
            try { nativeName = new Intl.DisplayNames([code], { type: 'language' }).of(code) || ''; } catch (e) {}
            const label = (nativeName && nativeName.toLowerCase() !== localName.toLowerCase())
                ? `${localName} (${nativeName} / ${code})`
                : `${localName} (${code})`;
            list.push({ code, name: label });
        });
        languageListMemo.set(uiLang, list);
        return list;
    }

    const ACCENT_SWATCHES = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4'];
    const QUICK_LANGS = [
        { code: 'auto', label: '🌐 Auto' },
        { code: 'zh-TW', label: '🇹🇼 繁體中文' },
        { code: 'zh-CN', label: '🇨🇳 简体中文' },
        { code: 'en', label: '🇺🇸 English' },
        { code: 'ja', label: '🇯🇵 日本語' },
        { code: 'ko', label: '🇰🇷 한국어' },
        { code: 'es', label: '🇪🇸 Español' }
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
            const flagCell = `${countryCodeToFlagEmoji(it.code)} `;
            const cloudCell = it.provider
                ? (it.cloudUrl
                    ? `<a href="${safeHref(it.cloudUrl)}" target="_blank" rel="noopener" style="background:#1e293b; color:#38bdf8; border:1px solid #334155; padding:2px 7px; border-radius:5px; text-decoration:none; font-size:11px;">☁️ ${escHtml(it.provider)} ↗</a>`
                    : `<span style="background:#1e293b; color:#38bdf8; border:1px solid #334155; padding:2px 7px; border-radius:5px; font-size:11px;">☁️ ${escHtml(it.provider)}</span>`)
                : '<span style="opacity:0.4;">-</span>';
            const protoCell = it.isHttps
                ? `<span style="color:#10b981; font-weight:600; font-size:11px;">🔒 HTTPS</span>`
                : `<a href="${safeHref('https://www.ssllabs.com/ssltest/analyze.html?d=' + encodeURIComponent(it.finalDom))}" target="_blank" rel="noopener" style="color:#ef4444; font-weight:700; font-size:11px; text-decoration:underline;">🔓 HTTP ⚠️</a>`;
            const shodanCell = (it.ports.length || it.vulns.length)
                ? `${it.ports.length ? `<code>${escHtml(it.ports.slice(0, 6).join(', '))}</code> ` : ''}${it.vulns.length ? `<span style="color:#f87171; font-weight:700;">🚨 ${it.vulns.length} CVE</span>` : '<span style="color:#10b981;">✅ 0 CVE</span>'}`
                : '<span style="opacity:0.45;">-</span>';
            return `<tr data-search="${escHtml((it.finalDom + ' ' + it.ip + ' ' + it.country + ' ' + it.provider + ' ' + it.isp).toLowerCase())}">
                <td><a href="${safeHref(it.finalUrl)}" target="_blank" rel="noopener" style="color:#60a5fa; font-weight:600; text-decoration:none;">${escHtml(it.finalDom)}</a><div style="font-size:10.5px; color:#64748b; max-width:260px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(it.cleanUrl || it.finalUrl)}</div></td>
                <td><code>${escHtml(it.ip || 'Pending')}</code></td>
                <td>${flagCell}${escHtml(it.country || it.code || '-')}</td>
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
    body { margin:0; padding:24px; background:#0b0f19; color:#f1f5f9; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif; }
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

                <div id="ls-appearance-preview" class="ls-preview-box" style="display:flex; align-items:center; justify-content:space-between;">
                    <span style="opacity:0.75;">Live Badge Preview:</span>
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
                    ${QUICK_LANGS.map(q => `<button type="button" class="ls-ql-btn ${pendingSelectedLang === q.code ? 'active' : ''}" data-lang="${q.code}">${escHtml(q.label)}</button>`).join('')}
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
        drawer.querySelector('#cfg-badge-pos').value = draftConfig.badgePosition;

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

        function updateLiveVisualPreview() {
            if (!draftConfig) draftConfig = Object.assign({}, config);
            draftConfig.uiTheme = drawer.querySelector('#cfg-ui-theme').value;
            draftConfig.accentColor = safeAccentColor(customColorInput.value);
            draftConfig.badgeTheme = drawer.querySelector('#cfg-badge-theme').value;
            draftConfig.badgeFontSize = parseFloat(drawer.querySelector('#cfg-badge-size').value) || 11;
            draftConfig.badgeRadius = parseInt(drawer.querySelector('#cfg-badge-radius').value, 10) || 5;
            draftConfig.badgeOpacity = (parseInt(drawer.querySelector('#cfg-badge-opacity').value, 10) || 95) / 100;
            syncShadowStyles(draftConfig);
            syncBadgeCssVariables(draftConfig);

            const darkPage = isHostPageDark();
            const mode = draftConfig.badgeTheme === 'auto' ? (darkPage ? 'dark' : 'light') : draftConfig.badgeTheme;
            const bg = mode === 'dark' ? '#1e293b' : (mode === 'glass' ? 'rgba(30,41,59,0.65)' : '#f8fafc');
            const fg = (mode === 'dark' || mode === 'glass') ? '#f1f5f9' : '#1e293b';
            const border = (mode === 'dark' || mode === 'glass') ? '#334155' : '#cbd5e1';

            sandboxBadge.style.cssText = `display:inline-flex; align-items:center; gap:4px; font-size:${draftConfig.badgeFontSize}px; font-weight:500; padding:1px 6px; background:${bg}; color:${fg}; border-radius:${draftConfig.badgeRadius}px; border:1px solid ${border}; border-left:2.5px solid ${draftConfig.accentColor}; opacity:${draftConfig.badgeOpacity};`;
            sandboxBadge.innerHTML = `<span class="ls-flag-emoji">${countryCodeToFlagEmoji('tw')}</span><span>${escHtml(formatCountryName('tw', 'Taiwan'))} · 12ms</span>`;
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

        drawer.querySelector('#cfg-ui-theme').addEventListener('change', updateLiveVisualPreview);
        drawer.querySelector('#cfg-badge-theme').addEventListener('change', updateLiveVisualPreview);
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
            previewEl.innerHTML = `<b>Preview (${escHtml(effCode)}):</b> 🇹🇼 ${escHtml(sampleTw)} · 🇺🇸 ${escHtml(sampleUs)} · 🇯🇵 ${escHtml(sampleJp)}`;
            drawer.querySelectorAll('.ls-ql-btn').forEach(b => b.classList.toggle('active', b.dataset.lang === pendingSelectedLang && !customLangInput.value.trim()));
        }

        function populateLanguages(filterText = '') {
            langSelect.innerHTML = '';
            const ft = filterText.trim().toLowerCase();
            ALL_LANG_ITEMS.filter(l => !ft || l.name.toLowerCase().includes(ft) || l.code.toLowerCase().includes(ft)).forEach(l => {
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
    const triggerEl = document.createElement('div');
    triggerEl.id = 'ls-trigger';
    uiWrap.appendChild(triggerEl);

    function updateTriggerElement() {
        triggerEl.className = `style-${config.triggerStyle || 'pill'}`;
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

    triggerEl.addEventListener('mousedown', (e) => {
        if (config.triggerStyle === 'dock') return;
        isDragging = true;
        hasMoved = false;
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

        const newX = Math.max(8, Math.min(window.innerWidth - triggerEl.offsetWidth - 8, initialLeft + dx));
        const newY = Math.max(8, Math.min(window.innerHeight - triggerEl.offsetHeight - 8, initialTop + dy));

        triggerEl.style.left = `${newX}px`;
        triggerEl.style.top = `${newY}px`;
        triggerEl.style.right = 'auto';
        triggerEl.style.bottom = 'auto';
    });

    window.addEventListener('mouseup', () => {
        if (!isDragging) return;
        isDragging = false;
        triggerEl.style.transition = 'opacity 0.2s, transform 0.15s';
        if (hasMoved) {
            GM_setValue(STORAGE_KEY_POS, { left: triggerEl.style.left, top: triggerEl.style.top });
        }
    });

    triggerEl.addEventListener('click', () => {
        if (!hasMoved) openSettingsDrawer();
    });

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            hideHoverCard();
            if (drawer.style.display === 'flex') closeSettingsDrawer(true);
        }
        if (e.altKey && (e.key === 's' || e.key === 'S')) {
            e.preventDefault();
            if (drawer.style.display === 'flex') closeSettingsDrawer(true);
            else openSettingsDrawer();
        }
    });

    if (typeof GM_registerMenuCommand !== 'undefined') {
        GM_registerMenuCommand('⚙️ LinkScope Settings (Alt+S)', openSettingsDrawer);
        GM_registerMenuCommand('📄 Export Page HTML War-Room', exportHtmlWarRoomReport);
        GM_registerMenuCommand('🧹 Clear LinkScope Cache', () => {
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
    getTranslatedUI(getActiveLang()).then(ui => {
        currentUI = ui;
        updateTriggerElement();
        scanPageLinks();
    });

    let mutationQueued = false;
    const domObserver = new MutationObserver(() => {
        if (!config.badgeEnabled || mutationQueued) return;
        mutationQueued = true;
        setTimeout(() => {
            mutationQueued = false;
            scanPageLinks();
        }, 180);
    });
    domObserver.observe(document.body, { childList: true, subtree: true });
})();

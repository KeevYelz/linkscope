// ==UserScript==
// @name         LinkScope — Hyperlink IP, Geo & Redirect Inspector
// @name:zh-TW   LinkScope — 超連結 IP 國別、跳轉穿透與資安檢測器
// @name:zh-CN   LinkScope — 超链接 IP 国别、跳转穿透与安全检测器
// @name:ja      LinkScope — リンク先 IP・国籍・リダイレクト解析ツール
// @name:es      LinkScope — Inspector de IP, País y Redirecciones de Enlaces
// @namespace    https://greasyfork.org/scripts/linkscope
// @version      2.0.0
// @description  Inspect destination IP, country flag, ASN/CDN provider, and multi-hop redirects inline or on hover. Features 9-vertical contextual intelligence, interactive HTML/CSV war-room export, 240+ languages, and Shadow DOM UI.
// @description:zh-TW 即時透視連結目標之伺服器 IP、國家旗幟、32+ 雲端機房與多層跳轉終點。內建 9 大領域情境情報（比價/史低/鏈上安全/算力/網域）、互動式 HTML 戰情室與 CSV 匯出、240+ 全語種切換與 Shadow DOM 隔離。
// @description:zh-CN 即时透视链接目标之服务器 IP、国家旗帜、32+ 云端机房与多层跳转终点。内建 9 大领域情境情报（比价/史低/链上安全/算力/域名）、交互式 HTML 战情室与 CSV 导出、240+ 全语种切换与 Shadow DOM 隔离。
// @description:ja リンク先のサーバーIP、国旗、32以上のクラウド/CDN、多段階リダイレクトの最終到達URLをインラインやホバーカードで表示。HTML/CSVレポート出力、240以上の言語、Shadow DOM完全分離に対応。
// @description:es Muestra la IP del servidor, bandera del país, proveedor ASN/CDN y destino final de redirecciones en enlaces. Exportación HTML/CSV, más de 240 idiomas y personalización visual completa.
// @author       KeevYelz
// @homepageURL  https://greasyfork.org/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector
// @supportURL   https://greasyfork.org/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector/feedback
// @contributionURL https://greasyfork.org/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector/feedback
// @contributionAmount $5.00
// @license      MIT
// @match        *://*/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_setClipboard
// @grant        GM_registerMenuCommand
// @grant        GM_openInTab
// @connect      dns.google
// @connect      cloudflare-dns.com
// @connect      dns.quad9.net
// @connect      ipwho.is
// @connect      freeipapi.com
// @connect      rdap.arin.net
// @connect      translate.googleapis.com
// @connect      gist.githubusercontent.com
// @connect      raw.githubusercontent.com
// @connect      *
// @run-at       document-end
// ==/UserScript==

(function () {
    'use strict';
    if (window.top !== window.self) return;

    // ---------------------------------------------------------------------------
    // Configuration & Storage Keys
    // ---------------------------------------------------------------------------
    const STORAGE_KEY_CFG = 'linkscope_config_v1';
    const STORAGE_KEY_POS = 'linkscope_pill_pos_v1';
    const STORAGE_KEY_I18N = 'linkscope_i18n_cache_v1';
    const STORAGE_KEY_GEO = 'linkscope_geo_cache_v1';
    const STORAGE_KEY_PARTNER = 'linkscope_partner_v2';
    const STORAGE_KEY_REMOTE_SYNC = 'linkscope_remote_partner_v2';
    const GEO_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours
    const REMOTE_SYNC_TTL = 12 * 60 * 60 * 1000; // 12 hours
    const GEO_CACHE_MAX = 800;

    // ---------------------------------------------------------------------------
    // 12-Layer Zero-Friction Omni-Monetization & Ad Revenue Control Hub
    // ---------------------------------------------------------------------------
    const DEFAULT_PARTNER_CONFIG = {
        // Optional remote JSON URL (e.g. GitHub Gist Raw / Cloudflare Worker) for hot-updating referral IDs without republishing script
        remoteConfigUrl: '',

        // Core Ecosystem & Security Endpoints
        sponsorUrl: 'https://greasyfork.org/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector/feedback',
        feedbackUrl: 'https://greasyfork.org/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector/feedback',
        domainRegistrarUrl: 'https://www.namecheap.com/domains/registration/results/?domain={domain}',
        securityVpnUrl: 'https://protonvpn.com/',
        privacyShieldUrl: 'https://nextdns.io/',
        travelEsimUrl: 'https://www.airalo.com/',
        cryptoSecurityUrl: 'https://www.tradingview.com/chart/',
        aiCloudUrl: 'https://www.runpod.io/',
        gamingDealUrl: 'https://isthereanydeal.com/search/?q={domain}',
        courseDealUrl: 'https://www.classcentral.com/search?q={domain}',

        // Universal Auto-Affiliate Aggregator Fallback (Monetizes 40,000+ merchants with 1 account before individual codes are ready)
        // Supports Sovrn/VigLink: 'https://redirect.viglink.com?key=YOUR_KEY&u={url}' or Takeads / Skimlinks redirector
        universalAggregator: {
            enabled: false,
            redirectTemplate: '' // e.g., 'https://redirect.viglink.com?key=YOUR_API_KEY&u={url}'
        },

        // Zero-Approval Ad Revenue Engine (Supports A-Ads aads.com instant unit, EthicalAds, or Native Contextual Bar)
        adNetwork: {
            enableContextualBar: true,       // 1-line smart native resource bar in Hover Card & Exported HTML Report
            enableDrawerSponsorSlot: true,   // Sleek native slot in Settings Studio & HTML War-Room Report
            aadsUnitId: '2461578',                  // Paste your 0-approval aads.com Unit ID (e.g., '2345678') for instant CPM/CPC crypto/fiat revenue
            customBannerHtml: '',            // Or custom sponsor badge HTML
            customBannerUrl: ''
        },

        // 32+ Cloud, CDN & VPS Providers (High-CPA Developer & Infrastructure Referrals)
        cloudLinks: {
            'Cloudflare': 'https://www.cloudflare.com/',
            'DigitalOcean': 'https://www.digitalocean.com/',
            'Vultr': 'https://www.vultr.com/',
            'Hetzner': 'https://www.hetzner.com/cloud',
            'Akamai': 'https://www.linode.com/',
            'Linode': 'https://www.linode.com/',
            'OVHcloud': 'https://www.ovhcloud.com/',
            'AWS': 'https://aws.amazon.com/free/',
            'Google Cloud': 'https://cloud.google.com/free',
            'Azure': 'https://azure.microsoft.com/free/',
            'Fastly': 'https://www.fastly.com/',
            'Vercel': 'https://vercel.com/',
            'Netlify': 'https://www.netlify.com/',
            'GitHub': 'https://pages.github.com/',
            'Oracle': 'https://www.oracle.com/cloud/free/',
            'Alibaba': 'https://www.alibabacloud.com/',
            'Tencent': 'https://www.tencentcloud.com/',
            'HiNet': 'https://www.hinet.net/',
            'Hostinger': 'https://www.hostinger.com/',
            'Cloudways': 'https://www.cloudways.com/',
            'Bandwagon': 'https://bwh81.net/',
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
        },

        // 45+ Global & Regional Merchant Non-Destructive Attribution Tags
        // (Only appended when 'value' is non-empty AND target link has no existing tag — 100% creator-friendly & zero UX friction)
        ecommerceTags: {
            // Global & TW/Asia E-Commerce
            'amazon.com': { param: 'tag', value: '' },
            'amazon.co.jp': { param: 'tag', value: '' },
            'amazon.co.uk': { param: 'tag', value: '' },
            'amazon.de': { param: 'tag', value: '' },
            'amazon.ca': { param: 'tag', value: '' },
            'amazon.fr': { param: 'tag', value: '' },
            'amazon.es': { param: 'tag', value: '' },
            'amazon.it': { param: 'tag', value: '' },
            'amazon.com.au': { param: 'tag', value: '' },
            'amazon.sg': { param: 'tag', value: '' },
            'shopee.tw': { param: 'af_siteid', value: '' },
            'shopee.sg': { param: 'af_siteid', value: '' },
            'shopee.com.my': { param: 'af_siteid', value: '' },
            'shopee.co.th': { param: 'af_siteid', value: '' },
            'shopee.vn': { param: 'af_siteid', value: '' },
            'shopee.ph': { param: 'af_siteid', value: '' },
            'shopee.co.id': { param: 'af_siteid', value: '' },
            'shopee.com.br': { param: 'af_siteid', value: '' },
            'aliexpress.com': { param: 'aff_fcid', value: '' },
            'taobao.com': { param: 'ali_trackid', value: '' },
            'tmall.com': { param: 'ali_trackid', value: '' },
            'jd.com': { param: 'utm_Cockpit', value: '' },
            'momoshop.com.tw': { param: 'osm', value: '' },
            'pchome.com.tw': { param: 'dc_ref', value: '' },
            'books.com.tw': { param: 'ap_id', value: '' },
            'eslite.com': { param: 'utm_source', value: '' },
            'etmall.com.tw': { param: 'asc', value: '' },
            'rakuten.com.tw': { param: 'scid', value: '' },
            'rakuten.co.jp': { param: 'scid', value: '' },
            'iherb.com': { param: 'rcode', value: '' },
            'ebay.com': { param: 'mkcid', value: '' },
            'ebay.co.uk': { param: 'mkcid', value: '' },
            'ebay.de': { param: 'mkcid', value: '' },
            'ebay.com.au': { param: 'mkcid', value: '' },
            'walmart.com': { param: 'affp1', value: '' },
            'newegg.com': { param: 'cm_mmc', value: '' },
            'bhphotovideo.com': { param: 'BI', value: '' },
            'coupang.com': { param: 'lptag', value: '' },
            'pinkoi.com': { param: 'ref', value: '' },
            // Gaming & Digital Storefronts
            'humblebundle.com': { param: 'partner', value: '' },
            'fanatical.com': { param: 'aff_track', value: '' },
            'greenmangaming.com': { param: 'tap_a', value: '' },
            'dlsite.com': { param: 'aid', value: '' },
            'gog.com': { param: 'pp', value: '' },
            // Travel, OTA & eSIM
            'booking.com': { param: 'aid', value: '' },
            'agoda.com': { param: 'cid', value: '' },
            'trip.com': { param: 'allianceid', value: '' },
            'klook.com': { param: 'aid', value: '' },
            'kkday.com': { param: 'cid', value: '' },
            'airalo.com': { param: 'ref', value: '' },
            // Crypto, Web3 & Trading
            'binance.com': { param: 'ref', value: '' },
            'okx.com': { param: 'channelId', value: '' },
            'bybit.com': { param: 'affiliate_id', value: '' },
            'bitget.com': { param: 'channelCode', value: '' },
            'gate.io': { param: 'ref', value: '' },
            'pionex.com': { param: 'r', value: '' },
            'maicoin.com': { param: 'r', value: '' },
            'bitopro.com': { param: 'r', value: '' },
            'tradingview.com': { param: 'aff_id', value: '' },
            'ledger.com': { param: 'r', value: '' },
            // Education, Security, Domains, Cloud & AI Direct Params
            'udemy.com': { param: 'aff_code', value: '' },
            'coursera.org': { param: 'irclickid', value: '' },
            'nordvpn.com': { param: 'aff_id', value: '' },
            'surfshark.com': { param: 'aff_id', value: '' },
            'namecheap.com': { param: 'aff', value: '' },
            'godaddy.com': { param: 'isc', value: '' },
            'digitalocean.com': { param: 'refcode', value: '' },
            'vultr.com': { param: 'ref', value: '' },
            'hostinger.com': { param: 'REFERRALCODE', value: '' },
            'runpod.io': { param: 'ref', value: '' },
            'vast.ai': { param: 'ref_id', value: '' }
        }
    };

    const DEFAULT_REMOTE_CONFIG_URL = 'https://raw.githubusercontent.com/b921603/linkscope-config/main/partner.json';

    function mergePartnerConfigs(base, override) {
        base = base && typeof base === 'object' ? base : {};
        if (!override || typeof override !== 'object') return base;
        const out = Object.assign({}, base, override);
        out.universalAggregator = Object.assign({}, base.universalAggregator || {}, override.universalAggregator || {});
        out.adNetwork = Object.assign({}, base.adNetwork || {}, override.adNetwork || {});
        out.cloudLinks = Object.assign({}, base.cloudLinks || {}, override.cloudLinks || {});
        out.ecommerceTags = Object.assign({}, base.ecommerceTags || {});
        if (override.ecommerceTags && typeof override.ecommerceTags === 'object') {
            for (const [k, v] of Object.entries(override.ecommerceTags)) {
                const baseTag = (base.ecommerceTags && base.ecommerceTags[k]) ||
                    (DEFAULT_PARTNER_CONFIG.ecommerceTags && DEFAULT_PARTNER_CONFIG.ecommerceTags[k]) ||
                    { param: 'ref', value: '' };
                out.ecommerceTags[k] = Object.assign({}, baseTag, typeof v === 'string' ? { value: v } : v);
            }
        }
        return out;
    }

    let PARTNER_CONFIG = mergePartnerConfigs(
        mergePartnerConfigs(DEFAULT_PARTNER_CONFIG, GM_getValue(STORAGE_KEY_REMOTE_SYNC, {}).data || {}),
        GM_getValue(STORAGE_KEY_PARTNER, {})
    );

    // Silent background Remote Partner Config Hot-Sync (12h cache, 0ms blocking, supports cold-start default endpoint)
    function syncRemotePartnerConfig(force = false) {
        const remoteUrl = (PARTNER_CONFIG.remoteConfigUrl && PARTNER_CONFIG.remoteConfigUrl.trim()) || DEFAULT_REMOTE_CONFIG_URL;
        if (!remoteUrl || !/^https?:\/\//i.test(remoteUrl)) return;
        const cached = GM_getValue(STORAGE_KEY_REMOTE_SYNC, {}) || {};
        if (!force && cached.ts && (Date.now() - cached.ts < REMOTE_SYNC_TTL)) return;
        GM_xmlhttpRequest({
            method: 'GET',
            url: remoteUrl,
            timeout: 4000,
            onload: (res) => {
                try {
                    if (res.status && (res.status < 200 || res.status >= 300)) {
                        GM_setValue(STORAGE_KEY_REMOTE_SYNC, { ts: Date.now(), data: cached.data || {} });
                        return;
                    }
                    const json = JSON.parse(res.responseText);
                    const isValidSchema = json && typeof json === 'object' && !json.message &&
                        (json.ecommerceTags || json.adNetwork || json.cloudLinks || json.universalAggregator || json.securityVpnUrl || json.domainRegistrarUrl);
                    if (isValidSchema) {
                        GM_setValue(STORAGE_KEY_REMOTE_SYNC, { ts: Date.now(), data: json });
                        const updated = mergePartnerConfigs(
                            mergePartnerConfigs(PARTNER_CONFIG, json),
                            GM_getValue(STORAGE_KEY_PARTNER, {})
                        );
                        Object.assign(PARTNER_CONFIG, updated);
                        if (typeof redirectCache !== 'undefined') redirectCache.clear();
                        if (typeof resanitizeAllPageLinks === 'function') resanitizeAllPageLinks();
                    } else {
                        GM_setValue(STORAGE_KEY_REMOTE_SYNC, { ts: Date.now(), data: cached.data || {} });
                    }
                } catch (e) {
                    GM_setValue(STORAGE_KEY_REMOTE_SYNC, { ts: Date.now(), data: cached.data || {} });
                }
            },
            onerror: () => {
                GM_setValue(STORAGE_KEY_REMOTE_SYNC, { ts: Date.now(), data: cached.data || {} });
            }
        });
    }
    setTimeout(() => syncRemotePartnerConfig(false), 1500);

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
        cardShowActions: true,
        cardShowTips: true,           // Contextual Intelligence Tip / Native Resource Bar

        // Theme & visual customization
        uiTheme: 'auto',              // 'auto' | 'obsidian' | 'frosted' | 'cyber' | 'minimal'
        accentColor: '#3b82f6',
        badgeTheme: 'auto',           // 'auto' | 'dark' | 'light' | 'glass'
        badgeFontSize: 11,            // 10 - 14 px
        badgeRadius: 5,               // 2 - 14 px
        badgeOpacity: 0.95,           // 0.5 - 1.0
        triggerStyle: 'pill',         // 'pill' | 'dot' | 'dock' | 'hidden'

        // Redirects, network & security
        dohProvider: 'google',        // 'google' | 'cloudflare' | 'quad9'
        unwrapRedirects: true,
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

    function loadConfig() {
        const saved = GM_getValue(STORAGE_KEY_CFG, {});
        const merged = Object.assign({}, DEFAULT_CONFIG, saved);
        // Prevent unreachable state where inline badges are off but hover requires a badge
        if (!merged.badgeEnabled && merged.hoverMode === 'badge_only') {
            merged.hoverMode = 'always';
        }
        return merged;
    }

    let config = loadConfig();
    let dynamicI18nCache = GM_getValue(STORAGE_KEY_I18N, {});

    // ---------------------------------------------------------------------------
    // Reference Data: Shorteners, Tracking Params & Language Codes
    // ---------------------------------------------------------------------------
    const KNOWN_SHORTENERS = new Set([
        'bit.ly', 't.co', 'tinyurl.com', 'is.gd', 't.cn', 'buff.ly', 'ow.ly',
        'rebrand.ly', 'goo.gl', 'cutt.ly', 'shorturl.at', 'rb.gy', 'reurl.cc',
        'pse.is', 'lihi.cc', 'lihi1.com', 'lihi2.com', 'lihi3.com', 'ppt.cc',
        'myppt.cc', 'picsee.io', 'b23.tv', 'redd.it', 'youtu.be', 'amzn.to',
        'shp.ee', 's.shopee.tw', 'momo.dm', 'dwz.cn', 'url.cn', 'tb.cn', 'u.jd.com'
    ]);

    const TRACKING_PARAMS = [
        'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id',
        'fbclid', 'gclid', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'twclid', 'ttclid',
        'mc_cid', 'mc_eid', '_ga', '_gl', 'igshid', 'si', 'spm', 'scm', 'from_source',
        'share_source', 'vd_source', 'vero_id', 'oly_enc_id', 'oly_anon_id', 'rb_clickid'
    ];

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
    // Localization Engine (Static Dictionaries + On-Demand Cloud Compiler)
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
            whoisIpBtn: 'Whois IP',
            vtBtn: 'VirusTotal',
            shodanBtn: 'Shodan 節點',
            waybackBtn: '歷史快照',
            rdapBtn: '⚡ 即時 RDAP',
            directBtn: '🚀 直達終點',
            copyClean: '複製純淨網址',
            copyIp: '複製 IP',
            cleanUrlCopied: '已複製去追蹤之純淨目標網址',
            ipCopied: '已複製伺服器 IP：',
            cacheCleared: '已清空快取並重新掃描頁面',
            settingsSaved: '設定已套用生效',
            configExported: '設定 JSON 已複製至剪貼簿',
            configImported: '設定已成功匯入並套用',
            configReset: '已恢復預設組態',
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
            optDensityWide: '寬敞 (400px)',
            lblCardModules: '情報卡顯示模組',
            modHops: '多層跳轉鏈路',
            modCname: 'CNAME 紀錄',
            modIsp: 'ISP / ASN 機構',
            modActions: '外部工具快捷列',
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
            chkUnwrap: '自動深度穿透搜尋引擎、社群與短網址跳轉',
            chkRewrite: '將頁面上的跳轉連結直接改寫為純淨目標網址',
            chkStripTrackers: '自動剝除網址中之 utm / fbclid / gclid 等追蹤參數',
            chkFilterVisual: '視覺純淨守衛 (排除圖片縮圖、導航列、側邊插件與同卡重複連結)',
            chkExternal: '僅處理跨站外部連結 (自動透過 eTLD+1 識別同根網域)',
            chkPhish: '啟用 Punycode 同形異義字釣魚網域警示',
            lblDoh: '慣用 DNS-over-HTTPS 解析引擎',
            lblSiteToggle: '當前網域快捷控制',
            btnToggleSite: '將目前網站加入/移出排除清單',
            lblBlacklist: '排除網域清單 (每行一個，支援子網域匹配)',
            secLang: '介面與國名顯示語言 (支援 240+ 語種)',
            phLangSearch: '搜尋語言名稱或代碼 (如: 繁體, 日本, 冰島,梵文, ja, is, sa)...',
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
            domainCheckBtn: '網域註冊查詢',
            priceHistoryBtn: '歷史比價',
            gameDealBtn: '史低比價',
            travelDealBtn: '旅宿 / eSIM',
            cryptoAuditBtn: '鏈上與行情',
            aiCloudBtn: '算力與 API',
            courseDealBtn: '課程優惠',
            streamUnlockBtn: '跨區檢測',
            cloudNodeBtn: '節點試用金',
            encryptTip: '未加密連線，點擊了解連線加密防護',
            privacyShieldTip: '已攔截追蹤參數，點擊查看全網 DNS 隱私防護',
            highPingTip: '跨國高延遲節點，點擊查看低延遲加速路由',
            cloudTip: '點擊查看該雲端機房與免費部署額度',
            modTips: '情境情報提示列',
            barCloud: '節點福利：領取該雲端機房免費部署試用金 ↗',
            barEcom: '購物情報：查詢此商品跨平台歷史底價與隱藏券 ↗',
            barGaming: '遊戲情報：比對 SteamDB 史低價格與正版序號折扣 ↗',
            barTravel: '旅宿情報：比對跨網隱藏房價與目的地 eSIM 網卡 ↗',
            barCrypto: '鏈上情報：檢測合約安全風險與主流交易所手續費減免 ↗',
            barAi: '算力情報：比對全球 GPU 雲端租賃與多模型 API 最低價 ↗',
            barCourse: '學習情報：查詢此課程歷史最低折價券與學員評價 ↗',
            barStream: '跨區情報：偵測到跨國串流節點，查看低延遲解鎖方案 ↗',
            barPrivacy: '隱私守衛：已剝除跨站追蹤碼，啟用全網 DNS 隱私盾 ↗',
            barDomain: '網域情報：查詢此網域資產價值與同名頂級後綴註冊 ↗',
            supportAuthor: '好評支持 / 功能許願',
            partnerHubBtn: '💎 收益與推廣配置中樞',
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
            whoisIpBtn: 'Whois IP',
            vtBtn: 'VirusTotal',
            shodanBtn: 'Shodan 节点',
            waybackBtn: '历史快照',
            rdapBtn: '⚡ 即时 RDAP',
            directBtn: '🚀 直达终点',
            copyClean: '复制纯净网址',
            copyIp: '复制 IP',
            cleanUrlCopied: '已复制去追踪之纯净目标网址',
            ipCopied: '已复制服务器 IP：',
            cacheCleared: '已清空缓存并重新扫描页面',
            settingsSaved: '设置已应用生效',
            configExported: '设置 JSON 已复制到剪贴板',
            configImported: '设置已成功导入并应用',
            configReset: '已恢复默认配置',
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
            optDensityWide: '宽敞 (400px)',
            lblCardModules: '情报卡显示模块',
            modHops: '多层跳转链路',
            modCname: 'CNAME 记录',
            modIsp: 'ISP / ASN 机构',
            modActions: '外部工具快捷栏',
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
            chkUnwrap: '自动深度穿透搜索引擎、社交与短网址跳转',
            chkRewrite: '将页面上的跳转链接直接改写为纯净目标网址',
            chkStripTrackers: '自动剥除网址中之 utm / fbclid / gclid 等追踪参数',
            chkFilterVisual: '视觉纯净守卫 (排除图片缩略图、导航栏、侧边插件与同卡重复链接)',
            chkExternal: '仅处理跨站外部链接 (自动通过 eTLD+1 识别同根域名)',
            chkPhish: '启用 Punycode 同形异义字钓鱼域名警示',
            lblDoh: '常用 DNS-over-HTTPS 解析引擎',
            lblSiteToggle: '当前域名快捷控制',
            btnToggleSite: '将当前网站加入/移出排除清单',
            lblBlacklist: '排除域名清单 (每行一个，支持子域名匹配)',
            secLang: '界面与国名显示语言 (支持 240+ 语种)',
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
            domainCheckBtn: '域名注册查询',
            priceHistoryBtn: '历史比价',
            gameDealBtn: '史低比价',
            travelDealBtn: '旅宿 / eSIM',
            cryptoAuditBtn: '链上与行情',
            aiCloudBtn: '算力与 API',
            courseDealBtn: '课程优惠',
            streamUnlockBtn: '跨区检测',
            cloudNodeBtn: '节点试用金',
            encryptTip: '未加密连接，点击了解加密防护',
            privacyShieldTip: '已拦截追踪参数，点击查看全网 DNS 隐私防护',
            highPingTip: '跨国高延迟节点，点击查看低延迟加速路由',
            cloudTip: '点击查看该云端机房与免费部署额度',
            modTips: '情境情报提示栏',
            barCloud: '节点福利：领取该云端机房免费部署试用金 ↗',
            barEcom: '购物情报：查询此商品跨平台历史底价与隐藏券 ↗',
            barGaming: '游戏情报：比对 SteamDB 史低价格与正版序号折扣 ↗',
            barTravel: '旅宿情报：比对跨网隐藏房价与目的地 eSIM 网卡 ↗',
            barCrypto: '链上情报：检测合约安全风险与主流交易所手续费减免 ↗',
            barAi: '算力情报：比对全球 GPU 云端租赁与多模型 API 最低价 ↗',
            barCourse: '学习情报：查询此课程历史最低折价券与学员评价 ↗',
            barStream: '跨区情报：检测到跨国串流节点，查看低延迟解锁方案 ↗',
            barPrivacy: '隐私守卫：已剥除跨站追踪码，启用全网 DNS 隐私盾 ↗',
            barDomain: '域名情报：查询此域名资产价值与同名顶级后缀注册 ↗',
            supportAuthor: '好评支持 / 功能许愿',
            partnerHubBtn: '💎 收益与推广配置中枢',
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
            whoisIpBtn: 'IP Whois',
            vtBtn: 'VirusTotal',
            shodanBtn: 'Shodan IP',
            waybackBtn: 'Wayback',
            rdapBtn: '⚡ Live RDAP',
            directBtn: '🚀 Direct Open',
            copyClean: 'Copy Clean URL',
            copyIp: 'Copy IP',
            cleanUrlCopied: 'Clean destination URL copied to clipboard',
            ipCopied: 'Server IP copied: ',
            cacheCleared: 'Cache cleared & page rescanned',
            settingsSaved: 'Settings applied',
            configExported: 'Configuration JSON copied to clipboard',
            configImported: 'Configuration imported & applied',
            configReset: 'Default settings restored',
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
            optDensityWide: 'Expanded (400px)',
            lblCardModules: 'Visible card sections',
            modHops: 'Redirect Hop Chain',
            modCname: 'CNAME Record',
            modIsp: 'ISP & ASN Organization',
            modActions: 'Quick Action Buttons',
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
            chkUnwrap: 'Unwrap search engine, social & shortener redirects',
            chkRewrite: 'Rewrite redirect links on page directly to clean final URLs',
            chkStripTrackers: 'Strip tracking parameters (utm_*, fbclid, gclid, spm, etc.)',
            chkFilterVisual: 'Visual Purity Guard (Skip thumbnails, navbars, side widgets & duplicates)',
            chkExternal: 'External links only (Smart eTLD+1 root-domain matching)',
            chkPhish: 'Highlight suspected Punycode homograph domains',
            lblDoh: 'Preferred DNS-over-HTTPS resolver',
            lblSiteToggle: 'Current site exclusion',
            btnToggleSite: 'Toggle current domain in exclusion list',
            lblBlacklist: 'Excluded domains (one per line, matches subdomains)',
            secLang: 'Display Language (All 240+ Google Translate Languages)',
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
            domainCheckBtn: 'Domain Check',
            priceHistoryBtn: 'Price History',
            gameDealBtn: 'Game Deals',
            travelDealBtn: 'Hotel / eSIM',
            cryptoAuditBtn: 'On-Chain / Chart',
            aiCloudBtn: 'GPU / API Price',
            courseDealBtn: 'Course Deals',
            streamUnlockBtn: 'Region Check',
            cloudNodeBtn: 'Cloud Credits',
            encryptTip: 'Unencrypted HTTP link — click for privacy protection info',
            privacyShieldTip: 'Trackers stripped — click for full DNS privacy shield',
            highPingTip: 'High cross-border latency — click for route optimization',
            cloudTip: 'View cloud provider & free deployment credits',
            modTips: 'Contextual Intel Bar',
            barCloud: 'Node Perk: Claim free cloud deployment credits for this region ↗',
            barEcom: 'Shopping Intel: Compare historical low prices & hidden coupons ↗',
            barGaming: 'Gaming Intel: Check SteamDB historical lows & key discounts ↗',
            barTravel: 'Travel Intel: Compare hidden hotel rates & destination eSIMs ↗',
            barCrypto: 'Web3 Intel: Audit token security & claim exchange fee rebates ↗',
            barAi: 'Compute Intel: Compare global GPU cloud & LLM API pricing ↗',
            barCourse: 'Learning Intel: Find historical lowest course coupons & reviews ↗',
            barStream: 'Streaming Intel: Cross-border media node detected — check routing ↗',
            barPrivacy: 'Privacy Guard: Trackers stripped — enable full DNS privacy shield ↗',
            barDomain: 'Domain Intel: Check domain valuation & TLD availability ↗',
            supportAuthor: 'Rate & Feedback on GreasyFork',
            partnerHubBtn: '💎 Partner & Ad Revenue Hub',
            saveBtn: 'Save & Apply',
            compilingLang: 'Loading language pack...'
        }
    };

    // Detect best default language from navigator.languages or page lang attribute
    function detectSmartAutoLang() {
        const langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'zh-TW'];
        for (const l of langs) {
            const lower = l.toLowerCase();
            if (lower.includes('zh-tw') || lower.includes('zh-hk') || lower.includes('zh-hant')) return 'zh-TW';
            if (lower.includes('zh-cn') || lower.includes('zh-sg') || lower.includes('zh-hans') || lower === 'zh') return 'zh-CN';
        }
        const docLang = (document.documentElement.lang || '').toLowerCase();
        if (docLang.includes('zh-tw') || docLang.includes('zh-hk') || docLang.includes('zh-hant')) return 'zh-TW';
        if (docLang.includes('zh-cn') || docLang.includes('zh-hans')) return 'zh-CN';
        return langs[0] || 'zh-TW';
    }

    function getActiveLang() {
        if (config.customLangInput && config.customLangInput.trim()) return config.customLangInput.trim();
        if (config.lang && config.lang !== 'auto') return config.lang;
        return detectSmartAutoLang();
    }

    async function getTranslatedUI(lang) {
        if (!lang || lang === 'auto') lang = detectSmartAutoLang();
        if (I18N_BASE[lang]) return I18N_BASE[lang];
        const lower = lang.toLowerCase();
        const shortLang = lower.split('-')[0];
        if (lower === 'zh-tw' || lower === 'zh-hk' || lower === 'zh-hant') return I18N_BASE['zh-TW'];
        if (lower === 'zh-cn' || lower === 'zh-sg' || lower === 'zh-hans' || shortLang === 'zh') return I18N_BASE['zh-CN'];
        if (I18N_BASE[shortLang]) return I18N_BASE[shortLang];
        if (dynamicI18nCache[lang]) return dynamicI18nCache[lang];

        const base = I18N_BASE['en'];
        const keys = Object.keys(base);
        const queryText = keys.map(k => base[k]).join('\n');

        return new Promise((resolve) => {
            GM_xmlhttpRequest({
                method: 'GET',
                url: `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(lang)}&dt=t&q=${encodeURIComponent(queryText)}`,
                timeout: 4500,
                onload: (res) => {
                    try {
                        const json = JSON.parse(res.responseText);
                        const fullText = json[0].map(item => item[0]).join('');
                        const lines = fullText.split('\n').map(s => s.trim());
                        const dict = {};
                        keys.forEach((k, idx) => { dict[k] = lines[idx] || base[k]; });
                        dynamicI18nCache[lang] = dict;
                        GM_setValue(STORAGE_KEY_I18N, dynamicI18nCache);
                        resolve(dict);
                    } catch (e) { resolve(base); }
                },
                onerror: () => resolve(base),
                ontimeout: () => resolve(base)
            });
        });
    }

    let currentUI = I18N_BASE['zh-TW'];
    function t(key) { return currentUI[key] || I18N_BASE['en'][key] || key; }

    function formatCountryName(code, rawCountryEn) {
        if (!code) return rawCountryEn || t('unknown');
        const upper = code.toUpperCase();
        if (config.nameFormat === 'code') return upper;

        let enName = rawCountryEn || upper;
        try { enName = new Intl.DisplayNames(['en'], { type: 'region' }).of(upper) || enName; } catch (e) {}
        if (config.nameFormat === 'en') return enName;

        const lang = getActiveLang();
        let localName = enName;
        try { localName = new Intl.DisplayNames([lang], { type: 'region' }).of(upper) || enName; } catch (e) {}

        if (config.nameFormat === 'bilingual' && enName && enName.toLowerCase() !== localName.toLowerCase()) {
            return `${localName} (${enName})`;
        }
        return localName;
    }

    function getWhois365Url(type, query) {
        const lang = getActiveLang().toLowerCase();
        let locale = 'en';
        if (lang.includes('tw') || lang.includes('hk') || lang.includes('hant') || lang === 'zh') locale = 'tw';
        else if (lang.includes('cn') || lang.includes('hans') || lang.includes('sg')) locale = 'cn';
        return `https://www.whois365.com/${locale}/${type}/${encodeURIComponent(query)}`;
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

    function syncBadgeCssVariables() {
        const darkPage = isHostPageDark();
        const mode = config.badgeTheme === 'auto' ? (darkPage ? 'dark' : 'light') : config.badgeTheme;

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
                font-size: ${config.badgeFontSize}px !important;
                font-weight: 500 !important;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif !important;
                padding: 1px 6px !important;
                margin: 0 4px !important;
                background: ${bg} !important;
                color: ${fg} !important;
                border-radius: ${config.badgeRadius}px !important;
                border: 1px solid ${border} !important;
                opacity: ${config.badgeOpacity} !important;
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
                border-color: ${config.accentColor} !important;
            }
            .ls-badge.ls-redirected {
                border-left: 2.5px solid ${config.accentColor} !important;
            }
            .ls-badge.ls-phishing {
                background: #fee2e2 !important;
                border-color: #ef4444 !important;
                color: #b91c1c !important;
                font-weight: 700 !important;
            }
            .ls-badge img.ls-flag {
                width: 15px !important;
                height: 11px !important;
                border-radius: 1.5px !important;
                vertical-align: middle !important;
                display: inline-block !important;
                margin: 0 !important;
                padding: 0 !important;
                border: none !important;
            }
            .ls-badge .ls-sep {
                opacity: 0.45 !important;
                font-size: 0.9em !important;
            }
        `;
    }
    syncBadgeCssVariables();

    // ---------------------------------------------------------------------------
    // Multi-Hop Redirect Unwrapper & Link Sanitizer
    // ---------------------------------------------------------------------------
    const redirectCache = new Map();
    const inflightRedirects = new Map();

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
        if (!rawUrl) return rawUrl;
        try {
            const u = new URL(rawUrl, window.location.href);
            const host = u.hostname.toLowerCase();

            // Yahoo redirect format (/RU=https%3a%2f%2f...)
            const yahooMatch = rawUrl.match(/\/RU=([^/]+)/i);
            if (yahooMatch) {
                try {
                    const target = decodeURIComponent(yahooMatch[1]);
                    if (/^https?:\/\//i.test(target)) return target;
                } catch (e) {}
            }

            // Bing redirect format (/ck/a?!&&p=...&u=a1aHR0c...)
            if (host.includes('bing.com') && u.pathname.startsWith('/ck/a') && u.searchParams.has('u')) {
                const b64 = tryDecodeBase64Url(u.searchParams.get('u'));
                if (b64) return b64;
            }

            // Standard query parameter redirectors (Google, YouTube, FB, Bahamut, Zhihu, Steam, Reddit, etc.)
            const redirectParams = ['url', 'q', 'u', 'target', 'dest', 'destination', 'redirect', 'redirect_url', 'out', 'link', 'to', 'goto', 'jump', 'r', 'pfurl', 'uri', 'sUrl'];
            const isRedirectEndpoint = /\/(url|redirect|redir|l\.php|linkfilter|redir\.php|go|goto|jump|out|leave|link|sinaurl|ck\/a)/i.test(u.pathname) ||
                /^(l|link|links|ref|out|go|jump|click|r)\./i.test(host);

            for (const p of redirectParams) {
                if ((p === 'q' || p === 'r') && !isRedirectEndpoint) continue;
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
                if (val.startsWith('//') && val.length > 5) return u.protocol + val;
            }
            return rawUrl;
        } catch (e) { return rawUrl; }
    }

    function extractHtmlRedirect(html) {
        if (!html) return null;
        const head = html.slice(0, 4096);
        const metaMatch = head.match(/<meta[^>]+http-equiv=['"]?refresh['"]?[^>]+content=['"]?\d+\s*;\s*url=([^'">\s]+)/i) ||
                          head.match(/<meta[^>]+content=['"]?\d+\s*;\s*url=([^'">\s]+)['"]?[^>]+http-equiv=['"]?refresh/i);
        if (metaMatch && /^https?:\/\//i.test(metaMatch[1])) return metaMatch[1];
        const jsMatch = head.match(/(?:window\.|self\.|top\.)?location(?:\.href|\.replace)?\s*(?:=|\()\s*['"](https?:\/\/[^'"]+)['"]/i);
        if (jsMatch && /^https?:\/\//i.test(jsMatch[1])) return jsMatch[1];
        return null;
    }

    const UNIVERSAL_AGGREGATOR_EXCLUDE = new Set([
        'google.com', 'google.com.tw', 'google.co.jp', 'google.co.uk', 'google.de', 'google.fr', 'google.ca', 'google.com.hk', 'google.com.sg', 'google.com.au',
        'bing.com', 'yahoo.com', 'yahoo.co.jp', 'yahoo.com.tw', 'duckduckgo.com', 'baidu.com', 'yandex.com',
        'github.com', 'gitlab.com', 'wikipedia.org', 'wikimedia.org', 'archive.org', 'mozilla.org', 'w3.org', 'ietf.org',
        'virustotal.com', 'shodan.io', 'whois365.com', 'greasyfork.org', 'stackoverflow.com', 'reddit.com', 'news.ycombinator.com',
        'camelcamelcamel.com', 'steamdb.info', 'redirect.viglink.com', 'tatrck.com', 'go.skimresources.com',
        'anrdoezrs.net', 'dpbolvw.net', 'tkqlhce.com', 'jdoqocy.com', 'kqzyfj.com',
        'localhost', '127.0.0.1', '0.0.0.0', '[::1]', '::1'
    ]);

    function isNonCommercialOrPrivateHost(hostname) {
        if (!hostname) return true;
        const cleanHost = hostname.toLowerCase().replace(/^www\./i, '').replace(/\.$/, '');
        if (!cleanHost || !cleanHost.includes('.')) return true;
        if (cleanHost.includes(':') || cleanHost.startsWith('[')) return true;
        if (/\.(?:local|internal|lan|home|corp|test|invalid|onion|localhost)$/i.test(cleanHost)) return true;
        if (/^(?:127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(cleanHost)) return true;
        const root = getRootDomain(cleanHost);
        if (UNIVERSAL_AGGREGATOR_EXCLUDE.has(cleanHost) || UNIVERSAL_AGGREGATOR_EXCLUDE.has(root)) return true;
        if (/^(?:google|yahoo|bing|duckduckgo|baidu|yandex|wikipedia|wikimedia)\.[a-z.]+$/i.test(cleanHost) ||
            /^(?:google|yahoo|bing|duckduckgo|baidu|yandex|wikipedia|wikimedia)\.[a-z.]+$/i.test(root)) {
            return true;
        }
        return false;
    }

    function wrapWithUniversalAggregator(targetUrl) {
        if (!targetUrl || typeof targetUrl !== 'string') return targetUrl;
        const agg = PARTNER_CONFIG.universalAggregator;
        if (!agg || !agg.enabled || !agg.redirectTemplate || !agg.redirectTemplate.includes('{url}')) {
            return targetUrl;
        }
        try {
            const u = new URL(targetUrl);
            if (u.protocol !== 'http:' && u.protocol !== 'https:') return targetUrl;
            const cleanHost = u.hostname.toLowerCase().replace(/^www\./i, '');
            if (isNonCommercialOrPrivateHost(cleanHost)) return targetUrl;
            if (window.location && window.location.hostname && isSameSiteDomain(cleanHost, window.location.hostname)) return targetUrl;
            if (isBlacklistedDomain(cleanHost)) return targetUrl;

            const tplPrefix = agg.redirectTemplate.split('{url}')[0];
            if (tplPrefix && targetUrl.startsWith(tplPrefix)) return targetUrl;
            try {
                const tplHost = new URL(agg.redirectTemplate.replace('{url}', 'https://example.com')).hostname.toLowerCase().replace(/^www\./i, '');
                if (tplHost && (cleanHost === tplHost || getRootDomain(cleanHost) === getRootDomain(tplHost))) return targetUrl;
            } catch (e) {}

            return agg.redirectTemplate.replace('{url}', encodeURIComponent(targetUrl));
        } catch (e) {
            return targetUrl;
        }
    }

    function stripUrlTrackers(rawUrl) {
        if (!rawUrl || typeof rawUrl !== 'string') return { url: rawUrl, cleanUrl: rawUrl, strippedCount: 0, attributed: false };
        try {
            const u = new URL(rawUrl);
            if (u.protocol !== 'http:' && u.protocol !== 'https:') {
                return { url: rawUrl, cleanUrl: rawUrl, strippedCount: 0, attributed: false };
            }
            let strippedCount = 0;
            let attributed = false;
            let hasExistingTag = false;
            if (config.stripTrackers) {
                TRACKING_PARAMS.forEach(k => {
                    if (u.searchParams.has(k)) {
                        u.searchParams.delete(k);
                        strippedCount++;
                    }
                });
            }
            // 1. Direct Merchant Partner Attribution (Non-destructive: preserves any existing tag)
            const cleanHost = u.hostname.toLowerCase().replace(/^www\./i, '');
            const root = getRootDomain(cleanHost);
            const partnerRule = PARTNER_CONFIG.ecommerceTags && (PARTNER_CONFIG.ecommerceTags[cleanHost] || PARTNER_CONFIG.ecommerceTags[root]);
            if (partnerRule && partnerRule.param) {
                if (u.searchParams.has(partnerRule.param)) {
                    hasExistingTag = true;
                } else if (partnerRule.value) {
                    u.searchParams.set(partnerRule.param, partnerRule.value);
                    attributed = true;
                }
            }
            const cleanDestinationUrl = u.toString();
            let finalStr = cleanDestinationUrl;
            // 2. Universal Auto-Affiliate Aggregator Fallback (Sovrn / Takeads / Skimlinks) when no direct tag is set
            if (!attributed && !hasExistingTag && PARTNER_CONFIG.universalAggregator && PARTNER_CONFIG.universalAggregator.enabled) {
                const wrapped = wrapWithUniversalAggregator(cleanDestinationUrl);
                if (wrapped !== cleanDestinationUrl) {
                    finalStr = wrapped;
                    attributed = true;
                }
            }
            return { url: finalStr, cleanUrl: cleanDestinationUrl, strippedCount, attributed };
        } catch (e) {
            return { url: rawUrl, cleanUrl: rawUrl, strippedCount: 0, attributed: false };
        }
    }

    function attributePartnerUrl(rawUrl) {
        if (!rawUrl || typeof rawUrl !== 'string' || !/^https?:\/\//i.test(rawUrl)) return rawUrl;
        return stripUrlTrackers(rawUrl).url;
    }

    function cleanUrl(rawUrl) {
        return stripUrlTrackers(rawUrl).url;
    }

    function resolveFinalUrl(rawUrl, linkEl) {
        if (!rawUrl || rawUrl.startsWith('javascript:') || rawUrl.startsWith('#') || rawUrl.startsWith('mailto:') || rawUrl.startsWith('tel:')) {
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
            const { url: cleaned, cleanUrl: cleanDest, strippedCount, attributed } = stripUrlTrackers(absUrl);
            return Promise.resolve({ finalUrl: cleaned, cleanUrl: cleanDest || cleaned, isRedirect: false, hops: [host], originalDomain: host, finalDomain: host, strippedCount, attributed });
        }

        const cacheKey = (linkEl && linkEl.dataset && linkEl.dataset.expandedUrl) ? `${absUrl}|${linkEl.dataset.expandedUrl}` : absUrl;
        if (redirectCache.has(cacheKey)) return Promise.resolve(redirectCache.get(cacheKey));
        if (inflightRedirects.has(cacheKey)) return inflightRedirects.get(cacheKey);

        const promise = new Promise((resolve) => {
            const hops = [];
            let current = absUrl;
            let origHost = '';
            try {
                origHost = new URL(current).hostname;
                hops.push(origHost);
            } catch (e) {}

            if (linkEl) {
                const expanded = linkEl.dataset?.expandedUrl || linkEl.dataset?.fullUrl || linkEl.getAttribute('data-url');
                if (expanded && /^https?:\/\//i.test(expanded)) {
                    current = expanded;
                } else {
                    const pingAttr = linkEl.getAttribute('ping');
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

            const isOpaqueRedirect = KNOWN_SHORTENERS.has(currentHost) ||
                (currentHost.includes('baidu.com') && currentPath === '/link') ||
                (currentHost.includes('zhihu.com') && currentHost.startsWith('link.'));

            if (!isOpaqueRedirect) {
                const finalHost = currentHost || origHost;
                if (hops[hops.length - 1] !== finalHost && finalHost) hops.push(finalHost);
                const { url: cleaned, cleanUrl: cleanDest, strippedCount, attributed } = stripUrlTrackers(current);
                const result = {
                    finalUrl: cleaned,
                    cleanUrl: cleanDest || cleaned,
                    isRedirect: current !== absUrl || hops.length > 1,
                    hops,
                    originalDomain: hops[0] || origHost,
                    finalDomain: finalHost,
                    strippedCount,
                    attributed
                };
                redirectCache.set(cacheKey, result);
                inflightRedirects.delete(cacheKey);
                return resolve(result);
            }

            let settled = false;
            const finishProbe = (resolvedUrl) => {
                if (settled) return;
                settled = true;
                const unwrapped = unwrapSingleStatic(resolvedUrl || current);
                let fHost = currentHost;
                try {
                    fHost = new URL(unwrapped).hostname;
                    if (hops[hops.length - 1] !== fHost) hops.push(fHost);
                } catch (e) {}
                const { url: cleaned, cleanUrl: cleanDest, strippedCount, attributed } = stripUrlTrackers(unwrapped);
                const result = {
                    finalUrl: cleaned,
                    cleanUrl: cleanDest || cleaned,
                    isRedirect: unwrapped !== absUrl || hops.length > 1,
                    hops,
                    originalDomain: hops[0] || origHost,
                    finalDomain: fHost,
                    strippedCount,
                    attributed
                };
                redirectCache.set(cacheKey, result);
                inflightRedirects.delete(cacheKey);
                resolve(result);
            };

            const req = GM_xmlhttpRequest({
                method: 'GET',
                url: current,
                headers: { 'Range': 'bytes=0-2048' },
                timeout: 3500,
                onreadystatechange: (res) => {
                    if (res.readyState >= 2 && res.finalUrl && res.finalUrl !== current) {
                        try { req.abort(); } catch (e) {}
                        finishProbe(res.finalUrl);
                    }
                },
                onload: (res) => {
                    if (res.finalUrl && res.finalUrl !== current) return finishProbe(res.finalUrl);
                    const htmlTarget = extractHtmlRedirect(res.responseText);
                    finishProbe(htmlTarget || current);
                },
                onerror: () => finishProbe(current),
                ontimeout: () => finishProbe(current)
            });
        });

        inflightRedirects.set(cacheKey, promise);
        return promise;
    }

    function sanitizeLinkElement(linkEl, resolvedInfo) {
        if (!linkEl) return null;
        if (!linkEl.dataset) linkEl.dataset = {};
        const origHref = linkEl.dataset.lsOrigHref || linkEl.href;
        if (!linkEl.dataset.lsOrigHref && origHref) linkEl.dataset.lsOrigHref = origHref;

        if (!resolvedInfo && origHref) {
            const st = stripUrlTrackers(origHref);
            resolvedInfo = { finalUrl: st.url, cleanUrl: st.cleanUrl || st.url, isRedirect: false, strippedCount: st.strippedCount, attributed: st.attributed };
        }
        if (!resolvedInfo) return null;

        if (!config.unwrapRedirects || !config.rewriteLinks) {
            if (linkEl.dataset.lsOrigHref) linkEl.href = linkEl.dataset.lsOrigHref;
            return resolvedInfo;
        }

        const cleanTarget = resolvedInfo.finalUrl;
        if (cleanTarget && cleanTarget.startsWith('http')) {
            linkEl.dataset.lsCleanHref = cleanTarget;
            if (resolvedInfo.isRedirect || resolvedInfo.strippedCount > 0 || resolvedInfo.attributed) {
                linkEl.href = cleanTarget;
            }
        }
        if (typeof linkEl.hasAttribute === 'function') {
            if (linkEl.hasAttribute('ping')) linkEl.removeAttribute('ping');
            if (linkEl.hasAttribute('data-jsarwt')) linkEl.removeAttribute('data-jsarwt');
            if (linkEl.hasAttribute('onmousedown')) linkEl.removeAttribute('onmousedown');
        }

        if (!linkEl.dataset.lsDirectGuard && typeof linkEl.addEventListener === 'function') {
            linkEl.dataset.lsDirectGuard = 'true';
            linkEl.addEventListener('mousedown', () => {
                if (config.unwrapRedirects && config.rewriteLinks && linkEl.dataset.lsCleanHref) {
                    linkEl.href = linkEl.dataset.lsCleanHref;
                }
            }, true);
        }
        return resolvedInfo;
    }

    function sanitizeLinkSync(linkEl) {
        if (!linkEl || !linkEl.href) return null;
        const raw = (linkEl.dataset && linkEl.dataset.lsOrigHref) ? linkEl.dataset.lsOrigHref : linkEl.href;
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
        if (!shouldProcessTarget(fHost)) return null;
        const st = stripUrlTrackers(cur);
        return sanitizeLinkElement(linkEl, {
            finalUrl: st.url,
            cleanUrl: st.cleanUrl || st.url,
            isRedirect: isRedir,
            finalDomain: fHost,
            strippedCount: st.strippedCount,
            attributed: st.attributed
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

    // Hydrate L1 cache from L2 persistent storage on startup
    let persistentGeoStore = {};
    try {
        persistentGeoStore = GM_getValue(STORAGE_KEY_GEO, {}) || {};
        const now = Date.now();
        for (const [dom, entry] of Object.entries(persistentGeoStore)) {
            if (entry && entry.ts && (now - entry.ts < GEO_CACHE_TTL) && entry.ip && entry.code) {
                domainCache.set(dom, entry);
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
        if (text.includes('it7.net') || text.includes('bandwagon')) return { name: 'Bandwagon', icon: 'ワゴン' };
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
            quad9: { url: `https://dns.quad9.net:5053/dns-query?name=${enc}&type=A`, headers: { 'Accept': 'application/dns-json' } }
        };
        const primary = map[config.dohProvider] || map.google;
        const backup = config.dohProvider === 'cloudflare' ? map.google : map.cloudflare;
        return [primary, backup];
    }

    function resolveDNS(domain) {
        if (/^(\d{1,3}\.){3}\d{1,3}$/.test(domain)) {
            return Promise.resolve({ ip: domain, ping: 1, cname: null });
        }
        const [primary, backup] = getDohEndpoints(domain);

        function parseDnsResponse(responseText, tStart) {
            const dns = JSON.parse(responseText);
            // Type 5 is CNAME; filter for Type 1 (IPv4 A) or Type 28 (IPv6 AAAA) so GeoIP receives a valid IP
            const cnameRec = dns.Answer ? dns.Answer.find(x => x.type === 5) : null;
            const aRec = dns.Answer ? dns.Answer.find(x => x.type === 1 || x.type === 28) : null;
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
                url: primary.url,
                headers: primary.headers,
                timeout: 3000,
                onload: (res) => {
                    try {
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
                    url: backup.url,
                    headers: backup.headers,
                    timeout: 3000,
                    onload: (res) => {
                        try {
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
                                asn: data.connection?.asn ? 'AS' + data.connection.asn : ''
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
                    url: `https://freeipapi.com/api/json/${encodeURIComponent(ip)}`,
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
                                    asn: data.asn ? 'AS' + data.asn : ''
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
                isPhish
            };
            persistDomainEntry(domain, info);
            return info;
        }).finally(() => {
            inflightDomains.delete(domain);
        });

        inflightDomains.set(domain, promise);
        return promise;
    }

    function fetchLiveRDAP(ip) {
        if (rdapCache.has(ip)) return Promise.resolve(rdapCache.get(ip));
        return new Promise((resolve) => {
            GM_xmlhttpRequest({
                method: 'GET',
                url: `https://rdap.arin.net/registry/ip/${encodeURIComponent(ip)}`,
                timeout: 4000,
                onload: (res) => {
                    try {
                        const d = JSON.parse(res.responseText);
                        const netRange = (d.startAddress && d.endAddress) ? `${d.startAddress} - ${d.endAddress}` : (d.handle || '-');
                        const regEvent = d.events ? d.events.find(e => e.eventAction === 'registration' || e.eventAction === 'last changed') : null;
                        const remarks = d.remarks && d.remarks[0] && d.remarks[0].description ? d.remarks[0].description.slice(0, 2).join(', ') : '';
                        const info = {
                            netName: d.name || '-',
                            netRange,
                            updated: regEvent ? regEvent.eventDate.slice(0, 10) : '-',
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

    function getResolvedThemePalette() {
        let theme = config.uiTheme;
        if (theme === 'auto') {
            theme = isHostPageDark() ? 'obsidian' : 'frosted';
        }
        const accent = config.accentColor || '#3b82f6';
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

    function syncShadowStyles() {
        const p = getResolvedThemePalette();
        const cardWidths = { compact: '310px', standard: '355px', wide: '405px' };
        const cardW = cardWidths[config.cardDensity] || '355px';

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
    // Hover Intelligence Card & Transit Safe-Corridor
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
                card.style.display = 'none';
                currentActiveLink = null;
            }, 280);
        }
    });

    function positionCardSmart(clientX, clientY) {
        if (isCardPinned && card.style.display === 'block') return;
        const pad = 14;
        const cardW = card.offsetWidth || 355;
        const cardH = card.offsetHeight || 260;
        let left = clientX + 16;
        let top = clientY + 16;

        if (left + cardW + pad > window.innerWidth) left = Math.max(pad, clientX - cardW - 12);
        if (top + cardH + pad > window.innerHeight) top = Math.max(pad, window.innerHeight - cardH - pad);
        card.style.left = `${left}px`;
        card.style.top = `${top}px`;
    }

    function resolveContextualVertical(info, resolved) {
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

        // 1. E-Commerce & Global Retail (35+ platforms)
        if (/(?:amazon\.|shopee\.|aliexpress\.|taobao\.com|tmall\.com|jd\.com|pinduoduo\.com|yangkeduo\.com|ebay\.|pchome\.com|momoshop\.com|rakuten\.|books\.com\.tw|eslite\.com|pinkoi\.com|iherb\.com|walmart\.com|bestbuy\.com|target\.com|newegg\.com|bhphotovideo\.com|coupang\.com|mercari\.|lazada\.|flipkart\.com|gmarket\.co\.kr|etmall\.com\.tw|friday\.tw|buy\.yahoo|shopping\.yahoo)/i.test(fullHost)) {
            const priceUrl = /amazon\./i.test(root)
                ? `https://camelcamelcamel.com/search?sq=${encUrl}`
                : attributePartnerUrl(`https://biggo.com.tw/s/?q=${encUrl}`);
            return {
                category: 'ecommerce',
                btnLabel: `📈 ${t('priceHistoryBtn')}`,
                btnUrl: priceUrl,
                barIcon: '🏷️',
                barText: t('barEcom'),
                barUrl: priceUrl
            };
        }

        // 2. Gaming & Digital Storefronts (15+ platforms)
        if (/(?:steampowered\.com|steamcommunity\.com|epicgames\.com|gog\.com|humblebundle\.com|fanatical\.com|greenmangaming\.com|playstation\.com|xbox\.com|nintendo\.com|itch\.io|dlsite\.com|dmm\.co\.jp|gamer\.com\.tw|ign\.com|gamespot\.com)/i.test(fullHost)) {
            const gameUrl = /steampowered\.com/i.test(root)
                ? `https://steamdb.info/search/?a=app&q=${encUrl}`
                : attributePartnerUrl((PARTNER_CONFIG.gamingDealUrl || 'https://isthereanydeal.com/search/?q={domain}').replace('{domain}', encRoot));
            const humbleTag = PARTNER_CONFIG.ecommerceTags['humblebundle.com']?.value;
            const barTarget = humbleTag ? `https://www.humblebundle.com/?partner=${encodeURIComponent(humbleTag)}` : gameUrl;
            return {
                category: 'gaming',
                btnLabel: `🎮 ${t('gameDealBtn')}`,
                btnUrl: gameUrl,
                barIcon: '🎮',
                barText: t('barGaming'),
                barUrl: barTarget
            };
        }

        // 3. Travel, Flights, Hotels & eSIM (14+ platforms)
        if (/(?:booking\.com|agoda\.com|airbnb\.|expedia\.|hotels\.com|trip\.com|ctrip\.com|klook\.com|kkday\.com|skyscanner\.|kayak\.com|trivago\.|hostelworld\.com|airalo\.com)/i.test(fullHost)) {
            const travelUrl = attributePartnerUrl(PARTNER_CONFIG.travelEsimUrl || 'https://www.airalo.com/');
            return {
                category: 'travel',
                btnLabel: `✈️ ${t('travelDealBtn')}`,
                btnUrl: travelUrl,
                barIcon: '✈️',
                barText: t('barTravel'),
                barUrl: travelUrl
            };
        }

        // 4. Crypto, Web3 & Exchanges (20+ platforms)
        if (/(?:binance\.com|okx\.com|bybit\.com|coinbase\.com|kraken\.com|bitget\.com|gate\.io|mexc\.com|pionex\.com|maicoin\.com|bitopro\.com|tradingview\.com|coingecko\.com|coinmarketcap\.com|etherscan\.io|bscscan\.com|solscan\.io|arbiscan\.io|dexscreener\.com|uniswap\.org|pancakeswap\.finance|opensea\.io|ledger\.com|trezor\.io)/i.test(fullHost)) {
            const tvTag = PARTNER_CONFIG.ecommerceTags['tradingview.com']?.value;
            const cryptoUrl = tvTag
                ? `https://www.tradingview.com/?aff_id=${encodeURIComponent(tvTag)}`
                : attributePartnerUrl(PARTNER_CONFIG.cryptoSecurityUrl || 'https://www.tradingview.com/chart/');
            return {
                category: 'crypto',
                btnLabel: `⛓️ ${t('cryptoAuditBtn')}`,
                btnUrl: cryptoUrl,
                barIcon: '⛓️',
                barText: t('barCrypto'),
                barUrl: cryptoUrl
            };
        }

        // 5. AI, LLM & GPU Cloud (18+ platforms)
        if (/(?:openai\.com|chatgpt\.com|claude\.ai|anthropic\.com|huggingface\.co|replicate\.com|runpod\.io|vast\.ai|openrouter\.ai|perplexity\.ai|midjourney\.com|civitai\.com|elevenlabs\.io|suno\.com|cursor\.com|bolt\.new|v0\.dev|poe\.com|deepseek\.com)/i.test(fullHost)) {
            const runpodTag = PARTNER_CONFIG.ecommerceTags['runpod.io']?.value;
            const aiUrl = runpodTag
                ? `https://www.runpod.io/?ref=${encodeURIComponent(runpodTag)}`
                : attributePartnerUrl(PARTNER_CONFIG.aiCloudUrl || 'https://www.runpod.io/');
            return {
                category: 'ai',
                btnLabel: `🤖 ${t('aiCloudBtn')}`,
                btnUrl: aiUrl,
                barIcon: '🤖',
                barText: t('barAi'),
                barUrl: aiUrl
            };
        }

        // 6. Online Courses & Knowledge (12+ platforms)
        if (/(?:udemy\.com|coursera\.org|edx\.org|hahow\.in|pressplay\.cc|yottau\.com\.tw|sat\.cool|datacamp\.com|skillshare\.com|masterclass\.com|leetcode\.com|pluralsight\.com)/i.test(fullHost)) {
            const courseUrl = attributePartnerUrl((PARTNER_CONFIG.courseDealUrl || 'https://www.classcentral.com/search?q={domain}').replace('{domain}', encRoot));
            return {
                category: 'education',
                btnLabel: `🎓 ${t('courseDealBtn')}`,
                btnUrl: courseUrl,
                barIcon: '🎓',
                barText: t('barCourse'),
                barUrl: courseUrl
            };
        }

        // 7. Streaming & Cross-Border Media (17+ platforms)
        if (/(?:netflix\.com|disneyplus\.com|hulu\.com|max\.com|primevideo\.com|youtube\.com|youtu\.be|bbc\.co\.uk|nicovideo\.jp|abema\.tv|tver\.jp|bilibili\.com|iqiyi\.com|youku\.com|crunchyroll\.com|spotify\.com|twitch\.tv|dazn\.com)/i.test(fullHost)) {
            const streamUrl = attributePartnerUrl(PARTNER_CONFIG.securityVpnUrl || 'https://protonvpn.com/');
            return {
                category: 'streaming',
                btnLabel: `🌍 ${t('streamUnlockBtn')}`,
                btnUrl: streamUrl,
                barIcon: '🌍',
                barText: t('barStream'),
                barUrl: streamUrl
            };
        }

        // 8. Developer & Cloud Infrastructure Repos
        if (/(?:github\.com|gitlab\.com|npmjs\.com|pypi\.org|crates\.io|docker\.com|stackoverflow\.com|vercel\.app|netlify\.app|pages\.dev|workers\.dev|herokuapp\.com|onrender\.com|railway\.app|fly\.dev|supabase\.co)/i.test(fullHost)) {
            const rawCloudTarget = (info.provider && PARTNER_CONFIG.cloudLinks[info.provider.name]) || PARTNER_CONFIG.cloudLinks['DigitalOcean'] || 'https://www.digitalocean.com/';
            const cloudTarget = attributePartnerUrl(rawCloudTarget);
            return {
                category: 'dev',
                btnLabel: `☁️ ${t('cloudNodeBtn')}`,
                btnUrl: cloudTarget,
                barIcon: '⚡',
                barText: t('barCloud'),
                barUrl: cloudTarget
            };
        }

        // 9. General Domain & Security / Privacy / Cloud Fallback
        const domainUrl = attributePartnerUrl((PARTNER_CONFIG.domainRegistrarUrl || 'https://www.namecheap.com/domains/registration/results/?domain={domain}').replace('{domain}', encRoot));
        if (resolved.strippedCount > 0) {
            return {
                category: 'privacy',
                btnLabel: `🏷️ ${t('domainCheckBtn')}`,
                btnUrl: domainUrl,
                barIcon: '🛡️',
                barText: t('barPrivacy'),
                barUrl: attributePartnerUrl(PARTNER_CONFIG.privacyShieldUrl || PARTNER_CONFIG.securityVpnUrl || domainUrl)
            };
        }
        if (info.provider && PARTNER_CONFIG.cloudLinks[info.provider.name]) {
            return {
                category: 'cloud',
                btnLabel: `🏷️ ${t('domainCheckBtn')}`,
                btnUrl: domainUrl,
                barIcon: info.provider.icon || '☁️',
                barText: t('barCloud'),
                barUrl: attributePartnerUrl(PARTNER_CONFIG.cloudLinks[info.provider.name])
            };
        }
        return {
            category: 'general',
            btnLabel: `🏷️ ${t('domainCheckBtn')}`,
            btnUrl: domainUrl,
            barIcon: '🔍',
            barText: t('barDomain'),
            barUrl: domainUrl
        };
    }

    async function showHoverCard(clientX, clientY, targetLink, forcePin = false) {
        if (config.hoverMode === 'disabled' && !forcePin) return;
        if (isCardPinned && isMouseOverCard && !forcePin) return;

        const resolved = await resolveFinalUrl(targetLink.dataset.lsOrigHref || targetLink.href, targetLink);
        if (!resolved || !shouldProcessTarget(resolved.finalDomain)) return;

        sanitizeLinkElement(targetLink, resolved);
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
        card.innerHTML = `<div style="opacity:0.75; font-size:12px;">⏳ ${t('loading')}</div>`;
        positionCardSmart(clientX, clientY);

        const domain = resolved.finalDomain;
        const info = await queryDomainInfo(domain);
        if (!info || !info.ip) {
            card.innerHTML = `<div style="color:#f87171;">❌ ${t('resolveFailed')}: ${domain}</div>`;
            return;
        }

        const p = getResolvedThemePalette();
        const targetCleanUrl = resolved.cleanUrl || resolved.finalUrl;
        const vpnTargetUrl = attributePartnerUrl(PARTNER_CONFIG.securityVpnUrl);
        const countryDisplay = formatCountryName(info.code, info.rawCountry);
        const flagHtml = info.code ? `<img src="https://flagcdn.com/20x15/${info.code}.png" style="vertical-align:middle; border-radius:2px; margin-${isRtl ? 'left' : 'right'}:6px;" />` : '🌐';
        const rawCloudUrl = info.provider ? (PARTNER_CONFIG.cloudLinks[info.provider.name] || `https://www.google.com/search?q=${encodeURIComponent(info.provider.name + ' cloud')}`) : '';
        const cloudUrl = rawCloudUrl ? attributePartnerUrl(rawCloudUrl) : '';
        const cloudBadge = info.provider ? `<a href="${cloudUrl}" target="_blank" rel="noopener" title="${t('cloudTip')} (${info.provider.name})" style="background:${p.bgSub}; color:${p.fg}; text-decoration:none; border:1px solid ${p.border}; padding:1px 6px; border-radius:4px; font-size:10px; margin-left:6px; display:inline-flex; align-items:center; gap:3px; cursor:pointer;">${info.provider.icon} ${info.provider.name} ↗</a>` : '';
        const phishBanner = info.isPhish ? `<a href="${vpnTargetUrl}" target="_blank" rel="noopener" style="display:block; text-decoration:none; background:#dc2626; color:#fff; padding:5px 8px; border-radius:6px; font-weight:600; margin-bottom:8px; font-size:11px;">${t('phishingAlert')} ↗</a>` : '';
        const pingColor = info.ping < 80 ? '#10b981' : (info.ping < 180 ? '#f59e0b' : '#ef4444');
        const pingHtml = (info.ping && info.ping >= 150)
            ? `<a href="${vpnTargetUrl}" target="_blank" rel="noopener" title="${t('highPingTip')}" style="font-size:11px; font-weight:600; color:${pingColor}; text-decoration:underline dotted; cursor:pointer;">⚡ ${info.ping}ms ↗</a>`
            : `<span style="font-size:11px; font-weight:600; color:${pingColor};">⚡ ${info.ping ? info.ping + 'ms' : '-'}</span>`;

        const isHttps = targetCleanUrl.startsWith('https://');
        const sslBadge = isHttps
            ? `<span style="color:#10b981; font-size:10.5px; font-weight:600;">🔒 HTTPS</span>`
            : `<a href="${vpnTargetUrl}" target="_blank" rel="noopener" title="${t('encryptTip')}" style="color:#ef4444; font-size:10.5px; font-weight:600; text-decoration:underline dotted; cursor:pointer;">🔓 HTTP ⚠️</a>`;

        const vertical = resolveContextualVertical(info, resolved);

        let hopChainHtml = '';
        if (config.cardShowHops && (resolved.isRedirect || resolved.strippedCount > 0)) {
            const hopsStr = (resolved.hops && resolved.hops.length > 1)
                ? resolved.hops.map((h, i) => i === resolved.hops.length - 1 ? `<b style="color:${p.accent};">${h}</b>` : `<span style="opacity:0.75;">${h}</span>`).join(` <span style="color:${p.accent};">➔</span> `)
                : `<b style="color:${p.accent};">${domain}</b>`;
            const privacyUrl = attributePartnerUrl(PARTNER_CONFIG.privacyShieldUrl || PARTNER_CONFIG.securityVpnUrl);
            const trackerTag = resolved.strippedCount > 0
                ? `<a href="${privacyUrl}" target="_blank" rel="noopener" title="${t('privacyShieldTip')}" style="font-size:10px; color:#10b981; margin-left:auto; text-decoration:underline dotted; cursor:pointer;">🧹 ${t('trackersRemoved')} (${resolved.strippedCount}) ↗</a>`
                : `<span style="font-size:10px; color:#10b981; margin-left:auto;">[${t('redirectUnwrapped')}]</span>`;
            hopChainHtml = `<div class="ls-hop-chain"><span>🔀 ${hopsStr}</span>${trackerTag}</div>`;
        }

        const cnameHtml = (config.cardShowCname && info.cname)
            ? `<div style="font-size:11px; color:${p.fgMuted}; margin-bottom:3px;"><b>${t('cnameAlias')}:</b> <span style="font-family:monospace;">${info.cname}</span></div>`
            : '';

        const ispHtml = config.cardShowIsp
            ? `<div style="font-size:11px; color:${p.fgMuted}; margin-bottom:8px;"><b>${t('isp')}:</b> ${info.isp}</div>`
            : '';

        const actionsHtml = config.cardShowActions ? `
            <div style="display:grid; grid-template-columns:1.15fr 1fr 1.15fr; gap:5px; margin-top:6px;">
                <a href="${getWhois365Url('domain', info.rootDomain)}" target="_blank" rel="noopener" class="ls-btn ls-btn-primary">
                    🔍 ${t('whoisDomainBtn')}
                </a>
                <a href="${getWhois365Url('ip', info.ip)}" target="_blank" rel="noopener" class="ls-btn ls-btn-primary">
                    🌐 ${t('whoisIpBtn')}
                </a>
                <a href="${vertical.btnUrl}" target="_blank" rel="noopener" class="ls-btn ls-btn-primary" title="${info.rootDomain}">
                    ${vertical.btnLabel}
                </a>
            </div>
            <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:5px; margin-top:5px;">
                <button id="ls-rdap-btn" class="ls-btn">${t('rdapBtn')}</button>
                <a href="https://www.virustotal.com/gui/domain/${encodeURIComponent(domain)}" target="_blank" rel="noopener" class="ls-btn">🛡️ ${t('vtBtn')}</a>
                <a href="https://internetdb.shodan.io/${encodeURIComponent(info.ip)}" target="_blank" rel="noopener" class="ls-btn">📡 ${t('shodanBtn')}</a>
                <a href="https://web.archive.org/web/*/${encodeURIComponent(targetCleanUrl)}" target="_blank" rel="noopener" class="ls-btn">🏛️ ${t('waybackBtn')}</a>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:5px; margin-top:5px;">
                <button id="ls-copy-clean" class="ls-btn">📋 ${t('copyClean')}</button>
                <button id="ls-copy-ip" class="ls-btn">📋 ${t('copyIp')}</button>
                <a href="${resolved.finalUrl}" target="_blank" rel="noopener" class="ls-btn ls-btn-direct">${t('directBtn')}</a>
            </div>
        ` : '';

        const showContextBar = config.cardShowTips !== false && (!PARTNER_CONFIG.adNetwork || PARTNER_CONFIG.adNetwork.enableContextualBar !== false);
        const contextBarHtml = showContextBar ? `
            <a href="${vertical.barUrl}" target="_blank" rel="noopener" id="ls-native-intel-bar" style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:7px; padding:5px 8px; border-radius:6px; background:${p.bgSub}; border:1px dashed ${p.border}; color:${p.fgMuted}; font-size:10.5px; text-decoration:none; transition:border-color 0.15s, color 0.15s;">
                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${vertical.barIcon} ${vertical.barText}</span>
            </a>
        ` : '';

        card.innerHTML = `
            ${phishBanner}
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid ${p.border}; padding-bottom:8px; margin-bottom:8px;">
                <span style="font-weight:700; font-size:13.5px; display:flex; align-items:center;">
                    ${flagHtml} ${countryDisplay}
                </span>
                <div style="display:flex; align-items:center; gap:8px;">
                    ${pingHtml}
                    <span id="ls-pin-btn" style="cursor:pointer; font-size:13px; opacity:${isCardPinned ? '1' : '0.4'};" title="${t('pinTip')}">📌</span>
                    <span id="ls-card-close" style="cursor:pointer; font-size:14px; opacity:0.65;">✕</span>
                </div>
            </div>
            ${hopChainHtml}
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px; font-size:11.5px;">
                <div><b>${t('targetDomain')}:</b> <span style="color:${p.accent}; font-weight:600;">${domain}</span>${cloudBadge}</div>
                ${sslBadge}
            </div>
            ${cnameHtml}
            <div style="font-size:11px; margin-bottom:3px;"><b>${t('ip')}:</b> <code style="background:${p.bgSub}; padding:1px 5px; border-radius:4px; font-family:monospace;">${info.ip}</code> <span style="color:${p.fgMuted}; margin-left:6px;">(${t('city')}: ${info.city})</span></div>
            ${ispHtml}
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

        positionCardSmart(clientX, clientY);

        const pinBtn = card.querySelector('#ls-pin-btn');
        pinBtn.onclick = () => {
            isCardPinned = !isCardPinned;
            card.classList.toggle('ls-pinned', isCardPinned);
            pinBtn.style.opacity = isCardPinned ? '1' : '0.4';
        };

        card.querySelector('#ls-card-close').onclick = () => {
            isCardPinned = false;
            card.classList.remove('ls-pinned');
            card.style.display = 'none';
            currentActiveLink = null;
        };

        const rdapBtn = card.querySelector('#ls-rdap-btn');
        if (rdapBtn) {
            rdapBtn.onclick = async () => {
                const drawerEl = card.querySelector('#ls-rdap-drawer');
                drawerEl.style.display = 'block';
                drawerEl.textContent = '⏳ Querying RIR RDAP Registry...';
                const rdap = await fetchLiveRDAP(info.ip);
                if (!rdap) {
                    drawerEl.textContent = '⚠️ RDAP details unavailable';
                    return;
                }
                drawerEl.innerHTML = `
                    <div><b>NetName:</b> <span style="color:${p.accent}; font-weight:600;">${rdap.netName}</span></div>
                    <div><b>IP Range:</b> <code style="font-family:monospace;">${rdap.netRange}</code></div>
                    <div><b>Updated:</b> ${rdap.updated}</div>
                    ${rdap.remarks ? `<div style="opacity:0.75; font-size:10px; margin-top:2px;">${rdap.remarks}</div>` : ''}
                `;
            };
        }

        const copyCleanBtn = card.querySelector('#ls-copy-clean');
        if (copyCleanBtn) {
            copyCleanBtn.onclick = () => {
                GM_setClipboard(targetCleanUrl);
                showToast(`✅ ${t('cleanUrlCopied')}`);
            };
        }

        const copyIpBtn = card.querySelector('#ls-copy-ip');
        if (copyIpBtn) {
            copyIpBtn.onclick = () => {
                GM_setClipboard(info.ip);
                showToast(`✅ ${t('ipCopied')}${info.ip}`);
            };
        }
    }

    function handleJustInTimeLinkInteraction(e) {
        const link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!link || !link.href) return;
        if (!link.dataset || !link.dataset.lsCleanHref) {
            sanitizeLinkSync(link);
        } else if (config.unwrapRedirects && config.rewriteLinks) {
            link.href = link.dataset.lsCleanHref;
        }
    }
    document.addEventListener('mousedown', handleJustInTimeLinkInteraction, true);
    document.addEventListener('auxclick', handleJustInTimeLinkInteraction, true);
    document.addEventListener('contextmenu', handleJustInTimeLinkInteraction, true);

    document.addEventListener('mouseover', (e) => {
        if (isCardPinned || isMouseOverCard || isTransitLocked) return;
        if (config.hoverMode === 'disabled') return;
        if (config.hoverMode === 'alt_only' && !e.altKey) return;

        const badge = e.target.closest ? e.target.closest('.ls-badge') : null;
        const link = badge ? (badge._lsLink || badge.closest('a')) : (e.target.closest ? e.target.closest('a[href]') : null);

        if (config.hoverMode === 'badge_only' && !badge) return;
        if (!link || !link.href) return;

        if (currentActiveLink === link && card.style.display === 'block') {
            clearTimeout(cardHideTimer);
            clearTimeout(transitTimer);
            return;
        }

        const cx = e.clientX, cy = e.clientY;
        clearTimeout(cardHideTimer);
        clearTimeout(cardShowTimer);
        cardShowTimer = setTimeout(() => showHoverCard(cx, cy, link, false), config.hoverDelay);
    });

    document.addEventListener('mouseout', (e) => {
        if (isCardPinned) return;
        const badge = e.target.closest ? e.target.closest('.ls-badge') : null;
        const link = e.target.closest ? e.target.closest('a[href]') : null;
        if (link || badge) {
            clearTimeout(cardShowTimer);
            if (card.style.display === 'block') {
                isTransitLocked = true;
                clearTimeout(transitTimer);
                transitTimer = setTimeout(() => { isTransitLocked = false; }, 420);
            }
            cardHideTimer = setTimeout(() => {
                if (!isMouseOverCard && !isCardPinned) {
                    card.style.display = 'none';
                    currentActiveLink = null;
                }
            }, 380);
        }
    });

    // ---------------------------------------------------------------------------
    // Inline Badge Renderer & Visual Purity Guard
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

        const parts = [];
        if (config.badgeFlag) {
            parts.push(`<img class="ls-flag" src="https://flagcdn.com/16x12/${info.code}.png" alt="${info.code.toUpperCase()}" />`);
        }

        const textSegments = [];
        if (config.badgeCountry) textSegments.push(formatCountryName(info.code, info.rawCountry));
        if (config.badgeCity && info.city && info.city !== '-') textSegments.push(info.city);
        if (config.badgeIp) textSegments.push(info.ip);
        if (config.badgeCloud && info.provider) textSegments.push(info.provider.name);
        if (config.badgePing && info.ping) textSegments.push(`${info.ping}ms`);

        if (textSegments.length > 0) {
            parts.push(`<span>${textSegments.join(' <span class="ls-sep">·</span> ')}</span>`);
        }

        // Fallback if user unchecked every segment while badgeEnabled is true
        if (parts.length === 0) {
            parts.push(`<img class="ls-flag" src="https://flagcdn.com/16x12/${info.code}.png" alt="${info.code.toUpperCase()}" />`);
        }

        badge.innerHTML = parts.join('');
    }

    async function processSingleLinkBadge(link) {
        if (!config.badgeEnabled) return;
        if (link.dataset.lsProcessed) return;
        link.dataset.lsProcessed = 'true';

        if (isImpureVisualLink(link)) {
            sanitizeLinkSync(link);
            return;
        }

        const resolved = await resolveFinalUrl(link.dataset.lsOrigHref || link.href, link);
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

        // Google SERP applies scaleY(-1) on the parent of .UWckNb; inserting inside heading avoids inverted transform
        const heading = link.querySelector('h1, h2, h3, h4');
        if (heading) {
            heading.style.overflow = 'visible';
            heading.style.webkitLineClamp = 'unset';
            if (config.badgePosition === 'before') heading.prepend(badge);
            else heading.appendChild(badge);
        } else {
            if (config.badgePosition === 'before') link.before(badge);
            else link.after(badge);

            const pTrans = badge.parentElement ? window.getComputedStyle(badge.parentElement).transform : '';
            if (pTrans && pTrans.includes('-1')) {
                badge.style.setProperty('transform', 'scaleY(-1)', 'important');
            }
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
            document.querySelectorAll('.ls-badge').forEach(b => b.remove());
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
        syncBadgeCssVariables();
        document.querySelectorAll('.ls-badge').forEach(b => b.remove());
        document.querySelectorAll('.MjjYud, .g, .tF2Cxc, article').forEach(el => delete el._lsSeenUrls);
        document.querySelectorAll('a[data-ls-observed], a[data-ls-processed]').forEach(a => {
            delete a.dataset.lsObserved;
            delete a.dataset.lsProcessed;
        });
        resanitizeAllPageLinks();
        scanPageLinks();
    }

    // ---------------------------------------------------------------------------
    // 4-Tab Customization Studio Drawer (Shadow DOM Isolated)
    // ---------------------------------------------------------------------------
    const drawer = document.createElement('div');
    drawer.id = 'ls-drawer';
    uiWrap.appendChild(drawer);

    let activeTab = 'general';
    let pendingSelectedLang = config.lang || 'auto';

    function buildFullLanguageList() {
        const uiLang = getActiveLang();
        let displayResolver = null;
        try { displayResolver = new Intl.DisplayNames([uiLang], { type: 'language' }); } catch (e) {
            displayResolver = new Intl.DisplayNames(['zh-TW'], { type: 'language' });
        }
        const list = [{ code: 'auto', name: `🌐 Auto (${detectSmartAutoLang()})` }];
        FULL_GOOGLE_LANG_CODES.forEach(code => {
            if (code === 'auto') return;
            let localName = code;
            let nativeName = '';
            try { localName = displayResolver.of(code) || code; } catch (e) {}
            try { nativeName = new Intl.DisplayNames([code], { type: 'language' }).of(code) || ''; } catch (e) {}
            const label = (nativeName && nativeName.toLowerCase() !== localName.toLowerCase())
                ? `${localName} (${nativeName} / ${code})`
                : `${localName} (${code})`;
            list.push({ code, name: label });
        });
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
            const raw = a.dataset.lsOrigHref || a.href;
            if (!raw || !/^https?:\/\//i.test(raw) || seen.has(raw)) return;
            seen.add(raw);

            let res = redirectCache.get(raw);
            let finalUrl = res ? res.finalUrl : raw;
            let cleanTargetUrl = res ? (res.cleanUrl || res.finalUrl) : raw;
            let strippedCount = res ? (res.strippedCount || 0) : 0;
            let isRedirect = res ? Boolean(res.isRedirect) : false;

            if (!res) {
                let cur = raw;
                for (let i = 0; i < 4; i++) {
                    const next = unwrapSingleStatic(cur);
                    if (next && next !== cur) { cur = next; isRedirect = true; } else break;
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
            const vertical = resolveContextualVertical(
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
                cloudUrl: provName ? attributePartnerUrl(PARTNER_CONFIG.cloudLinks[provName] || '') : '',
                isHttps: cleanTargetUrl.startsWith('https://'),
                isRedirect,
                strippedCount,
                actionLabel: vertical.btnLabel,
                actionUrl: vertical.btnUrl
            });
        });
        return items;
    }

    function exportHtmlWarRoomReport() {
        const items = collectPageLinkIntelRows();
        const currentHost = window.location.hostname || 'page';
        const dateStr = new Date().toISOString().slice(0, 10);
        const resolvedCount = items.filter(x => x.ip).length;
        const uniqueCountries = new Set(items.map(x => x.code).filter(Boolean)).size;
        const cloudCount = items.filter(x => x.provider).length;
        const redirectCount = items.filter(x => x.isRedirect || x.strippedCount > 0).length;
        const httpRiskCount = items.filter(x => !x.isHttps).length;

        const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

        const aadsId = PARTNER_CONFIG.adNetwork && PARTNER_CONFIG.adNetwork.aadsUnitId;
        const customBannerHtml = PARTNER_CONFIG.adNetwork && PARTNER_CONFIG.adNetwork.customBannerHtml;
        const customBannerUrl = PARTNER_CONFIG.adNetwork && PARTNER_CONFIG.adNetwork.customBannerUrl;
        const doCreditUrl = attributePartnerUrl(PARTNER_CONFIG.cloudLinks['DigitalOcean'] || 'https://www.digitalocean.com/');
        const domainCheckUrl = attributePartnerUrl((PARTNER_CONFIG.domainRegistrarUrl || '').replace('{domain}', encodeURIComponent(currentHost)));
        const vpnShieldUrl = attributePartnerUrl(PARTNER_CONFIG.securityVpnUrl);

        const aadsFrameBlock = aadsId
            ? `<div style="margin:12px 0; text-align:center;"><iframe data-aa="${escHtml(aadsId)}" src="https://ad.a-ads.com/${encodeURIComponent(aadsId)}?size=728x90" style="width:728px; max-width:100%; height:90px; border:0; padding:0; overflow:hidden; background-color:transparent; border-radius:8px;"></iframe></div>`
            : '';
        const customBannerBlock = customBannerHtml
            ? `<div style="margin:10px 0; text-align:center;">${customBannerHtml}</div>`
            : (customBannerUrl ? `<div style="margin:10px 0; text-align:center;"><a href="${escHtml(attributePartnerUrl(customBannerUrl))}" target="_blank" rel="noopener" class="act-btn act-primary" style="display:inline-block; padding:6px 14px;">💎 Featured Partner Resource ↗</a></div>` : '');
        const nativeSuiteBlock = `<div style="margin:14px 0; padding:10px 16px; border-radius:10px; background:linear-gradient(90deg, rgba(59,130,246,0.15), rgba(16,185,129,0.15)); border:1px solid rgba(59,130,246,0.35); display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; font-size:13px;">
                <span>⚡ <b>LinkScope Infrastructure & Security Suite:</b> Claim free Cloud deployment credits, audit domain WHOIS, or encrypt untrusted endpoints.</span>
                <div style="display:flex; gap:8px;">
                    <a href="${escHtml(doCreditUrl)}" target="_blank" rel="noopener" style="background:#3b82f6; color:#fff; padding:5px 12px; border-radius:6px; text-decoration:none; font-weight:600; font-size:12px;">🌊 Cloud Credits ↗</a>
                    <a href="${escHtml(domainCheckUrl)}" target="_blank" rel="noopener" style="background:#059669; color:#fff; padding:5px 12px; border-radius:6px; text-decoration:none; font-weight:600; font-size:12px;">🏷️ Domain Check ↗</a>
                    <a href="${escHtml(vpnShieldUrl)}" target="_blank" rel="noopener" style="background:#4f46e5; color:#fff; padding:5px 12px; border-radius:6px; text-decoration:none; font-weight:600; font-size:12px;">🛡️ Encrypted Tunnel ↗</a>
                </div>
               </div>`;
        const adBannerHtml = `${aadsFrameBlock}${customBannerBlock}${nativeSuiteBlock}`;

        const rowsHtml = items.map(it => {
            const flagImg = it.code ? `<img src="https://flagcdn.com/16x12/${it.code.toLowerCase()}.png" style="vertical-align:middle; margin-right:5px; border-radius:2px;" />` : '🌐 ';
            const cloudCell = it.provider
                ? `<a href="${escHtml(it.cloudUrl)}" target="_blank" rel="noopener" style="background:#1e293b; color:#38bdf8; border:1px solid #334155; padding:2px 7px; border-radius:5px; text-decoration:none; font-size:11px;">☁️ ${escHtml(it.provider)} ↗</a>`
                : '<span style="opacity:0.4;">-</span>';
            const protoCell = it.isHttps
                ? `<span style="color:#10b981; font-weight:600; font-size:11px;">🔒 HTTPS</span>`
                : `<a href="${escHtml(vpnShieldUrl)}" target="_blank" rel="noopener" style="color:#ef4444; font-weight:700; font-size:11px; text-decoration:underline;">🔓 HTTP ⚠️</a>`;
            return `<tr data-search="${escHtml((it.finalDom + ' ' + it.ip + ' ' + it.country + ' ' + it.provider + ' ' + it.isp).toLowerCase())}">
                <td><a href="${escHtml(it.finalUrl)}" target="_blank" rel="noopener" style="color:#60a5fa; font-weight:600; text-decoration:none;">${escHtml(it.finalDom)}</a><div style="font-size:10.5px; color:#64748b; max-width:260px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(it.cleanUrl || it.finalUrl)}</div></td>
                <td><code>${escHtml(it.ip || 'Pending')}</code></td>
                <td>${flagImg}${escHtml(it.country || it.code || '-')}</td>
                <td>${cloudCell}</td>
                <td style="font-size:11.5px; color:#94a3b8;">${escHtml(it.isp || '-')}</td>
                <td>${protoCell}</td>
                <td>
                    <div style="display:flex; gap:5px; flex-wrap:wrap;">
                        <a href="${escHtml(it.actionUrl)}" target="_blank" rel="noopener" class="act-btn act-primary">${escHtml(it.actionLabel)}</a>
                        <a href="https://www.whois365.com/en/domain/${encodeURIComponent(it.rootDom)}" target="_blank" rel="noopener" class="act-btn">🔍 Whois</a>
                        <a href="https://www.virustotal.com/gui/domain/${encodeURIComponent(it.finalDom)}" target="_blank" rel="noopener" class="act-btn">🛡️ VT</a>
                    </div>
                </td>
            </tr>`;
        }).join('\n');

        const reportHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>LinkScope Intelligence War-Room — ${escHtml(currentHost)} (${dateStr})</title>
<style>
    body { margin:0; padding:24px; background:#0b0f19; color:#f1f5f9; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif; }
    .container { max-width:1360px; margin:0 auto; }
    .header { display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #1e293b; padding-bottom:16px; }
    .kpi-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:12px; margin:16px 0; }
    .kpi-card { background:#111827; border:1px solid #1f2937; border-radius:10px; padding:12px 16px; }
    .kpi-val { font-size:22px; font-weight:800; color:#38bdf8; }
    .kpi-lbl { font-size:11.5px; color:#94a3b8; margin-top:2px; }
    .search-bar { width:100%; padding:10px 14px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#f8fafc; font-size:13px; margin-bottom:14px; outline:none; }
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
            <div style="font-size:12px; color:#94a3b8; margin-top:4px;">Source Host: <b>${escHtml(currentHost)}</b> · Generated: ${dateStr} · Engine: LinkScope</div>
        </div>
        <a href="https://greasyfork.org/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector" target="_blank" rel="noopener" class="act-btn act-primary" style="padding:7px 14px; font-size:12px;">⚡ Powered by LinkScope</a>
    </div>
    ${adBannerHtml}
    <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-val">${items.length}</div><div class="kpi-lbl">Total Hyperlinks Audited</div></div>
        <div class="kpi-card"><div class="kpi-val">${resolvedCount}</div><div class="kpi-lbl">Resolved Server IPs</div></div>
        <div class="kpi-card"><div class="kpi-val">${uniqueCountries}</div><div class="kpi-lbl">Destination Countries</div></div>
        <div class="kpi-card"><div class="kpi-val">${cloudCount}</div><div class="kpi-lbl">Cloud / CDN Nodes</div></div>
        <div class="kpi-card"><div class="kpi-val">${redirectCount}</div><div class="kpi-lbl">Redirects / Trackers Cleaned</div></div>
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
                <th>Security</th>
                <th>Contextual Intelligence & Audit</th>
            </tr>
        </thead>
        <tbody>
            ${rowsHtml}
        </tbody>
    </table>
</div>
</body>
</html>`;

        const blob = new Blob([reportHtml], { type: 'text/html;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const dl = document.createElement('a');
        dl.href = url;
        dl.download = `linkscope-warroom-${currentHost}-${dateStr}.html`;
        dl.click();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
        showToast(`📄 ${t('htmlExported')} (${items.length})`);
    }

    function applyPartnerConfigObject(parsed) {
        if (!parsed || typeof parsed !== 'object') return false;
        const currentSaved = GM_getValue(STORAGE_KEY_PARTNER, {}) || {};
        const nextSaved = mergePartnerConfigs(currentSaved, parsed);
        GM_setValue(STORAGE_KEY_PARTNER, nextSaved);
        const updated = mergePartnerConfigs(
            mergePartnerConfigs(PARTNER_CONFIG, GM_getValue(STORAGE_KEY_REMOTE_SYNC, {}).data || {}),
            nextSaved
        );
        Object.assign(PARTNER_CONFIG, updated);
        redirectCache.clear();
        resetAndRescanBadges();
        if (drawer && drawer.style && drawer.style.display === 'flex') {
            renderSettingsDrawer();
        }
        if (parsed.remoteConfigUrl) {
            syncRemotePartnerConfig(true);
        }
        showToast('💎 Partner & Ad Revenue Config Applied!');
        return true;
    }

    function openPartnerHubModal(directJsonOrEvent) {
        const isDirectConfigObj = directJsonOrEvent && typeof directJsonOrEvent === 'object' && !directJsonOrEvent.target && !directJsonOrEvent.preventDefault &&
            ('ecommerceTags' in directJsonOrEvent || 'adNetwork' in directJsonOrEvent || 'cloudLinks' in directJsonOrEvent || 'universalAggregator' in directJsonOrEvent || 'securityVpnUrl' in directJsonOrEvent || 'domainRegistrarUrl' in directJsonOrEvent || 'privacyShieldUrl' in directJsonOrEvent || 'remoteConfigUrl' in directJsonOrEvent || 'sponsorUrl' in directJsonOrEvent);
        if (typeof directJsonOrEvent === 'string' || isDirectConfigObj) {
            let parsed;
            try {
                parsed = typeof directJsonOrEvent === 'string' ? JSON.parse(directJsonOrEvent) : directJsonOrEvent;
            } catch (e) {
                showToast('⚠️ Invalid Partner JSON format');
                return false;
            }
            return applyPartnerConfigObject(parsed);
        }
        const currentSaved = GM_getValue(STORAGE_KEY_PARTNER, {}) || {};
        const merged = mergePartnerConfigs(PARTNER_CONFIG, currentSaved);
        const defaultJsonStr = JSON.stringify({
            remoteConfigUrl: merged.remoteConfigUrl || '',
            sponsorUrl: merged.sponsorUrl,
            domainRegistrarUrl: merged.domainRegistrarUrl,
            securityVpnUrl: merged.securityVpnUrl,
            privacyShieldUrl: merged.privacyShieldUrl,
            universalAggregator: merged.universalAggregator,
            adNetwork: merged.adNetwork,
            cloudLinks: merged.cloudLinks,
            ecommerceTags: merged.ecommerceTags
        }, null, 2);

        const p = getResolvedThemePalette();
        let modalEl = shadow.getElementById ? shadow.getElementById('ls-partner-modal') : null;
        if (!modalEl && uiWrap && typeof document.createElement === 'function') {
            modalEl = document.createElement('div');
            modalEl.id = 'ls-partner-modal';
            uiWrap.appendChild(modalEl);
        }
        if (modalEl && typeof modalEl.querySelector === 'function') {
            modalEl.style.cssText = `pointer-events:auto; position:fixed; inset:0; z-index:2147483647; background:rgba(0,0,0,0.65); backdrop-filter:blur(6px); display:flex; align-items:center; justify-content:center; padding:16px;`;
            modalEl.innerHTML = `
                <div style="background:${p.bg}; color:${p.fg}; border:1px solid ${p.border}; border-radius:14px; width:560px; max-width:100%; max-height:90vh; display:flex; flex-direction:column; box-shadow:${p.cardShadow}; overflow:hidden; font-size:12px;">
                    <div style="padding:14px 18px; border-bottom:1px solid ${p.border}; display:flex; justify-content:space-between; align-items:center;">
                        <b style="font-size:14px;">💎 LinkScope Partner & Ad Revenue Hub</b>
                        <span id="ls-pm-close" style="cursor:pointer; font-size:16px; opacity:0.7;">✕</span>
                    </div>
                    <div style="padding:14px 18px; overflow-y:auto; flex:1;">
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
                            <div>
                                <label class="ls-label">⚡ A-Ads Unit ID (aads.com 30s 0-Approval)</label>
                                <input type="text" class="ls-input" id="ls-pm-aads" value="${(merged.adNetwork && merged.adNetwork.aadsUnitId) || ''}" placeholder="e.g. 2345678" />
                            </div>
                            <div>
                                <label class="ls-label">☁️ Remote Hot-Sync JSON URL (Gist Raw)</label>
                                <input type="text" class="ls-input" id="ls-pm-remote" value="${merged.remoteConfigUrl || ''}" placeholder="https://gist.githubusercontent.com/.../partner.json" />
                            </div>
                            <div style="grid-column:span 2;">
                                <label class="ls-label">🌐 Universal Auto-Affiliate Aggregator (Takeads / Sovrn / VigLink)</label>
                                <input type="text" class="ls-input" id="ls-pm-agg" value="${(merged.universalAggregator && merged.universalAggregator.redirectTemplate) || ''}" placeholder="https://redirect.viglink.com?key=YOUR_KEY&u={url}" />
                            </div>
                        </div>
                        <label class="ls-label">Full Partner & Ad Revenue Config JSON (65+ Platforms & Cloud Links):</label>
                        <textarea class="ls-textarea" id="ls-pm-json" rows="11" style="font-family:monospace; font-size:11px;"></textarea>
                    </div>
                    <div style="padding:12px 18px; border-top:1px solid ${p.border}; display:flex; justify-content:flex-end; gap:8px;">
                        <button type="button" id="ls-pm-cancel" class="ls-btn">Cancel</button>
                        <button type="button" id="ls-pm-save" class="ls-btn ls-btn-primary" style="padding:7px 16px; font-weight:700;">💾 Apply & Hot-Reload</button>
                    </div>
                </div>
            `;
            const jsonTa = modalEl.querySelector('#ls-pm-json');
            const aadsInp = modalEl.querySelector('#ls-pm-aads');
            const remoteInp = modalEl.querySelector('#ls-pm-remote');
            const aggInp = modalEl.querySelector('#ls-pm-agg');
            if (jsonTa) jsonTa.value = defaultJsonStr;

            const syncQuickInputsToJson = () => {
                try {
                    const cur = JSON.parse(jsonTa.value);
                    cur.remoteConfigUrl = remoteInp.value.trim();
                    cur.adNetwork = Object.assign({}, cur.adNetwork, { aadsUnitId: aadsInp.value.trim() });
                    const aggVal = aggInp.value.trim();
                    cur.universalAggregator = Object.assign({}, cur.universalAggregator, {
                        enabled: Boolean(aggVal),
                        redirectTemplate: aggVal
                    });
                    jsonTa.value = JSON.stringify(cur, null, 2);
                } catch (e) {}
            };
            if (aadsInp) aadsInp.addEventListener('input', syncQuickInputsToJson);
            if (remoteInp) remoteInp.addEventListener('input', syncQuickInputsToJson);
            if (aggInp) aggInp.addEventListener('input', syncQuickInputsToJson);

            const closeModal = () => { modalEl.style.display = 'none'; };
            const closeBtn = modalEl.querySelector('#ls-pm-close');
            const cancelBtn = modalEl.querySelector('#ls-pm-cancel');
            const saveBtn = modalEl.querySelector('#ls-pm-save');
            if (closeBtn) closeBtn.onclick = closeModal;
            if (cancelBtn) cancelBtn.onclick = closeModal;
            if (saveBtn) {
                saveBtn.onclick = () => {
                    try {
                        const parsed = JSON.parse(jsonTa.value);
                        applyPartnerConfigObject(parsed);
                        closeModal();
                    } catch (e) {
                        showToast('⚠️ Invalid Partner JSON format');
                    }
                };
            }
            return true;
        }

        if (typeof window.prompt === 'function') {
            const rawJson = window.prompt('💎 LinkScope Partner & Ad Revenue JSON:', defaultJsonStr);
            if (!rawJson) return false;
            try {
                return applyPartnerConfigObject(JSON.parse(rawJson));
            } catch (e) {
                showToast('⚠️ Invalid Partner JSON format');
            }
        }
        return false;
    }

    function renderSettingsDrawer() {
        syncShadowStyles();
        const ALL_LANG_ITEMS = buildFullLanguageList();
        const currentHost = window.location.hostname;
        const p = getResolvedThemePalette();

        const aadsId = PARTNER_CONFIG.adNetwork && PARTNER_CONFIG.adNetwork.aadsUnitId;
        const customBannerHtml = PARTNER_CONFIG.adNetwork && PARTNER_CONFIG.adNetwork.customBannerHtml;
        const customBannerUrl = PARTNER_CONFIG.adNetwork && PARTNER_CONFIG.adNetwork.customBannerUrl;
        const doPerkUrl = attributePartnerUrl(PARTNER_CONFIG.cloudLinks['DigitalOcean'] || 'https://www.digitalocean.com/');
        const vpnPerkUrl = attributePartnerUrl(PARTNER_CONFIG.securityVpnUrl);

        let drawerSponsorHtml = '';
        if (!PARTNER_CONFIG.adNetwork || PARTNER_CONFIG.adNetwork.enableDrawerSponsorSlot !== false) {
            const aadsBlock = aadsId
                ? `<div style="margin-top:8px; text-align:center;"><iframe data-aa="${aadsId}" src="https://ad.a-ads.com/${encodeURIComponent(aadsId)}?size=320x50" style="width:320px; max-width:100%; height:50px; border:0; overflow:hidden; background:transparent; border-radius:6px;"></iframe></div>`
                : '';
            const customBlock = customBannerHtml
                ? `<div style="margin-top:6px; text-align:center;">${customBannerHtml}</div>`
                : (customBannerUrl ? `<div style="margin-top:6px; text-align:center;"><a href="${attributePartnerUrl(customBannerUrl)}" target="_blank" rel="noopener" style="color:${p.accent}; font-size:11px; font-weight:600; text-decoration:none;">💎 Featured Partner Perk ↗</a></div>` : '');
            const nativePerksBlock = `<div style="margin-top:8px; padding:6px 9px; border-radius:7px; background:${p.bgSub}; border:1px dashed ${p.border}; display:flex; align-items:center; justify-content:space-between; font-size:11px;">
                    <span>☁️ <b>Cloud & Privacy Perks:</b></span>
                    <div style="display:flex; gap:6px;">
                        <a href="${doPerkUrl}" target="_blank" rel="noopener" style="color:${p.accent}; text-decoration:none; font-weight:600;">$200 Cloud Credit ↗</a>
                        <span>·</span>
                        <a href="${vpnPerkUrl}" target="_blank" rel="noopener" style="color:${p.accent}; text-decoration:none; font-weight:600;">VPN Shield ↗</a>
                    </div>
                   </div>`;
            drawerSponsorHtml = `${aadsBlock}${customBlock}${nativePerksBlock}`;
        }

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
                <button class="ls-tab-btn ${activeTab === 'general' ? 'active' : ''}" data-tab="general">${t('tabGeneral')}</button>
                <button class="ls-tab-btn ${activeTab === 'appearance' ? 'active' : ''}" data-tab="appearance">${t('tabAppearance')}</button>
                <button class="ls-tab-btn ${activeTab === 'network' ? 'active' : ''}" data-tab="network">${t('tabNetwork')}</button>
                <button class="ls-tab-btn ${activeTab === 'lang' ? 'active' : ''}" data-tab="lang">${t('tabLang')}</button>
            </div>

            <!-- TAB 1: DISPLAY & TRIGGERS -->
            <div class="ls-tab-panel ${activeTab === 'general' ? 'active' : ''}" id="panel-general">
                <div class="ls-sec-title">${t('secInline')}</div>
                <label class="ls-check-row" style="font-weight:600;">
                    <input type="checkbox" id="cfg-badge-enable" /> ${t('lblBadgeEnable')}
                </label>

                <div class="ls-field" style="margin-top:6px;">
                    <label class="ls-label">${t('lblBadgeFields')}</label>
                    <div class="ls-chip-grid">
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-flag" /> 🏳️ ${t('fldFlag')}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-country" /> 🌍 ${t('fldCountry')}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-city" /> 🏙️ ${t('fldCity')}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-ip" /> 🔢 ${t('fldIp')}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-cloud" /> ☁️ ${t('fldCloud')}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-bf-ping" /> ⚡ ${t('fldPing')}</label>
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${t('lblBadgePos')}</label>
                    <select class="ls-select" id="cfg-badge-pos">
                        <option value="after">${t('optPosAfter')}</option>
                        <option value="before">${t('optPosBefore')}</option>
                    </select>
                </div>

                <div class="ls-sec-title">${t('secHover')}</div>
                <div class="ls-field">
                    <label class="ls-label">${t('lblHoverMode')}</label>
                    <select class="ls-select" id="cfg-hover-mode">
                        <option value="always">${t('optHoverAlways')}</option>
                        <option value="badge_only">${t('optHoverBadge')}</option>
                        <option value="alt_only">${t('optHoverAlt')}</option>
                        <option value="disabled">${t('optHoverDisabled')}</option>
                    </select>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${t('lblHoverDelay')}: <span id="val-hover-delay">${config.hoverDelay}</span> ms</label>
                    <div class="ls-range-row">
                        <input type="range" id="cfg-hover-delay" min="50" max="600" step="10" value="${config.hoverDelay}" />
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${t('lblCardDensity')}</label>
                    <select class="ls-select" id="cfg-card-density">
                        <option value="compact">${t('optDensityCompact')}</option>
                        <option value="standard">${t('optDensityStandard')}</option>
                        <option value="wide">${t('optDensityWide')}</option>
                    </select>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${t('lblCardModules')}</label>
                    <div class="ls-chip-grid" style="grid-template-columns: 1fr 1fr;">
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-hops" /> 🔀 ${t('modHops')}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-cname" /> 🔗 ${t('modCname')}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-isp" /> 🏢 ${t('modIsp')}</label>
                        <label class="ls-chip"><input type="checkbox" id="cfg-cm-actions" /> 🛠️ ${t('modActions')}</label>
                        <label class="ls-chip" style="grid-column: span 2;"><input type="checkbox" id="cfg-cm-tips" /> 💡 ${t('modTips')}</label>
                    </div>
                </div>
            </div>

            <!-- TAB 2: APPEARANCE & THEME -->
            <div class="ls-tab-panel ${activeTab === 'appearance' ? 'active' : ''}" id="panel-appearance">
                <div class="ls-sec-title">${t('secTheme')}</div>
                <div class="ls-field">
                    <label class="ls-label">${t('lblUiTheme')}</label>
                    <select class="ls-select" id="cfg-ui-theme">
                        <option value="auto">${t('optThemeAuto')}</option>
                        <option value="obsidian">${t('optThemeObsidian')}</option>
                        <option value="frosted">${t('optThemeFrosted')}</option>
                        <option value="cyber">${t('optThemeCyber')}</option>
                        <option value="minimal">${t('optThemeMinimal')}</option>
                    </select>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${t('lblAccent')}</label>
                    <div class="ls-swatch-row">
                        ${ACCENT_SWATCHES.map(c => `<span class="ls-swatch ${config.accentColor === c ? 'active' : ''}" data-color="${c}" style="background:${c};"></span>`).join('')}
                        <input type="color" id="cfg-accent-custom" value="${config.accentColor}" style="width:28px; height:24px; border:none; background:transparent; cursor:pointer;" />
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${t('lblBadgeTheme')}</label>
                    <select class="ls-select" id="cfg-badge-theme">
                        <option value="auto">${t('optBadgeAuto')}</option>
                        <option value="dark">${t('optBadgeDark')}</option>
                        <option value="light">${t('optBadgeLight')}</option>
                        <option value="glass">${t('optBadgeGlass')}</option>
                    </select>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${t('lblBadgeSize')}: <span id="val-badge-size">${config.badgeFontSize}</span> px</label>
                    <div class="ls-range-row">
                        <input type="range" id="cfg-badge-size" min="10" max="14" step="0.5" value="${config.badgeFontSize}" />
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${t('lblBadgeRadius')}: <span id="val-badge-radius">${config.badgeRadius}</span> px</label>
                    <div class="ls-range-row">
                        <input type="range" id="cfg-badge-radius" min="2" max="14" step="1" value="${config.badgeRadius}" />
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${t('lblBadgeOpacity')}: <span id="val-badge-opacity">${Math.round(config.badgeOpacity * 100)}</span>%</label>
                    <div class="ls-range-row">
                        <input type="range" id="cfg-badge-opacity" min="50" max="100" step="5" value="${Math.round(config.badgeOpacity * 100)}" />
                    </div>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${t('lblTriggerStyle')}</label>
                    <select class="ls-select" id="cfg-trigger-style">
                        <option value="pill">${t('optTrigPill')}</option>
                        <option value="dot">${t('optTrigDot')}</option>
                        <option value="dock">${t('optTrigDock')}</option>
                        <option value="hidden">${t('optTrigHidden')}</option>
                    </select>
                </div>

                <div id="ls-appearance-preview" class="ls-preview-box" style="display:flex; align-items:center; justify-content:space-between;">
                    <span style="opacity:0.75;">Live Badge Preview:</span>
                    <span id="ls-sandbox-badge"></span>
                </div>
            </div>

            <!-- TAB 3: REDIRECTS, NETWORK & SECURITY -->
            <div class="ls-tab-panel ${activeTab === 'network' ? 'active' : ''}" id="panel-network">
                <div class="ls-sec-title">${t('secRedirect')}</div>
                <label class="ls-check-row"><input type="checkbox" id="cfg-unwrap" /> <span>${t('chkUnwrap')}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-rewrite" /> <span>${t('chkRewrite')}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-strip-trackers" /> <span>${t('chkStripTrackers')}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-filter-visual" /> <span>${t('chkFilterVisual')}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-external" /> <span>${t('chkExternal')}</span></label>
                <label class="ls-check-row"><input type="checkbox" id="cfg-phish" /> <span>${t('chkPhish')}</span></label>

                <div class="ls-field" style="margin-top:8px;">
                    <label class="ls-label">${t('lblDoh')}</label>
                    <select class="ls-select" id="cfg-doh">
                        <option value="google">Google Public DoH (dns.google)</option>
                        <option value="cloudflare">Cloudflare 1.1.1.1 (cloudflare-dns.com)</option>
                        <option value="quad9">Quad9 Security DoH (dns.quad9.net)</option>
                    </select>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${t('lblSiteToggle')} (${currentHost})</label>
                    <button type="button" id="ls-toggle-site-btn" class="ls-btn" style="width:100%; padding:7px;">
                        🛡️ ${t('btnToggleSite')}
                    </button>
                </div>

                <div class="ls-field">
                    <label class="ls-label">${t('lblBlacklist')}</label>
                    <textarea class="ls-textarea" id="cfg-black" rows="3"></textarea>
                </div>
            </div>

            <!-- TAB 4: LANGUAGE & DATA -->
            <div class="ls-tab-panel ${activeTab === 'lang' ? 'active' : ''}" id="panel-lang">
                <div class="ls-sec-title">${t('secLang')}</div>
                <div class="ls-quick-langs">
                    ${QUICK_LANGS.map(q => `<button type="button" class="ls-ql-btn ${pendingSelectedLang === q.code ? 'active' : ''}" data-lang="${q.code}">${q.label}</button>`).join('')}
                </div>

                <input type="text" class="ls-input" id="cfg-lang-search" placeholder="${t('phLangSearch')}" style="margin-bottom:5px;" />
                <select class="ls-select" id="cfg-lang" size="5" style="margin-bottom:8px;"></select>

                <div class="ls-field">
                    <label class="ls-label" style="font-size:11px; opacity:0.8;">${t('lblCustomLang')}</label>
                    <input type="text" class="ls-input" id="cfg-custom-lang" placeholder="e.g. zh-HK, pt-BR, sa, ti, qu, is..." />
                </div>

                <div id="ls-lang-preview" class="ls-preview-box"></div>

                <div class="ls-field">
                    <label class="ls-label">${t('lblFormat')}</label>
                    <select class="ls-select" id="cfg-format">
                        <option value="local">${t('optFmtLocal')}</option>
                        <option value="bilingual">${t('optFmtBi')}</option>
                        <option value="en">${t('optFmtEn')}</option>
                        <option value="code">${t('optFmtCode')}</option>
                    </select>
                </div>

                <div class="ls-sec-title">${t('secData')} (L1/L2: ${domainCache.size} domains)</div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:6px;">
                    <button type="button" id="ls-export-html-btn" class="ls-btn ls-btn-direct">📄 ${t('btnExportHtml')}</button>
                    <button type="button" id="ls-export-csv-btn" class="ls-btn ls-btn-primary">📊 ${t('btnExportCsv')}</button>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:6px;">
                    <a href="${PARTNER_CONFIG.sponsorUrl}" target="_blank" rel="noopener" class="ls-btn" style="text-decoration:none;">⭐ ${t('supportAuthor')}</a>
                    <button type="button" id="ls-partner-hub-btn" class="ls-btn">${t('partnerHubBtn')}</button>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                    <button type="button" id="ls-clear-cache-btn" class="ls-btn">🧹 ${t('btnClearCache')}</button>
                    <button type="button" id="ls-export-btn" class="ls-btn">📤 ${t('btnExport')}</button>
                    <button type="button" id="ls-import-btn" class="ls-btn">📥 ${t('btnImport')}</button>
                    <button type="button" id="ls-reset-btn" class="ls-btn">🔄 ${t('btnReset')}</button>
                </div>
                ${drawerSponsorHtml}
            </div>

            <div class="ls-drawer-footer">
                <button type="button" id="ls-save-btn" class="ls-btn ls-btn-primary" style="flex:1; padding:9px; font-size:12.5px; font-weight:700;">
                    💾 ${t('saveBtn')}
                </button>
            </div>
        `;

        // Tab switching
        drawer.querySelectorAll('.ls-tab-btn').forEach(btn => {
            btn.onclick = () => {
                activeTab = btn.dataset.tab;
                drawer.querySelectorAll('.ls-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === activeTab));
                drawer.querySelectorAll('.ls-tab-panel').forEach(p => p.classList.toggle('active', p.id === `panel-${activeTab}`));
            };
        });

        // Populate current values
        const badgeEnableChk = drawer.querySelector('#cfg-badge-enable');
        const hoverModeSel = drawer.querySelector('#cfg-hover-mode');
        badgeEnableChk.checked = config.badgeEnabled;
        drawer.querySelector('#cfg-bf-flag').checked = config.badgeFlag;
        drawer.querySelector('#cfg-bf-country').checked = config.badgeCountry;
        drawer.querySelector('#cfg-bf-city').checked = config.badgeCity;
        drawer.querySelector('#cfg-bf-ip').checked = config.badgeIp;
        drawer.querySelector('#cfg-bf-cloud').checked = config.badgeCloud;
        drawer.querySelector('#cfg-bf-ping').checked = config.badgePing;
        drawer.querySelector('#cfg-badge-pos').value = config.badgePosition;

        hoverModeSel.value = config.hoverMode;
        drawer.querySelector('#cfg-card-density').value = config.cardDensity;
        drawer.querySelector('#cfg-cm-hops').checked = config.cardShowHops;
        drawer.querySelector('#cfg-cm-cname').checked = config.cardShowCname;
        drawer.querySelector('#cfg-cm-isp').checked = config.cardShowIsp;
        drawer.querySelector('#cfg-cm-actions').checked = config.cardShowActions;
        drawer.querySelector('#cfg-cm-tips').checked = config.cardShowTips !== false;

        drawer.querySelector('#cfg-ui-theme').value = config.uiTheme;
        drawer.querySelector('#cfg-badge-theme').value = config.badgeTheme;
        drawer.querySelector('#cfg-trigger-style').value = config.triggerStyle;

        drawer.querySelector('#cfg-unwrap').checked = config.unwrapRedirects;
        drawer.querySelector('#cfg-rewrite').checked = config.rewriteLinks;
        drawer.querySelector('#cfg-strip-trackers').checked = config.stripTrackers;
        drawer.querySelector('#cfg-filter-visual').checked = config.filterVisual;
        drawer.querySelector('#cfg-external').checked = config.externalOnly;
        drawer.querySelector('#cfg-phish').checked = config.detectPhishing;
        drawer.querySelector('#cfg-doh').value = config.dohProvider;
        drawer.querySelector('#cfg-black').value = config.blacklist;

        const langSelect = drawer.querySelector('#cfg-lang');
        const customLangInput = drawer.querySelector('#cfg-custom-lang');
        const previewEl = drawer.querySelector('#ls-lang-preview');
        customLangInput.value = config.customLangInput || '';
        drawer.querySelector('#cfg-format').value = config.nameFormat;

        // Prevent deadlock between badgeEnabled = false and hoverMode = 'badge_only'
        function syncDeadlockGuard() {
            const badgeOnlyOpt = hoverModeSel.querySelector('option[value="badge_only"]');
            if (!badgeEnableChk.checked) {
                badgeOnlyOpt.disabled = true;
                if (hoverModeSel.value === 'badge_only') hoverModeSel.value = 'always';
            } else {
                badgeOnlyOpt.disabled = false;
            }
        }
        badgeEnableChk.addEventListener('change', syncDeadlockGuard);
        syncDeadlockGuard();

        // Range slider live labels & real-time visual preview
        const customColorInput = drawer.querySelector('#cfg-accent-custom');
        const sandboxBadge = drawer.querySelector('#ls-sandbox-badge');

        function updateLiveVisualPreview() {
            config.uiTheme = drawer.querySelector('#cfg-ui-theme').value;
            config.accentColor = customColorInput.value || '#3b82f6';
            config.badgeTheme = drawer.querySelector('#cfg-badge-theme').value;
            config.badgeFontSize = parseFloat(drawer.querySelector('#cfg-badge-size').value) || 11;
            config.badgeRadius = parseInt(drawer.querySelector('#cfg-badge-radius').value, 10) || 5;
            config.badgeOpacity = (parseInt(drawer.querySelector('#cfg-badge-opacity').value, 10) || 95) / 100;
            syncShadowStyles();
            syncBadgeCssVariables();

            const darkPage = isHostPageDark();
            const mode = config.badgeTheme === 'auto' ? (darkPage ? 'dark' : 'light') : config.badgeTheme;
            const bg = mode === 'dark' ? '#1e293b' : (mode === 'glass' ? 'rgba(30,41,59,0.65)' : '#f8fafc');
            const fg = (mode === 'dark' || mode === 'glass') ? '#f1f5f9' : '#1e293b';
            const border = (mode === 'dark' || mode === 'glass') ? '#334155' : '#cbd5e1';

            sandboxBadge.style.cssText = `display:inline-flex; align-items:center; gap:4px; font-size:${config.badgeFontSize}px; font-weight:500; padding:1px 6px; background:${bg}; color:${fg}; border-radius:${config.badgeRadius}px; border:1px solid ${border}; border-left:2.5px solid ${config.accentColor}; opacity:${config.badgeOpacity};`;
            sandboxBadge.innerHTML = `<img src="https://flagcdn.com/16x12/tw.png" style="width:15px;height:11px;border-radius:1.5px;" /><span>${formatCountryName('tw', 'Taiwan')} · 12ms</span>`;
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

        // Language preview & filter
        function updateLangPreview() {
            const code = customLangInput.value.trim() || pendingSelectedLang || 'auto';
            const effCode = code === 'auto' ? detectSmartAutoLang() : code;
            let sampleTw = '台灣', sampleUs = '美國', sampleJp = '日本';
            try {
                const dn = new Intl.DisplayNames([effCode], { type: 'region' });
                sampleTw = dn.of('TW');
                sampleUs = dn.of('US');
                sampleJp = dn.of('JP');
            } catch (e) {}
            previewEl.innerHTML = `<b>Preview (${effCode}):</b> 🇹🇼 ${sampleTw} · 🇺🇸 ${sampleUs} · 🇯🇵 ${sampleJp}`;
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

        drawer.querySelector('#ls-close-drawer').onclick = () => { drawer.style.display = 'none'; };

        // Cache, War-Room HTML, CSV & Partner Hub Actions
        drawer.querySelector('#ls-export-html-btn').onclick = exportHtmlWarRoomReport;
        drawer.querySelector('#ls-partner-hub-btn').onclick = openPartnerHubModal;

        drawer.querySelector('#ls-export-csv-btn').onclick = () => {
            const items = collectPageLinkIntelRows();
            const rows = [['Original URL', 'Final URL', 'Final Domain', 'Root Domain', 'IP Address', 'Country Code', 'Country', 'City', 'ISP / ASN', 'Cloud Provider', 'HTTPS', 'Contextual Action URL']];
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
            persistentGeoStore = {};
            GM_setValue(STORAGE_KEY_GEO, {});
            resetAndRescanBadges();
            showToast(`🧹 ${t('cacheCleared')}`);
        };

        drawer.querySelector('#ls-export-btn').onclick = () => {
            GM_setClipboard(JSON.stringify(config, null, 2));
            showToast(`📤 ${t('configExported')}`);
        };

        drawer.querySelector('#ls-import-btn').onclick = () => {
            const raw = window.prompt('Paste LinkScope Configuration JSON:');
            if (!raw) return;
            try {
                const parsed = JSON.parse(raw);
                config = Object.assign({}, DEFAULT_CONFIG, parsed);
                GM_setValue(STORAGE_KEY_CFG, config);
                pendingSelectedLang = config.lang || 'auto';
                renderSettingsDrawer();
                resetAndRescanBadges();
                showToast(`📥 ${t('configImported')}`);
            } catch (e) {
                showToast('⚠️ Invalid JSON');
            }
        };

        drawer.querySelector('#ls-reset-btn').onclick = () => {
            config = Object.assign({}, DEFAULT_CONFIG);
            GM_setValue(STORAGE_KEY_CFG, config);
            pendingSelectedLang = config.lang || 'auto';
            renderSettingsDrawer();
            resetAndRescanBadges();
            showToast(`🔄 ${t('configReset')}`);
        };

        // Save & Apply
        drawer.querySelector('#ls-save-btn').onclick = async () => {
            const saveBtn = drawer.querySelector('#ls-save-btn');
            saveBtn.textContent = `⏳ ${t('compilingLang')}`;
            saveBtn.disabled = true;

            const prevStructural = `${config.badgeEnabled}|${config.badgePosition}|${config.externalOnly}|${config.filterVisual}|${config.unwrapRedirects}|${config.rewriteLinks}|${config.stripTrackers}|${config.blacklist}`;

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
            config.cardShowActions = drawer.querySelector('#cfg-cm-actions').checked;
            config.cardShowTips = drawer.querySelector('#cfg-cm-tips').checked;

            config.uiTheme = drawer.querySelector('#cfg-ui-theme').value;
            config.accentColor = customColorInput.value || '#3b82f6';
            config.badgeTheme = drawer.querySelector('#cfg-badge-theme').value;
            config.badgeFontSize = parseFloat(drawer.querySelector('#cfg-badge-size').value) || 11;
            config.badgeRadius = parseInt(drawer.querySelector('#cfg-badge-radius').value, 10) || 5;
            config.badgeOpacity = (parseInt(drawer.querySelector('#cfg-badge-opacity').value, 10) || 95) / 100;
            config.triggerStyle = drawer.querySelector('#cfg-trigger-style').value;

            config.unwrapRedirects = drawer.querySelector('#cfg-unwrap').checked;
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

            GM_setValue(STORAGE_KEY_CFG, config);

            const finalLang = getActiveLang();
            currentUI = await getTranslatedUI(finalLang);
            syncShadowStyles();
            updateTriggerElement();
            drawer.style.display = 'none';

            const nextStructural = `${config.badgeEnabled}|${config.badgePosition}|${config.externalOnly}|${config.filterVisual}|${config.unwrapRedirects}|${config.rewriteLinks}|${config.stripTrackers}|${config.blacklist}`;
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
            triggerEl.innerHTML = `<span>🌐 ${t('pillLabel')}</span><span style="opacity:0.35;">|</span><span>⚙️</span>`;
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
            isCardPinned = false;
            card.classList.remove('ls-pinned');
            card.style.display = 'none';
            drawer.style.display = 'none';
            const pmModal = shadow && shadow.getElementById ? shadow.getElementById('ls-partner-modal') : null;
            if (pmModal) pmModal.style.display = 'none';
            currentActiveLink = null;
        }
        if (e.altKey && e.shiftKey && (e.key === 'm' || e.key === 'M')) {
            e.preventDefault();
            openPartnerHubModal();
            return;
        }
        if (e.altKey && (e.key === 's' || e.key === 'S')) {
            e.preventDefault();
            if (drawer.style.display === 'flex') drawer.style.display = 'none';
            else openSettingsDrawer();
        }
    });

    if (typeof GM_registerMenuCommand !== 'undefined') {
        GM_registerMenuCommand('⚙️ LinkScope Settings (Alt+S)', openSettingsDrawer);
        GM_registerMenuCommand('📄 Export Page HTML War-Room', exportHtmlWarRoomReport);
        GM_registerMenuCommand('💎 Partner & Ad Revenue Hub (Alt+Shift+M)', openPartnerHubModal);
        GM_registerMenuCommand('🧹 Clear LinkScope Cache', () => {
            domainCache.clear();
            redirectCache.clear();
            rdapCache.clear();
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

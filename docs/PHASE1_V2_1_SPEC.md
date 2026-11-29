# Phase 1 Engineering Specification — LinkScope `v2.1.0` (Pure Flagship UX Overhaul)

> **Target**: Execute this entire specification in **New Conversation A** inside the `linkscope` Active Workspace, verify 100% pass across syntax + unit/regression + real endpoint smoke + Headless Chromium E2E tests, and publish `v2.1.0` to GreasyFork `#604584`.

---

## 1. Metadata & GreasyFork Compliance Alignment (Option A: Pure Zero-`@antifeature`)

1. **Fix `@namespace` mismatch**:
   - Change `// @namespace https://greasyfork.org/scripts/linkscope` → `// @namespace https://greasyfork.org/scripts/604584` (matching live GreasyFork `#604584` `v1.1.0`/`v2.0.0`).
2. **Bump version**: `// @version 2.1.0` (single source of truth; keep zero version strings in UI).
3. **Complete localized metadata**: Add `@name:en`, `@description:en`, `@name:de`, `@description:de`, `@name:ru`, `@description:ru`.
4. **Remove all `@antifeature` triggers & dead affiliate/ad code**:
   - Remove `aadsUnitId` iframe rendering, `customBannerHtml` raw HTML injection, `universalAggregator` DOM href rewriting, silent `ecommerceTags` DOM rewriting, and remote `partner.json` auto-fetching.
   - Keep zero-intrusion clean product links: Feedback/Star on GreasyFork, "Get Native Extension (Coming Soon / Waitlist)" link, and clean utility lookups (Whois, Shodan, VirusTotal, Wayback, ICANN, BGP.he.net, regional price/game history tools).
5. **Tighten `@connect` list**:
   - Explicitly allow `dns.google`, `cloudflare-dns.com`, `doh.pub`, `ipwho.is`, `free.freeipapi.com`, `internetdb.shodan.io`, `rdap.arin.net`, `rdap.apnic.net`, `rdap.ripe.net`, `rdap.lacnic.net`, `rdap.afrinic.net`, `translate.googleapis.com`.
   - Evaluate whether `@connect *` is only needed if user explicitly enables deep HTTP shortener probing (or restrict probing to explicit hover/click with `anonymous: true`).

---

## 2. All 14 Audited UX, Reliability, Privacy & Security Fixes

### P0 — Critical Functional & Security Fixes
1. **Replace dead `whois365.com` (was lines 889–895, 2391–2396, 2917)**:
   - Replace Domain Whois with `https://who.is/whois/{domain}` (or `https://lookup.icann.org/en/lookup?name={domain}`).
   - Replace IP Whois with `https://bgp.he.net/ip/{ip}` (gold standard for developers/network engineers).
2. **Fix dead Quad9 DoH `:5053` (was line 1560)**:
   - Replace broken `https://dns.quad9.net:5053/dns-query` with working JSON DoH provider `https://doh.pub/dns-query?name=${enc}&type=A` (or implement RFC 8484 binary DNS wireformat if keeping Quad9).
3. **Hardened `unwrapSingleStatic()` (was lines 1075–1120, 1273, 353)**:
   - Scope Yahoo `/RU=` extraction strictly to `/(^|\.)yahoo\.(com|co\.jp)$/i`.
   - Exclude all OAuth / Auth / Login / SSO / Share / Translate flows (`/oauth`, `/authorize`, `/auth`, `/login`, `/signin`, `/sso`, `/saml`, `/callback`, `/share`, `/sharer`, `/intent/tweet`, `/translate`, or params `client_id`, `response_type`, `code_challenge`).
   - Require `isRedirectEndpoint` match for ALL query redirect params (`url`, `u`, `redirect_url`, `uri`, `q`, `r`, etc.).
   - Remove indiscriminate `linkEl.getAttribute('data-url')` override.
   - Scope `?si=` tracker stripping strictly to `youtube.com` / `youtu.be`.
4. **Fix `isTransitLocked` hover card self-dismissal bug (was lines 2524–2565)**:
   - In `mouseout`, check `e.relatedTarget`: if moving within the same `link` or between `link` and its `.ls-badge`, return immediately without setting `isTransitLocked` or starting `cardHideTimer`.
5. **100% XSS Elimination**:
   - Introduce module-level `escHtml(str)` and escape every dynamic value interpolated into `card.innerHTML`, `drawerEl.innerHTML`, `badge.innerHTML`, `drawer.innerHTML`, and HTML War-Room export.

### P1 — High-Impact UX, Privacy & Performance Upgrades
6. **Embed Shodan InternetDB Open Ports & CVE Badges (was line 2404)**:
   - Change the external Shodan button to human-readable `https://www.shodan.io/host/${ip}`.
   - Asynchronously query free, no-key `https://internetdb.shodan.io/${ip}` inside `showHoverCard` (cached in `domainCache`) to render live **Open Ports** (e.g. `80, 443, 22`) and **Known CVE count badge** directly on the hover card!
7. **Privacy-Safe Shortener Probing (was lines 342–348, 1354–1372)**:
   - Set `anonymous: true` on all `GM_xmlhttpRequest` calls to external redirectors so user cookies are never leaked.
   - Never fire background `GET` probes during scroll; probe shorteners **on-demand on hover/click only**.
   - Statically resolve `youtu.be` and `redd.it` without HTTP requests; exclude affiliate shorteners (`amzn.to`, `shp.ee`, `s.shopee.tw`, `momo.dm`, `tb.cn`, `u.jd.com`) from automatic background GET requests.
8. **Fix `showHoverCard` Async Race Condition (was lines 2315–2459)**:
   - Track monotonic `let hoverRequestSeq = 0;`; bail out after `resolveFinalUrl`, `queryDomainInfo`, and Shodan fetches if `mySeq !== hoverRequestSeq` or card was closed.
9. **CSP-Immune Built-in Flags (was lines 2352, 2605)**:
   - Replace external `https://flagcdn.com/...` `<img>` tags with zero-request offline Regional Indicator Emoji (`TW` → `🇹🇼`) or inline crisp SVG data URIs so flags never break on strict CSP sites (GitHub, X, Proton, banking sites).
10. **Fix Direct Endpoint Redirects (was lines 1654, 1679, 1745)**:
    - Update `freeipapi.com` to direct `https://free.freeipapi.com/api/v1/json/{ip}` (avoids 307 redirect).
    - Add all 5 RIR RDAP hosts to `@connect`.
11. **Zero Layout Thrashing & Clean Settings Preview (was lines 2574–2594, 2673–2681, 2769–2788, 3474–3482)**:
    - Stop mutating host heading `overflow` / `webkitLineClamp`.
    - Memoize `buildFullLanguageList()` by UI language instead of creating ~196 `Intl.DisplayNames` on every drawer open.
    - Stage Settings Drawer live preview in a cloned `draftConfig` so closing without Save reverts cleanly.

### P2 — Global i18n, Edge Cases & PLG Virality
12. **Regionalized E-Commerce Lookup & Batched Translation**:
    - Only route `zh-TW`/`zh-HK` users to `biggo.com.tw`; route global/English users to CamelCamelCamel / Keepa / PriceSpy / SteamDB.
    - Batch Google Translate UI dictionary requests into chunks (<1,800 encoded chars per request) to prevent HTTP 414.
    - Correct marketing copy to state exact supported language count (`196+ languages` or expand code list to 240+).
13. **Guard `document.body === null`**:
    - Early-return cleanly on raw XML / SVG / JSON documents before mounting Shadow DOM or `MutationObserver`.
14. **Add PLG "📋 Copy Markdown Security Review Card" Button**:
    - One click copies a clean, structured Markdown intel block (Domain, IP, Country, Cloud/ASN, Open Ports/CVEs, Redirect Hops, HTTPS status + subtle `Inspected with LinkScope` link) ready to paste into GitHub Issues, Discord, Slack, or security reports.

---

## 3. GreasyFork Storefront & Growth Polish (Phase 1 Closeout)
1. Update default (`en`) GreasyFork Additional Info with a crisp, scannable **English README** (problem/solution, features, Shodan CVE highlight, zero-tracking privacy guarantee, 3 screenshots already uploaded).
2. Add localized `zh-TW` Additional Info via GreasyFork's localization tab with the Traditional Chinese README.
3. Add `tests/endpoints.smoke.js` + expanded regression cases in `tests/test_v2_omni.js` & `tests/run_chrome_e2e.js`.

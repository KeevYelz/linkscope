# LinkScope — Project State (Single Source of Truth)

> **Instructions for AI Agents starting a new conversation in this workspace**:
> Read this file FIRST before proposing or making any changes. Update this file whenever a milestone is completed.

- **Last Updated**: 2026-11-29
- **Workspace Root**: `C:\Users\莊凡頡\.gemini\antigravity\scratch\linkscope`
- **Primary Author / GitHub**: `KeevYelz` (`https://github.com/KeevYelz`) — local Git config isolated from global identity (`362603536+KeevYelz@users.noreply.github.com`)
- **Live GreasyFork URL**: `https://greasyfork.org/en/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector`

---

## 1. Confirmed Strategic Decisions (Approved 2026-11-29)

1. **Dual-Track Mission**:
   - **Track 1 (Extreme UX)**: Zero breakage on OAuth/Login/Share/CSP sites, 0ms offline GeoIP (in MV3 extension), built-in Shodan open ports & CVE badges, zero layout thrashing, 100% XSS-safe Shadow DOM UI.
   - **Track 2 (Unicorn Revenue Closed-Loop)**: Pivot away from covert affiliate injection and third-party DOM A-Ads (which fail settlement and risk GreasyFork/CWS/Amazon/A-Ads bans). Build an **Extension-Led Growth (XLG)** flywheel modeled on Wappalyzer / BuiltWith / Keepa / Shodan.
2. **GreasyFork UserScript Positioning — Option A (Pure Flagship Reputation Edition)**:
   - Zero `@antifeature`, zero third-party DOM ads, zero covert affiliate link rewriting, zero remote arbitrary HTML injection.
   - Serves as the ultra-clean, 5-star geek reputation funnel driving users to the Native Chrome/Edge/Firefox MV3 Extension and Hosted War-Room (`linkscope.app`).
3. **Target Audience & Pricing — Option A (Cybersecurity / OSINT / Developer / SEO Pro)**:
   - Pro Subscription: `$7–$12/mo` or `$59/yr` (LemonSqueezy / ExtensionPay — supports Taiwan individual global payouts).
   - Team & B2B Intel API: `$49–$299+/mo` (SOC, OSINT, brand protection, SEO/RevOps teams).
   - Cold-Start Layer 1: Transparently labeled high-CPA developer/security partner links inside owned UI / hosted reports (DigitalOcean, Vultr, Cloudways, ProtonVPN, NextDNS, Namecheap).
4. **Distribution & Cloud Infrastructure**:
   - Chrome Web Store (`$5` one-time fee), Edge Add-ons (free), Firefox AMO (free).
   - Cloudflare Workers + D1/KV for Hosted Interactive War-Room (`linkscope.app/r/<id>`) and Opt-in Edge Threat/Redirect Cache.

---

## 2. Verified Live & Local Status Snapshot

| Asset / Channel | Current Live / Local State | Notes |
| :--- | :--- | :--- |
| **GreasyFork `#604584`** | Configured with **GitHub Auto-Sync** (`KeevYelz/linkscope` `main` → `linkscope.user.js` + bilingual READMEs). Pushing version bumps to `main` automatically syncs GreasyFork `#604584`. | Live `@namespace` is locked to `https://greasyfork.org/scripts/604584`. `v2.2.1` (Zero-Reflow Detached Overlay Morph + Cross-World Auto-Yield Coexistence + 1280×800 storefront previews) + refreshed bilingual READMEs ready for auto-sync on `git push origin main`. |
| **Shared Core Engine** | `packages/core/` (`@linkscope/core` v2.2.1, zero-dependency pure ESM) | Modular shared engine: `security.js` (XSS escaper + IPv4 codecs + 0–100 Risk Scoring), `flags.js` (216+ custom inline SVG flags / 251 ISO regions), `cloud.js` (34+ Cloud/CDN + direct BGP ASN map), `redirects.js` (OAuth/SSO/Share-safe unwrapper + Firefox Xray-safe tracker sanitizer), `intel.js` (DoH/Shodan/RDAP/GeoIP adapters + `createConcurrencyQueue`), `geoip-binary.js` (`LSGP v1` binary codec), `badge-morph.js` (Zero-Reflow Detached Overlay Kinetic Morphing Badge engine), `themes.js` (5 themes), `reports.js` (Markdown Card / Briefing / CSV / HTML War-Room). |
| **Local Flagship UserScript** | `apps/userscript/src/linkscope.user.js` (`v2.2.1`, Pure Zero-`@antifeature` Edition + Zero-Reflow Detached Morph + Auto-Yield) | Upgraded to **Zero-Reflow Detached Shadow DOM Floating Overlay Morph** (`0px` resting shift, `0Hz` oscillation even at narrow wrap boundaries & `cyber_swap` presets), Cross-World Auto-Yield coexistence (`data-linkscope-ext="active"` + `linkscope:ext-ready` teardown, isolated `data-ls-us-*` namespace), Firefox Xray-safe tracker stripping, and all v2.1–v2.2 features. |
| **Native MV3 Extension** | `apps/extension/` (`v2.2.1` Chrome/Edge + Firefox MV3 + POSIX-slash `dist/*.zip` packager) | Built with **`1.416 MB` (`< 2 MB`) offline `LSGP v1` IPv4/ASN/Country BGP binary DB** (`405,962` prefixes, `79,397` ASNs, `242` countries, `< 4 µs` avg), 100% webpage-CSP-immune Background Service Worker (`MAX_CONCURRENT_DOH = 6` queue, `code: ''` non-poisoning cache guard, `chrome.storage.session`-persisted `tabIntelMap`, Smart Hybrid 24h online City enrichment + domain-wide broadcast), Zero-Reflow Detached Shadow DOM Morph Overlay, Full 4-Tab Popup Command Deck (100% UserScript feature parity + Cache/JSON Export/Import/Reset), 10 built-in UI languages (`en`/`zh-TW`/`zh-CN`/`ja`/`ko`/`de`/`fr`/`es`/`pt-BR`/`ru`) + `_locales/` manifest bundles + real browser `Intl.DisplayNames` country locale preservation, Native Side Panel War-Room (Firefox sidebar `<a download>` hardened), Firefox AMO `strict_min_version: 140.0` (`web-ext lint` 0 errors + live Firefox 159 Gecko BiDi E2E verified), and 4 1280×800 storefront previews in `docs/previews/`. |
| **GitHub `b921603/linkscope-config`** | Live (`partner.json` with `aadsUnitId: ""`) | Retired legacy remote config. Dropped entirely from `v2.1.0` UserScript (zero remote config/ad fetching). |
| **A-Ads Unit `2461578`** | Retired from UserScript | Do **NOT** inject into arbitrary third-party webpage DOM (high IVT ban risk & GreasyFork violation). Archived in `docs/archive/partner.json` only. |
| **Legacy Disk Cleanup** | Completed in Phase 0 | Reclaimed ~2.65 GB (`edge_automation_profile/`) and removed scattered root scratch duplicates. |

---

## 3. Milestone Tracker

- [x] **Phase 0**: SSOT Monorepo scaffolded at `scratch/linkscope`, Git initialized, baseline tests passing, legacy 2.65 GB clutter cleaned.
- [x] **Phase 1 (Completed & Shipped to GitHub + GreasyFork `#604584` Auto-Sync)**: Executed `docs/PHASE1_V2_1_SPEC.md` (`v2.1.0`) and visual craft upgrade (**`v2.1.1`**) → pure zero-`@antifeature` flagship edition with 216+ offline full-color inline `<svg>` vector flags (251 ISO regions, 100% Windows/macOS/Linux & strict-CSP safe), embedded Shodan InternetDB ports/CVEs, Markdown Security Review Card PLG, bilingual GreasyFork READMEs, and 100% passing syntax + unit/regression + Headless Chromium E2E + live-network smoke + visual screenshot audit.
- [x] **Phase 2 (Completed & Verified — `@linkscope/core` + Native MV3 Extension + Kinetic Morphing Badge `v2.2.0`)**: Extracted zero-dependency shared engine to `packages/core/`; built `1.416 MB` (`< 2 MB`) offline `LSGP v1` IPv4/ASN/Country BGP database (`405,962` prefixes, `79,397` ASNs, `242` countries, `< 5 µs` lookup); built full Chrome/Edge + Firefox MV3 extension (`apps/extension/`) with CSP-immune Background Service Worker, Shadow DOM Kinetic Adaptive Morphing Badges (Normal ↔ Expanded modes, 6 triggers, 4 animations, 4 aesthetics), Shadow DOM Hover Cards, Popup Command Deck & Morph Studio, Native Side Panel War-Room (Threat Posture Ring, Interactive SVG Topology Map, Country Distribution Chart, HTML/CSV/Markdown exports), full store submission assets & `dist/` zip packager; upgraded UserScript to `v2.2.0` with Kinetic Morphing Badges.
- [x] **Phase 2.5 (Completed & Verified — `v2.2.1` Hardening, Zero-Reflow Detached Morph, Coexistence, 4-Tab Parity & Live Firefox Gecko E2E)**: Permanently eliminated P0 line-wrap morph oscillation via Zero-Reflow Detached Shadow DOM Floating Overlay (`0px` resting shift, `0Hz` oscillation across both Chrome Blink & Firefox Gecko, normal & `cyber_swap` presets); shipped Cross-World Auto-Yield Coexistence (`data-linkscope-ext="active"` + `linkscope:ext-ready` teardown + separated `data-ls-ext-*`/`data-ls-us-*` namespaces); added `MAX_CONCURRENT_DOH = 6` queue, transient retry recovery, `code: ''` non-poisoning cache guard, `chrome.storage.session` tab intel persistence, Smart Hybrid 24h online City enrichment with domain-wide badge broadcast, and Firefox Xray-safe URL tracker stripping; upgraded Extension Popup to Full 4-Tab Parity Command Deck with 10 built-in UI languages + `_locales/` + preserved browser `Intl.DisplayNames` locale; bumped Firefox AMO `strict_min_version` to `140.0` (0 `web-ext lint` errors) and verified live in real Headless Firefox 159 Gecko via WebDriver BiDi; generated & visually audited 4 1280×800 Storefront/GreasyFork preview PNGs (`docs/previews/`) and refreshed bilingual GreasyFork READMEs.
- [ ] **Phase 3 (New Conversation C)**: Build **Cloudflare Workers Hosted War-Room (`apps/cloud`)** + **LemonSqueezy/ExtensionPay Pro Billing** + transparent high-CPA partner hub + global launch (`Show HN`, Product Hunt, Reddit `r/cybersecurity`/`r/OSINT`/`r/webdev`, V2EX, ScriptCat).

---

## 4. Permanent Engineering & Visual Verification Standard

- **Visual Screenshot Audit Gate (Mandatory for all UI/Badge/Card/Flag/Theme changes)**: Never rely solely on DOM-text or unit assertions for visual work (e.g., Windows omits Regional Indicator Flag Emoji in Segoe UI Emoji, rendering `🇸🇬` as monochrome `SG` even though DOM text checks pass!). Whenever visual UI elements change, render a real high-DPI (`--force-device-scale-factor=2`) Headless Chromium PNG showcase outside the repo (under brain `scratch/`) testing both Dark & Light backgrounds, strict CSP (`default-src 'none'; img-src 'none'`), `<base href>`, and hostile host CSS resets (`svg { width: 300px; height: 300px; }`), and **visually inspect every rendered PNG directly with `read_file`** before marking the task complete.

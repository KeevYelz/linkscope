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
| **GreasyFork `#604584`** | Configured with **GitHub Auto-Sync** (`KeevYelz/linkscope` `main` → `linkscope.user.js` + bilingual READMEs). Pushing version bumps to `main` automatically syncs GreasyFork `#604584`. | Live `@namespace` is locked to `https://greasyfork.org/scripts/604584`. `v2.2.0` (Kinetic Adaptive Morphing Badges + 216+ Offline SVG Vector Flags) + updated bilingual READMEs ready for auto-sync on `git push origin main`. |
| **Shared Core Engine** | `packages/core/` (`@linkscope/core` v2.2.0, zero-dependency pure ESM) | Modular shared engine: `security.js` (XSS escaper + IPv4 codecs + 0–100 Risk Scoring), `flags.js` (216+ custom inline SVG flags / 251 ISO regions), `cloud.js` (34+ Cloud/CDN + direct BGP ASN map), `redirects.js` (OAuth/SSO/Share-safe unwrapper + tracker sanitizer), `intel.js` (DoH/Shodan/RDAP/GeoIP adapters), `geoip-binary.js` (`LSGP v1` binary codec), `badge-morph.js` (Kinetic Morphing Badge engine), `themes.js` (5 themes), `reports.js` (Markdown Card / Briefing / CSV / HTML War-Room). |
| **Local Flagship UserScript** | `apps/userscript/src/linkscope.user.js` (`v2.2.0`, Pure Zero-`@antifeature` Edition + Kinetic Adaptive Morphing Badges) | Upgraded with two-state **Kinetic Adaptive Morphing Badges** (Normal Mode ↔ Expanded Mode, 6 configurable triggers, 4 GPU-accelerated CSS Grid `0fr ↔ 1fr` spring animations, 4 aesthetics `Aurora`/`Prism`/`Neon`/`Minimal`, 4 one-click presets, smart city-state deduplication), plus all v2.1.1 vector flags, Shodan CVEs, and Markdown Security Review Card. |
| **Native MV3 Extension** | `apps/extension/` (`v2.2.0` Chrome/Edge + Firefox MV3 + POSIX-slash `dist/*.zip` packager) | Built with **`1.416 MB` (`1,484,854` bytes, `< 2 MB`) offline `LSGP v1` IPv4/ASN/Country BGP binary DB** (`405,962` prefixes, `79,397` ASNs, `242` countries, `< 4 µs` avg / `260K+` lookups/sec), 100% webpage-CSP-immune Background Service Worker (cold-start storage-hydration safe, debounced `storage.sync`, streaming 302 shortener probe), Shadow DOM Kinetic Morphing Inline Badges (`adoptedStyleSheets`, SPA `href`-reuse observer, original-link restoration on toggle), Shadow DOM Hover Cards (5 themes + live-updating Risk Score after async Shodan + `0ms Local` indicator), Popup Command Deck & Live Morph Studio, Native Side Panel "Live Link Intelligence War-Room" (Threat Posture Ring, Interactive SVG Infrastructure Topology Map, Clickable Country Distribution Chart, HTML/CSV/Markdown exports — visually verified at both `500px` and narrow `360px`), rasterized 16/32/48/128 PNG icons, privacy policy & bilingual store listings. |
| **GitHub `b921603/linkscope-config`** | Live (`partner.json` with `aadsUnitId: ""`) | Retired legacy remote config. Dropped entirely from `v2.1.0` UserScript (zero remote config/ad fetching). |
| **A-Ads Unit `2461578`** | Retired from UserScript | Do **NOT** inject into arbitrary third-party webpage DOM (high IVT ban risk & GreasyFork violation). Archived in `docs/archive/partner.json` only. |
| **Legacy Disk Cleanup** | Completed in Phase 0 | Reclaimed ~2.65 GB (`edge_automation_profile/`) and removed scattered root scratch duplicates. |

---

## 3. Milestone Tracker

- [x] **Phase 0**: SSOT Monorepo scaffolded at `scratch/linkscope`, Git initialized, baseline tests passing, legacy 2.65 GB clutter cleaned.
- [x] **Phase 1 (Completed & Shipped to GitHub + GreasyFork `#604584` Auto-Sync)**: Executed `docs/PHASE1_V2_1_SPEC.md` (`v2.1.0`) and visual craft upgrade (**`v2.1.1`**) → pure zero-`@antifeature` flagship edition with 216+ offline full-color inline `<svg>` vector flags (251 ISO regions, 100% Windows/macOS/Linux & strict-CSP safe), embedded Shodan InternetDB ports/CVEs, Markdown Security Review Card PLG, bilingual GreasyFork READMEs, and 100% passing syntax + unit/regression + Headless Chromium E2E + live-network smoke + visual screenshot audit.
- [x] **Phase 2 (Completed & Verified — `@linkscope/core` + Native MV3 Extension + Kinetic Morphing Badge `v2.2.0`)**: Extracted zero-dependency shared engine to `packages/core/`; built `1.416 MB` (`< 2 MB`) offline `LSGP v1` IPv4/ASN/Country BGP database (`405,962` prefixes, `79,397` ASNs, `242` countries, `< 5 µs` lookup); built full Chrome/Edge + Firefox MV3 extension (`apps/extension/`) with CSP-immune Background Service Worker, Shadow DOM Kinetic Adaptive Morphing Badges (Normal ↔ Expanded modes, 6 triggers, 4 animations, 4 aesthetics), Shadow DOM Hover Cards, Popup Command Deck & Morph Studio, Native Side Panel War-Room (Threat Posture Ring, Interactive SVG Topology Map, Country Distribution Chart, HTML/CSV/Markdown exports), full store submission assets & `dist/` zip packager; upgraded UserScript to `v2.2.0` with Kinetic Morphing Badges; verified 100% passing `@linkscope/core` tests + GeoIP 100K-lookup stress benchmark + UserScript 13 unit suites + UserScript Chromium E2E + real Headless Chromium unpacked MV3 Extension E2E + 2× HiDPI visual screenshot audit (`audit_badges_dark_light.png`, `audit_hover_cards_themes.png`, `audit_popup.png`, `audit_sidepanel_warroom.png`).
- [ ] **Phase 3 (New Conversation C)**: Build **Cloudflare Workers Hosted War-Room (`apps/cloud`)** + **LemonSqueezy/ExtensionPay Pro Billing** + transparent high-CPA partner hub + global launch (`Show HN`, Product Hunt, Reddit `r/cybersecurity`/`r/OSINT`/`r/webdev`, V2EX, ScriptCat).

---

## 4. Permanent Engineering & Visual Verification Standard

- **Visual Screenshot Audit Gate (Mandatory for all UI/Badge/Card/Flag/Theme changes)**: Never rely solely on DOM-text or unit assertions for visual work (e.g., Windows omits Regional Indicator Flag Emoji in Segoe UI Emoji, rendering `🇸🇬` as monochrome `SG` even though DOM text checks pass!). Whenever visual UI elements change, render a real high-DPI (`--force-device-scale-factor=2`) Headless Chromium PNG showcase outside the repo (under brain `scratch/`) testing both Dark & Light backgrounds, strict CSP (`default-src 'none'; img-src 'none'`), `<base href>`, and hostile host CSS resets (`svg { width: 300px; height: 300px; }`), and **visually inspect every rendered PNG directly with `read_file`** before marking the task complete.

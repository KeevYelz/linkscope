# 🌐 LinkScope — Hyperlink IP, Geo, Redirect & Threat Inspector

> **See where every link really goes — with zero layout shift and zero ads.**
> Real-time destination IP, **Zero-Reflow Kinetic Morphing Badges** (detached Shadow DOM floating overlay · `0px` shift · `0Hz` flicker), **216+ offline full-color inline SVG vector country flags** (crisp on Windows/macOS/Linux & 100% strict-CSP safe), 34+ Cloud/CDN fingerprints, **live Shodan open ports & CVE badges**, OAuth-safe multi-hop redirect unwrapping, and one-click **Markdown Security Review Cards**.

![LinkScope Kinetic Morphing Badges — Zero Layout Shift](https://raw.githubusercontent.com/KeevYelz/linkscope/main/docs/previews/01-kinetic-morph-badge.png)

![LinkScope Threat Intelligence Hover Cards & Markdown Security Card](https://raw.githubusercontent.com/KeevYelz/linkscope/main/docs/previews/02-threat-hover-card.png)

---

### 🛡️ Pure Flagship Privacy Guarantee (Zero `@antifeature`)
- **Zero Ads & Zero Affiliate Injection**: Never injects banners, iframes, or affiliate tags into page links.
- **Zero Wildcard `@connect *`**: Explicitly restricted to transparent public infrastructure APIs only (`dns.google`, `cloudflare-dns.com`, `doh.pub`, `ipwho.is`, `free.freeipapi.com`, `internetdb.shodan.io`, the 5 RIR RDAP registries, and `translate.googleapis.com`).
- **Cookie-Safe & Scroll-Safe Networking**: Every API call uses `anonymous: true` so your cookies are never leaked. Shorteners (`bit.ly`, `t.co`, `reurl.cc`, etc.) are **never probed in the background while scrolling** — only on-demand when you explicitly hover or click, while `youtu.be` and `redd.it` resolve statically with zero HTTP requests.
- **Capability-Negotiated Mutual-DLC Coexistence**: If you also install the LinkScope Native MV3 Extension (`v2.3.0`), the UserScript reads the one-way `data-linkscope-ext-caps` capability protocol and cleanly yields every overlapping UI/DOM module (0 duplicate badges, 0 fighting) while allowing non-overlapping custom DLC hooks to coexist cleanly.

---

### ✨ Key Features

#### 1. ✨ Zero-Reflow Kinetic Adaptive Morphing Badges *(Upgraded in v2.2.1)*
- Keep dense pages clean with a compact resting pill (e.g., Flag-only or Country) that smoothly unfolds into full telemetry (`Country · City · IP · Cloud/CDN · Ping`) on hover inside a **detached Shadow DOM floating overlay**.
- **Mathematically `0px` document reflow & `0Hz` oscillation**: Resting badges never change width or jump across line-wrap boundaries, even on narrow columns or swap presets (`Country ⇄ IP & Cloud`).
- Independent **Normal Mode** vs **Expanded Mode** matrices, **6 morph triggers**, **4 spring animations**, **4 aesthetics** (`Aurora`, `Prism`, `Neon`, `Minimal`), and **4 one-click presets**.

#### 2. 📡 Built-in Shodan InternetDB Open Ports & CVE Badges
Hover any external link to inspect live exposed services from Shodan InternetDB (no API key required):
- Displays **Open Ports** inline (highlighting sensitive ports like `22`, `3389`, `3306`, `6379`, `27017`).
- Displays a live **Known CVE Count Badge** (`✅ 0 known CVEs` or `🚨 N CVEs ↗`) linking directly to `shodan.io/host/<ip>`.

#### 3. 📝 One-Click Markdown Security Review Card
Click **Copy Markdown Card** on any hover card to copy a structured Markdown block ready for **GitHub Issues, PRs, Discord, Slack, or SOC tickets** — complete with destination URL, HTTPS/HTTP status, IP, flag, country, city, Cloud/ASN, Shodan ports/CVEs, redirect hops, and OSINT audit links.

#### 4. 🔀 OAuth-Safe Redirect Unwrapping & Tracker Stripping
- Unwraps multi-hop redirects across Google, YouTube, Facebook, Bing, Yahoo, Steam, Reddit, Zhihu, Bahamut, and more.
- **Zero Auth/Login Breakage**: Strictly excludes OAuth, SSO, SAML, Login, Sign-In, Callback, Share (`sharer`, `intent/tweet`), and Google Translate routes.
- Strips tracking parameters (`utm_*`, `fbclid`, `gclid`, `msclkid`, `ttclid`, `spm`, etc.) and flags **Punycode homograph phishing domains** (`xn--*`) and unencrypted **HTTP** links.

#### 5. 🌍 216+ Offline Full-Color Inline SVG Vector Flags & 34+ Cloud/CDN Fingerprints
- Pure inline `<svg>` DOM vector flags covering **251 ISO 3166-1 alpha-2 regions** — zero external `flagcdn` requests, zero `<img>` tags, crisp full-color rendering on **Windows, macOS, and Linux** even under strict CSP (GitHub, X, Proton, banking portals) and aggressive host CSS resets.
- Identifies **34+ Cloud, CDN & VPS providers** (Cloudflare, AWS, Google Cloud, Azure, Fastly, Akamai, Vercel, Netlify, GitHub, DigitalOcean, Vultr, Hetzner, OVHcloud, Linode, Render, Fly.io, Railway, Supabase, HiNet, etc.).

#### 6. 📊 Interactive HTML War-Room, CSV Export, 5 Themes & 196+ Languages
- Export every link on the current page into a standalone dark-mode **HTML Intelligence War-Room Report** or UTF-8 **CSV spreadsheet**.
- 5 themes (`Auto`, `Obsidian Dark`, `Frosted Light`, `Cyber Neon`, `Minimal Mono`), staged live preview, and **196+ languages** (including RTL layouts).

---

### 🧩 Also Available: LinkScope Native MV3 Browser Extension (Chrome / Edge / Firefox)

![LinkScope Native MV3 Side Panel War-Room & 4-Tab Command Deck](https://raw.githubusercontent.com/KeevYelz/linkscope/main/docs/previews/03-warroom-sidepanel.png)

![LinkScope Privacy-First 0ms Offline Architecture](https://raw.githubusercontent.com/KeevYelz/linkscope/main/docs/previews/04-privacy-zero-reflow.png)

Want **0ms local offline GeoIP/ASN resolution** (`1.41 MB` global BGP index with `405,962` prefixes, zero API rate limits), a **Native Side Panel Live Topology War-Room**, 4-tab Command Deck, and 100% CSP-immune Service Worker networking?
👉 **[github.com/KeevYelz/linkscope](https://github.com/KeevYelz/linkscope#native-mv3-extension)**

---

### ⌨️ Shortcuts & Controls
- **`Alt + S`**: Toggle Settings Studio Drawer
- **Click any inline badge**: Pin the Hover Intelligence Card in place (or toggle morph in `Click Toggle` mode)
- **`Esc`**: Close pinned Hover Card, detached Morph Overlay, or Settings Drawer (reverts unsaved visual previews)

---

### 📋 Changelog — `v2.3.0` (Capability-Negotiated Mutual-DLC Protocol, Translator Shield & GeoIP Consistency)
- **NEW**: Upgraded cross-world Extension coexistence to a safe one-way **Capability-Negotiated Mutual-DLC Protocol** (`data-linkscope-ext-caps` + `linkscope:ext-ready` capabilities payload), yielding every overlapping module cleanly with zero conflict while keeping non-overlapping UserScript DLC hooks cleanly composable.
- **FIX**: Added **Translator-Exclusion Shield** (`translate="no"`, `notranslate`, `skiptranslate`, plus defensive CSS) across all badges, hover cards, and studio drawer so external bilingual webpage translators (e.g., Immersive Translate) never corrupt badge latency (`123ms 123毫秒`) or telemetry text.
- **FIX**: Validated GeoIP response IP consistency (`data.ip` / `data.ipAddress` matching queried IP) and ignored editable `<input>`/`<textarea>`/`[contenteditable]` targets on `Alt+S`.

### 📋 Changelog — `v2.2.1` (Zero-Reflow Detached Morph & Extension Auto-Yield)
- **FIX (P0)**: Permanently eliminated the high-speed badge morph oscillation / ghosting loop on narrow wrapping lines by redesigning morph expansion into a **Zero-Reflow Detached Shadow DOM Floating Overlay** (`0px` shift on resting badges, `min-width >= resting width` even for `cyber_swap` presets, `inset box-shadow` for `Prism` rail, viewport edge clamping, scroll/resize sync, hover hysteresis, and unified Hover Card corridor).
- **NEW (P0)**: Implemented **Cross-World Auto-Yield Coexistence** (`data-linkscope-ext="active"` sentinel + `linkscope:ext-ready` teardown) and separated DOM attribute namespaces (`data-ls-us-*` vs `data-ls-ext-*`) so users running both the MV3 Extension and UserScript get a single clean badge with zero conflicts.
- **POLISH**: Stabilized Settings Drawer live badge preview against hover wrap oscillation and refreshed bilingual documentation with 1280×800 product previews.

### 📋 Changelog — `v2.2.0` (Kinetic Adaptive Morphing Badges)
- **NEW**: Dual-state **Kinetic Adaptive Morphing Inline Badges** (Normal Mode ↔ Expanded Mode) with 6 triggers, 4 spring motions, 4 aesthetics, 4 one-click presets, smart city-state deduplication, and zero-orphan `·` separator diffing.

### 📋 Changelog — `v2.1.1` & `v2.1.0`
- **NEW**: Built-in **216+ offline full-color inline `<svg>` Vector Flag Engine** (251 ISO regions), **Shodan InternetDB Open Ports & CVE Badges**, one-click **Markdown Security Review Card**, pure zero-`@antifeature` architecture, hardened OAuth/Login/Share-safe redirect unwrapping, and full XSS elimination.

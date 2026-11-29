# 🌐 LinkScope — Hyperlink IP, Geo, Redirect & Threat Inspector

> **See where every link really goes before you click.** Real-time destination IP, **216+ offline full-color inline SVG vector country flags** (crisp on Windows/macOS/Linux & 100% CSP-immune), 34+ Cloud/CDN fingerprints, **live Shodan open ports & CVE badges**, OAuth-safe multi-hop redirect unwrapping, and one-click **Markdown Security Review Cards** — all inside a 100% isolated, zero-ad Shadow DOM UI.

---

### 🛡️ Pure Flagship Privacy Guarantee (Zero `@antifeature`)
- **Zero Ads & Zero Affiliate Injection**: Never injects banners, iframes, or affiliate tags into page links.
- **Zero Wildcard `@connect *`**: Explicitly restricted to transparent public infrastructure APIs only (`dns.google`, `cloudflare-dns.com`, `doh.pub`, `ipwho.is`, `free.freeipapi.com`, `internetdb.shodan.io`, the 5 RIR RDAP registries, and `translate.googleapis.com`).
- **Cookie-Safe & Scroll-Safe Networking**: Every API call uses `anonymous: true` so your cookies are never leaked. Shorteners (`bit.ly`, `t.co`, `reurl.cc`, etc.) are **never probed in the background while scrolling** — only on-demand when you explicitly hover or click, while `youtu.be` and `redd.it` resolve statically with zero HTTP requests.
- **100% XSS-Escaped Shadow DOM**: All remote DNS/GeoIP/RDAP/Shodan fields are strictly sanitized and rendered inside Shadow DOM without breaking host-page CSS or layout.

---

### ✨ Key Features

#### 1. 📡 Built-in Shodan InternetDB Open Ports & CVE Badges *(New in v2.1.0)*
Hover any external link to inspect live exposed services from Shodan InternetDB (no API key required):
- Displays **Open Ports** inline (highlighting sensitive ports like `22`, `3389`, `3306`, `6379`, `27017`).
- Displays a live **Known CVE Count Badge** (`✅ 0 known CVEs` or `🚨 N CVEs ↗`) linking directly to the human-readable `shodan.io/host/<ip>` report.
- Automatically cached in L1/L2 storage so repeat lookups are instant.

#### 2. 📝 One-Click Markdown Security Review Card *(New in v2.1.0)*
Need to share link intel in a **GitHub Issue, Pull Request, Discord, Slack, or incident ticket**? Click **Copy Markdown Card** on any hover card to copy a structured Markdown block containing:
- Destination URL & HTTPS/HTTP transport status
- Server IP, flag, country, city, and Cloud/ASN provider
- Shodan Open Ports & Known CVEs
- Unwrapped redirect chain & stripped tracker count
- Direct audit links (`who.is`, `bgp.he.net`, `shodan.io`, `virustotal.com`)

#### 3. 🔀 OAuth-Safe Redirect Unwrapping & Tracker Stripping
- Unwraps multi-hop redirects across Google, YouTube, Facebook, Bing, Yahoo, Steam, Reddit, Zhihu, Bahamut, and more.
- **Zero Auth/Login Breakage**: Strictly excludes OAuth, SSO, SAML, Login, Sign-In, Callback, Share (`sharer`, `intent/tweet`), and Google Translate flows so login buttons and share links never break.
- Strips tracking parameters (`utm_*`, `fbclid`, `gclid`, `msclkid`, `ttclid`, `spm`, etc.) and scopes `?si=` removal strictly to `youtube.com` / `youtu.be`.
- Detects suspected **Punycode homograph phishing domains** (`xn--*`) and unencrypted **HTTP** endpoints.

#### 4. 🌍 Offline Full-Color Inline SVG Vector Flags & 34+ Cloud/CDN Fingerprints *(Upgraded in v2.1.1)*
- Built-in **216+ custom vector flags (251 ISO 3166-1 alpha-2 regions)** rendered as pure inline `<svg>` DOM elements with zero external `flagcdn` requests, zero `<img>` tags, zero inline `style=` attributes, and zero `<clipPath>`/`url(#...)` references — crisp full-color flags on **Windows, macOS, and Linux** even on the strictest CSP websites (GitHub, X, Proton, banking portals) and under aggressive host-page CSS resets.
- Dual-contrast hairline framing makes white-edged flags (Japan, Singapore, South Korea, Poland, Israel) and dark-edged flags (Germany, UK, Australia, US) pop cleanly on both **Obsidian Dark** and **Frosted Light** themes.
- Identifies **34+ Cloud, CDN & VPS providers** (Cloudflare, AWS, Google Cloud, Azure, Fastly, Akamai, Vercel, Netlify, GitHub, DigitalOcean, Vultr, Hetzner, OVHcloud, Linode, Render, Fly.io, Railway, Supabase, and more).
- Combines configurable badge segments (Flag · Country · City · IP · Cloud · Ping) with tabular-numeral alignment and subtle inline HTTP warnings without mutating host headings or causing layout thrashing.

#### 5. 📊 Full-Page Interactive HTML War-Room & CSV Export
- Export every link on the current page into a standalone, searchable dark-mode **HTML Intelligence War-Room Report** (with KPI cards, Shodan ports/CVEs, HTTP risk counts, and quick OSINT audit buttons) or a UTF-8 **CSV spreadsheet**.

#### 6. 🛠️ One-Click OSINT, RDAP & Regional Utility Lookups
- **Live RIR RDAP Drawer** (ARIN, APNIC, RIPE, LACNIC, AFRINIC) directly inside the hover card.
- Direct links to **Domain Whois (`who.is`)**, **IP / BGP Routing (`bgp.he.net`)**, **Shodan Host**, **VirusTotal**, **Wayback Machine**, **ICANN Lookup**, **SSL Labs**, **URLScan**, plus **SteamDB / IsThereAnyDeal** for gaming links and regionalized **CamelCamelCamel / PriceSpy / BigGo** price history for retail links.

#### 7. 🎨 4-Tab Shadow DOM Studio & 196+ Languages
- 5 themes (`Auto`, `Obsidian Dark`, `Frosted Light`, `Cyber Neon`, `Minimal Mono`) with custom accent colors and **staged live preview** (closing without Save reverts cleanly).
- Built-in support for **196+ languages** (including RTL layouts) with batched on-demand translation and custom BCP-47 tag support.

---

### 📸 Preview Screenshots
See the uploaded gallery below showcasing:
1. **Inline Link Badges & Hover Intelligence Card** (country flag, IP, ASN/Cloud, hop chain, Shodan ports/CVEs, OSINT actions)
2. **4-Tab Shadow DOM Customization Studio** (Display, Appearance, Network & Security, 196+ Languages & Export)
3. **Standalone Interactive HTML War-Room Report** (KPI dashboard, real-time filtering, security audit table)

---

### ⌨️ Shortcuts & Controls
- **`Alt + S`**: Toggle Settings Studio Drawer
- **Click any inline badge**: Pin the Hover Intelligence Card in place
- **`Esc`**: Close pinned Hover Card or Settings Drawer (reverts unsaved visual previews)

---

### 🧩 Now Available: LinkScope Native MV3 Extension (Chrome / Edge / Firefox)
Want **0ms local offline GeoIP/ASN resolution** (1.4 MB global BGP database, zero API rate limits), a **Native Side Panel War-Room** with an interactive SVG Topology Map, and 100% CSP-immune Background Service Worker networking? Build or grab the MV3 extension on GitHub:
👉 **[github.com/KeevYelz/linkscope](https://github.com/KeevYelz/linkscope#native-mv3-extension)**

---

### 📋 Changelog — `v2.2.0` (Kinetic Adaptive Morphing Badges)
- **NEW**: **Kinetic Adaptive Morphing Inline Badges (Normal Mode ↔ Expanded Mode)** — keep dense pages clean with a compact resting badge (e.g., flag-only or country) that smoothly unfolds into full telemetry (Country · City · IP · Cloud/CDN · Ping) with GPU-accelerated CSS Grid `0fr ↔ 1fr` spring animations!
- **NEW**: Independent **Normal Mode** vs **Expanded Mode** field matrices, **6 configurable morph triggers** (`Hover Badge`, `Hover Link`, `Hold Alt + Hover`, `Click Toggle`, `Always Expanded`, `Off`), **4 transition motions** (`Spring Glide`, `Elastic Snap`, `Cinematic Unfold`, `Instant`), **4 visual aesthetics** (`Aurora Glass Glow`, `Prism Accent Rail`, `Cyber Neon Halo`, `Minimal Hairline`), and **4 one-click presets** inside the Settings Drawer.
- **POLISH**: Smart city-state deduplication (prevents redundant `Singapore · Singapore` / `Hong Kong · Hong Kong`) and mathematically zero-orphan `·` separator diffing across all field combinations.

### 📋 Changelog — `v2.1.1` (Offline Inline SVG Vector Flag Engine & Visual Craft Polish)
- **NEW**: Built a **zero-network, 100% CSP-immune full-color inline `<svg>` Vector Flag Engine** covering **216+ custom flag geometries (251 ISO regions)** plus deterministic ISO fallback badges and a vector Globe fallback — permanently fixing Windows monochrome `SG`/`US`/`TW` emoji fallback without external `flagcdn` requests or `<img>` tags.
- **POLISH**: Deployed crisp vector flags across all visual DOM surfaces: inline badges (`16×11`), hover intelligence card header (`22×15`), Settings Studio Live Badge Preview (`16×11`), Quick-Language buttons (`15×10`), Language Region Preview (`16×11`), and exported standalone HTML War-Room reports (`18×12`), while keeping native Unicode flag emoji strictly for plain-text Markdown Security Review Cards.
- **POLISH**: Added dual-contrast inner hairline framing on SVG flags, full `!important` SVG & typography isolation against hostile host-page `svg` resets (`width`/`stroke`/`fill`/`filter`/`opacity`/`border`/`transform`), `tabular-nums` alignment, smooth `120ms` hover card entrance animation, overflow-proof responsive OSINT action grid across Compact/Standard/Wide densities, single-line War-Room pills, subtle inline HTTP warning indicators, theme-adaptive Shodan/CVE contrast, and fixed `0ms` latency display & `UK -> GB` emoji edge cases.

### 📋 Changelog — `v2.1.0` (Pure Flagship UX Overhaul)
- **NEW**: Embedded live **Shodan InternetDB Open Ports & CVE Badges** directly on the hover card (cached, zero API key).
- **NEW**: Added one-click **Copy Markdown Security Review Card** button for GitHub/Discord/Slack security workflows.
- **NEW**: Zero-`@antifeature` Pure Flagship architecture — removed all legacy ad iframes, affiliate link rewriting, remote partner sync, and wildcard `@connect *`.
- **FIX**: Replaced dead `whois365.com` with `who.is` (Domain) and `bgp.he.net` (IP/BGP); replaced broken Quad9 `:5053` DoH with `doh.pub` JSON DoH (auto-migrates saved configs).
- **FIX**: Hardened redirect unwrapper to protect OAuth/SSO/Login/Share/Translate flows, scope Yahoo `/RU=` strictly to Yahoo hosts, scope `?si=` strictly to YouTube, and remove indiscriminate `data-url` overrides.
- **FIX**: Resolved hover card self-dismissal (`isTransitLocked`), async hover race conditions (`hoverRequestSeq`), XSS escaping across all dynamic UI & exports, CSP-immune emoji flags, direct `free.freeipapi.com` fallback, batched Google Translate requests (<1,800 chars), memoized language list, non-destructive `draftConfig` settings preview, and `document.body === null` XML/SVG/JSON safety guard.

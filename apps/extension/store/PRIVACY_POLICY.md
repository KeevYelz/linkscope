# LinkScope Browser Extension — Privacy Policy

**Last Updated**: 2026-11-30  
**Publisher**: KeevYelz (`https://github.com/KeevYelz/linkscope`)

## 1. Core Privacy Commitment
LinkScope is built with a **Local-First, Zero-Tracking** architecture:
- **Zero Analytics / Zero Telemetry**: LinkScope does not collect, log, sell, or transmit your browsing history, personal identity, cookies, or page contents to any proprietary tracking server.
- **0ms Local Offline GeoIP Database**: Country, ASN, and cloud/CDN provider lookups for IPv4 addresses execute 100% locally inside your browser using a bundled public-domain BGP binary database (`geoip.lsgp.gz`, PDDL-1.0 via iptoasn.com). No IP address needs to leave your device for basic GeoIP/ASN badge rendering.
- **196+ Language Offline Pack**: All 196+ interface languages are precompiled into a single local compressed bundle (`assets/i18n/packs.json.gz`). Language switching requires zero external requests. For unlisted custom BCP-47 tags, LinkScope uses Chrome's local on-device AI `Translator` API when available, or an optional HTTPS relay URL explicitly configured by the user.
- **Zero Webpage Ad Injection**: LinkScope never injects third-party advertisements or covert affiliate tags into visited webpages.

## 2. Network Requests Performed Only When Needed
All network requests are executed exclusively from the extension's isolated Background Service Worker with `credentials: "omit"` (no cookies or authentication headers attached):
1. **DNS-over-HTTPS (DoH)**: Resolves external link hostnames to IP addresses using your chosen public resolver (`dns.google`, `cloudflare-dns.com`, or `doh.pub`).
2. **On-Demand Hover Enrichment**: When you hover or inspect a link, LinkScope may query public security registries (`internetdb.shodan.io` for open ports/CVEs, RIR RDAP registries like `rdap.arin.net` for IP allocation metadata, and GeoIP APIs `ipwho.is` / `free.freeipapi.com` for physical PoP city-level details or unmapped IPs).
3. **On-Demand Shortener Unwrapping**: Opaque short links (e.g., `bit.ly`, `t.co`) are probed anonymously (`Range: bytes=0-2048`, `credentials: "omit"`) **only when hovered or clicked** — never automatically during page scroll.

## 3. Firefox AMO `data_collection_permissions` Disclosure
In Firefox (`manifest.json`), LinkScope declares `data_collection_permissions.required: ["browsingActivity"]` strictly to remain 100% transparent with Mozilla AMO review policies because inspecting external hyperlinks on a visited page transmits destination link hostnames/IPs to the public DoH/GeoIP/Shodan/RDAP resolvers listed in Section 2. LinkScope itself operates **zero** backend telemetry servers and never collects or retains user browsing history.

## 4. Local Storage Usage
- `chrome.storage.sync`: Stores your UI preferences (themes, Kinetic Morphing Badge configuration, accent color, language, floating trigger style, excluded domains).
- `chrome.storage.local`: Caches recent domain/IP intelligence locally (24-hour TTL), floating trigger drag coordinates, onboarding dismissal state, and optional custom-tag dynamic translation cache (`ls_dynamic_i18n_v1`). You can clear cached domain/IP data at any time.
- `chrome.storage.session`: Temporarily stores active-tab War-Room link telemetry across MV3 Service Worker idle restarts; cleared automatically when the browser closes.

## 5. Permissions Justification
- `storage`: Persists user preferences, local DNS/GeoIP cache, and session War-Room telemetry.
- `sidePanel` (Chrome/Edge) / `sidebar_action` (Firefox): Powers the Live Link Intelligence War-Room panel (with automatic extension-tab fallback on Firefox Android).
- `contextMenus`: Adds right-click link inspection, Markdown Security Card copy, and toolbar studio/export/cache commands.
- `tabs`: Displays real-time intelligence specific to the active browser tab and supports Firefox Android War-Room tab fallback.

## 6. Contact
Questions or security reports: `https://github.com/KeevYelz/linkscope/issues`

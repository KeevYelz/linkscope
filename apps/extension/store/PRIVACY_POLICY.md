# LinkScope Browser Extension — Privacy Policy

**Last Updated**: 2026-11-29  
**Publisher**: KeevYelz (`https://github.com/KeevYelz/linkscope`)

## 1. Core Privacy Commitment
LinkScope is built with a **Local-First, Zero-Tracking** architecture:
- **Zero Analytics / Zero Telemetry**: LinkScope does not collect, log, sell, or transmit your browsing history, personal identity, cookies, or page contents to any proprietary tracking server.
- **0ms Local Offline GeoIP Database**: Country, ASN, and cloud/CDN provider lookups for IPv4 addresses execute 100% locally inside your browser using a bundled public-domain BGP binary database (`geoip.lsgp.gz`, PDDL-1.0 via iptoasn.com). No IP address needs to leave your device for basic GeoIP/ASN badge rendering.
- **Zero Webpage Ad Injection**: LinkScope never injects third-party advertisements or covert affiliate tags into visited webpages.

## 2. Network Requests Performed Only When Needed
All network requests are executed exclusively from the extension's isolated Background Service Worker with `credentials: "omit"` (no cookies or authentication headers attached):
1. **DNS-over-HTTPS (DoH)**: Resolves external link hostnames to IP addresses using your chosen public resolver (`dns.google`, `cloudflare-dns.com`, or `doh.pub`).
2. **On-Demand Hover Enrichment**: When you hover or inspect a link, LinkScope may query public security registries (`internetdb.shodan.io` for open ports/CVEs, RIR RDAP registries like `rdap.arin.net` for IP allocation metadata, and fallback GeoIP APIs `ipwho.is` / `free.freeipapi.com` for city-level details or unmapped IPs).
3. **On-Demand Shortener Unwrapping**: Opaque short links (e.g., `bit.ly`, `t.co`) are probed anonymously **only when hovered or clicked** — never automatically during page scroll.

## 3. Local Storage Usage
- `chrome.storage.sync`: Stores your UI preferences (themes, Kinetic Morphing Badge configuration, accent color, language, excluded domains).
- `chrome.storage.local`: Caches recent domain/IP intelligence locally (24-hour TTL) to minimize repeat DNS queries. You can clear this cache at any time.

## 4. Permissions Justification
- `storage`: Persists user preferences and local DNS/GeoIP cache.
- `sidePanel` (Chrome/Edge) / `sidebar_action` (Firefox): Powers the Live Link Intelligence War-Room panel.
- `contextMenus`: Adds right-click link inspection & Markdown Security Card copy actions.
- `tabs`: Displays real-time intelligence specific to the currently active browser tab.

## 5. Contact
Questions or security reports: `https://github.com/KeevYelz/linkscope/issues`

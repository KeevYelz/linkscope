# LinkScope Native MV3 Browser Extension (`apps/extension`)

Native Manifest V3 browser extension for **Chrome, Edge, and Firefox**, built on `@linkscope/core` with a bundled `< 2 MB` (`1.416 MB`) **0ms local offline IPv4/ASN/Country BGP binary database** (`assets/geoip.lsgp.gz`).

## Highlights
- **0ms Local Offline GeoIP (`LSGP v1`)**: 405,000+ routed IPv4 prefixes, 79,000+ ASNs, and 242 countries compressed into `1.416 MB` with `< 5µs` binary search lookup inside the Background Service Worker.
- **100% Webpage CSP-Immune**: All DoH, Shodan InternetDB, RIR RDAP, and on-demand shortener probes run inside the isolated MV3 Service Worker with `credentials: "omit"`.
- **Shadow DOM Kinetic Adaptive Morphing Badges**: Shared constructable `CSSStyleSheet` inline badges with configurable **Normal Mode** vs **Expanded Mode**, 6 triggers (`hover_badge`, `hover_link`, `alt_hover`, `click_toggle`, `always_expanded`, `off`), 4 spring animations (`glide`, `snap`, `cinematic`, `instant`), and 4 visual aesthetics (`aurora`, `prism`, `neon`, `minimal`).
- **Native Side Panel "Live Link Intelligence War-Room"**: Threat Posture gauge, interactive SVG Infrastructure Topology Map, clickable Country Distribution chart with inline SVG vector flags, risk filters, live Shodan/RDAP enrichment, and one-click HTML / CSV / Markdown export.

## Build & Package
```bash
# Rebuild the <2MB offline GeoIP binary database from public-domain iptoasn.com
npm run build:geoip

# Build dist/chrome, dist/firefox, and store-ready zip archives
npm run build:extension

# Run full real-Chromium MV3 E2E test suite
npm run test:ext-e2e
```

## Store Assets
- Icons: `icons/logo.svg`, `icons/icon-{16,32,48,128}.png`
- Privacy Policy: `store/PRIVACY_POLICY.md`
- Store Listings: `store/STORE_LISTING.en.md`, `store/STORE_LISTING.zh-TW.md`

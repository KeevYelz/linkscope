# LinkScope — Hyperlink IP, 0ms Offline GeoIP, Kinetic Morphing Badge & Threat Intelligence Suite

> Real-time destination IP, **0ms local offline GeoIP/ASN (< 2 MB BGP binary DB)**, **Kinetic Adaptive Morphing Badges** (Normal Mode ↔ Expanded Mode with spring transitions), **216+ offline inline SVG vector flags**, 34+ Cloud/CDN fingerprints, Shodan open ports & CVEs, OAuth-safe redirect unwrapping, and a **Native Side Panel Link Intelligence War-Room**.

## Architecture (Monorepo)

```text
linkscope/
├── packages/
│   └── core/               # @linkscope/core — Shared zero-dependency pure-JS engine (Security/Risk, 216+ SVG Flags, 34+ Cloud+ASN, OAuth-Safe Redirects, DoH/Shodan/RDAP, LSGP v1 Binary GeoIP, Kinetic Morphing Badge, Themes, Exporters)
├── apps/
│   ├── userscript/         # Pure zero-@antifeature GreasyFork / ScriptCat UserScript (v2.2.0 — Kinetic Morphing Badges + 216+ SVG Flags)
│   │   ├── src/linkscope.user.js
│   │   ├── GREASYFORK_README.en.md
│   │   └── GREASYFORK_README.zh-TW.md
│   ├── extension/          # Native Chrome / Edge / Firefox MV3 Extension (1.416 MB 0ms Offline GeoIP + Shadow DOM Morph Badges + Popup Studio + Side Panel War-Room + Store Assets)
│   └── cloud/              # Phase 3: Cloudflare Workers Hosted War-Room (linkscope.app/r/<id>) + Pro / B2B API
├── scripts/                # GeoIP binary builder, SVG->PNG icon rasterizer, Chrome/Firefox MV3 packager, 2x HiDPI visual audit renderer
├── tests/                  # Core unit suite, 100K GeoIP accuracy/latency benchmark, UserScript 13-suite regression + Chromium E2E, Real Chromium unpacked MV3 Extension E2E, live network smoke
└── docs/
    ├── PROJECT_STATE.md        # Single Source of Truth
    ├── PHASE1_V2_1_SPEC.md     # Phase 1 UX Overhaul Specification
    ├── MONETIZATION_ROADMAP.md # 4-Layer Compliant Revenue Roadmap
    └── archive/                # Archived legacy configs
```

## Quick Commands

```bash
npm run build:geoip       # Download public-domain BGP table & compile <2 MB LSGP v1 offline GeoIP binary DB
npm run build:icons       # Rasterize icons/logo.svg into crisp 16/32/48/128 PNG icons
npm run build:extension   # Build dist/chrome, dist/firefox & store-ready zip archives
npm run test:core         # Run @linkscope/core unit suite (8 suites)
npm run test:geoip        # Run offline GeoIP accuracy & 100,000-lookup latency benchmark
npm run test:unit         # Run UserScript unit & regression test suite (13 suites)
npm run test:e2e          # Run real Headless Chromium UserScript E2E suite
npm run test:ext-e2e      # Run real Headless Chromium unpacked MV3 Extension E2E suite
npm run audit:visual      # Render 2x HiDPI visual audit PNGs (badges, cards, popup, side panel)
npm test                  # Run full build + all automated unit, benchmark & real-Chromium E2E suites
```

## Native MV3 Extension {#native-mv3-extension}
LinkScope's native **Chrome / Edge / Firefox MV3 Extension** is live in `apps/extension/` with:
- **1.416 MB (`< 2 MB`) 0ms Offline IPv4/ASN/Country BGP Database** (`405,962` prefixes, `79,397` ASNs, `242` countries, `< 5 µs` binary search).
- **100% Webpage CSP-Immune Background Service Worker** handling DoH, Shodan InternetDB, Live RDAP, and on-demand shortener probes.
- **Kinetic Adaptive Morphing Shadow DOM Badges** (Normal Mode ↔ Expanded Mode with configurable triggers, spring animations & 4 aesthetics).
- **Native Side Panel "Live Link Intelligence War-Room"** with Threat Posture Gauge, interactive SVG Infrastructure Topology Map, clickable Country Distribution chart, and one-click HTML / CSV / Markdown exports.

Run `npm run build:extension` to produce `dist/linkscope-chrome-mv3.zip` and `dist/linkscope-firefox-mv3.zip` (or load `dist/chrome` unpacked directly in `chrome://extensions`).

## Live Channels
- **GreasyFork Script (`#604584`)**: https://greasyfork.org/en/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector

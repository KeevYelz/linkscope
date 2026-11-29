# LinkScope — Hyperlink IP, Geo, Redirect & Threat Intelligence Suite

> Real-time destination IP, country flag, ASN/CDN cloud provider, multi-hop redirect unwrapping, and security intelligence for every hyperlink on the web.

## Architecture (Monorepo)

```text
linkscope/
├── packages/
│   └── core/               # Shared pure-JS engine (Redirect Guard, DoH/GeoIP/RDAP/Shodan, Cloud Fingerprints, i18n, XSS Escaper)
├── apps/
│   ├── userscript/         # Pure zero-@antifeature GreasyFork / ScriptCat UserScript (v2.1.1 Flagship Reputation Funnel — 216+ Offline SVG Vector Flags)
│   │   ├── src/linkscope.user.js
│   │   ├── GREASYFORK_README.en.md
│   │   └── GREASYFORK_README.zh-TW.md
│   ├── extension/          # Phase 2: Native Chrome / Edge / Firefox MV3 Extension (0ms Offline GeoIP + Side Panel War-Room)
│   └── cloud/              # Phase 3: Cloudflare Workers Hosted War-Room (linkscope.app/r/<id>) + LemonSqueezy Pro / B2B API
├── tests/                  # Automated syntax, unit/regression, live endpoint smoke, and real Headless Chromium E2E tests
└── docs/
    ├── PROJECT_STATE.md        # Single Source of Truth for cross-conversation handoff
    ├── PHASE1_V2_1_SPEC.md     # Exact line-by-line specification for v2.1.0 Extreme UX Overhaul
    ├── MONETIZATION_ROADMAP.md # 4-Layer Compliant Unicorn Revenue Closed-Loop Roadmap
    └── archive/                # Preserved legacy configs & strategy notes
```

## Quick Commands

```bash
npm run lint:userscript   # Syntax verification for linkscope.user.js
npm run test:unit         # Run unit & regression test suite (12 suites)
npm run test:e2e          # Run real Headless Chromium Shadow-DOM E2E suite
npm run test:smoke        # Run real live-network endpoint smoke suite
npm test                  # Run syntax + unit + Headless Chromium E2E
npm run test:all          # Run full verification suite including live network smoke tests
```

## Native MV3 Extension
LinkScope's native Chrome / Edge / Firefox MV3 extension (0ms offline GeoIP/ASN database, Background Service Worker networking immune to host CSP, and Side Panel War-Room) is scheduled for Phase 2 — watch or star this repository for release updates.

## Live Channels
- **GreasyFork Script (`#604584`)**: https://greasyfork.org/en/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector

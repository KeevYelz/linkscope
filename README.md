# LinkScope — Hyperlink IP, Geo, Redirect & Threat Intelligence Suite

> Real-time destination IP, country flag, ASN/CDN cloud provider, multi-hop redirect unwrapping, and security intelligence for every hyperlink on the web.

## Architecture (Monorepo)

```text
linkscope/
├── packages/
│   └── core/               # Shared pure-JS engine (Redirect Guard, DoH/GeoIP/RDAP/Shodan, Cloud Fingerprints, i18n, XSS Escaper)
├── apps/
│   ├── userscript/         # Pure zero-@antifeature GreasyFork / ScriptCat UserScript (Flagship Reputation Funnel)
│   │   └── src/linkscope.user.js
│   ├── extension/          # Phase 2: Native Chrome / Edge / Firefox MV3 Extension (0ms Offline GeoIP + Side Panel War-Room)
│   └── cloud/              # Phase 3: Cloudflare Workers Hosted War-Room (linkscope.app/r/<id>) + LemonSqueezy Pro / B2B API
├── tests/                  # Automated syntax, unit/regression, endpoint smoke, and real Headless Chromium E2E tests
└── docs/
    ├── PROJECT_STATE.md        # Single Source of Truth for cross-conversation handoff
    ├── PHASE1_V2_1_SPEC.md     # Exact line-by-line specification for v2.1.0 Extreme UX Overhaul
    ├── MONETIZATION_ROADMAP.md # 4-Layer Compliant Unicorn Revenue Closed-Loop Roadmap
    └── archive/                # Preserved legacy configs & strategy notes
```

## Quick Commands

```bash
npm run lint:userscript   # Syntax verification for linkscope.user.js
npm run test:unit         # Run unit & integration test suite
npm run test:e2e          # Run real Headless Chromium Shadow-DOM E2E suite
npm test                  # Run full verification suite
```

## Live Channels
- **GreasyFork Script (`#604584`)**: https://greasyfork.org/en/scripts/604584-linkscope-hyperlink-ip-geo-redirect-inspector
- **Remote Config Repo (Legacy)**: https://github.com/b921603/linkscope-config

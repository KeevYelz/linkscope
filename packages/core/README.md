# `@linkscope/core`

Shared zero-dependency pure JavaScript intelligence engine powering the LinkScope UserScript, Native MV3 Browser Extension, and future Cloud War-Room.

## Modules
- `src/security.js` — XSS HTML/URL/accent/Markdown escaping, IPv4/uint32 codecs, private-IP guards, eTLD+1 matching, Punycode detection, and 0–100 deterministic Risk Scoring (`computeLinkRisk`).
- `src/flags.js` — 216+ custom offline inline `<svg>` vector country flags (251 ISO regions + aliases), 100% CSP-immune, zero `<img>`/`flagcdn`, zero inline `style=`, zero `<clipPath>`/`url(#...)`.
- `src/cloud.js` — 34+ Cloud/CDN/VPS provider fingerprinter supporting both string heuristics and 0ms direct BGP ASN lookup (`ASN_CLOUD_MAP`).
- `src/redirects.js` — Hardened multi-hop redirect unwrapper with strict OAuth / OIDC / SSO / SAML / Login / Share / Translate guards, static `youtu.be`/`redd.it` resolution, and pure tracker stripping (including YouTube-scoped `?si=`).
- `src/intel.js` — Pluggable DoH (`dns.google`, `cloudflare-dns.com`, `doh.pub`), Shodan InternetDB, Live RIR RDAP, Online GeoIP fallback, and reliable OSINT URL builders.
- `src/geoip-binary.js` — `LSGP v1` dual-table (`/24` BGP + exact sub-`/24`) binary codec and `< 0.005ms` `O(log N)` offline IPv4/ASN/Country lookup engine.
- `src/badge-morph.js` — Kinetic Adaptive Morphing Badge engine (Normal Mode ↔ Expanded Mode, zero-orphan separator diffing, 6 triggers, 4 CSS Grid `0fr ↔ 1fr` transition motions, 4 visual aesthetics, 4 presets).
- `src/themes.js` — 5 flagship themes (`auto`, `obsidian`, `frosted`, `cyber`, `minimal`), palette resolver, and `Intl.DisplayNames` country formatters.
- `src/reports.js` — Markdown Security Review Card, Full-Page Markdown Briefing Digest, UTF-8 BOM CSV, and standalone interactive HTML War-Room exporters.

## Testing
```bash
npm run test:core
```

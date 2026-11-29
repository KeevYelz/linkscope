# `@linkscope/core` — Shared Intelligence Engine (Phase 2 Extraction Target)

This package will house the pure, environment-agnostic TypeScript/JavaScript core shared between `apps/userscript` and `apps/extension`:

- `redirect/unwrap.js`: Whitelist-hardened static redirect unwrapper (OAuth/SSO/Share/Translate safe).
- `intel/cloud.js`: 34+ Cloud/CDN/VPS fingerprinting engine (ISP + ASN + CNAME + Domain).
- `intel/shodan.js`: Shodan InternetDB open-port & CVE parser.
- `intel/phishing.js`: Punycode / IDN homograph & lookalike risk analyzer.
- `geo/offline.js`: Phase 2 `<2 MB` compressed IPv4/IPv6 GeoIP + ASN prefix matcher (0ms local lookup).
- `security/escape.js`: Strict HTML/attribute escaping & URL protocol validation.
- `i18n/display.js`: Region display formatting, RTL detection, and memoized language catalog.

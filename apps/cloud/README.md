# LinkScope Cloud War-Room & Billing Backend (`apps/cloud`) — Phase 3 Skeleton

Planned serverless stack (zero idle cost):
- **Runtime**: Cloudflare Workers
- **Storage**: Cloudflare D1 (report metadata & subscriptions) + Cloudflare KV (edge threat & redirect cache)
- **Billing**: LemonSqueezy / ExtensionPay webhook handler for Pro (`$7–$12/mo`) & Team/API (`$49–$299+/mo`) licenses
- **PLG Endpoint**: `https://linkscope.app/r/<id>` — shareable interactive security audit reports with transparent partner hub and extension install CTA

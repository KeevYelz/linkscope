const fs = require('fs');
const path = require('path');
const assert = require('assert');
const net = require('net');

// Raise Node Happy Eyeballs SYN attempt timeout from 250ms to 800ms so high-RTT dual-stack RIRs (LACNIC/AFRINIC)
// neither abort valid >250ms IPv4 SYNs nor stall behind broken single-stack IPv4/IPv6 routes
if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === 'function') {
  net.setDefaultAutoSelectFamilyAttemptTimeout(800);
}

const scriptPath = path.join(__dirname, '..', 'apps', 'userscript', 'src', 'linkscope.user.js');
const scriptCode = fs.readFileSync(scriptPath, 'utf8');

// Extract all @connect directives from the UserScript header
const connectHosts = new Set(
  Array.from(scriptCode.matchAll(/^\/\/\s*@connect\s+(\S+)/gm)).map(m => m[1].toLowerCase())
);

async function fetchWithTimeout(url, opts = {}, timeoutMs = 15000, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
        ...opts
      });
      const text = await res.text();
      return { status: res.status, finalUrl: res.url, text };
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
    }
  }
}

function assertConnectAllowed(urlStr, label) {
  const host = new URL(urlStr).hostname.toLowerCase();
  assert(
    connectHosts.has(host),
    `[${label}] Final host "${host}" (from ${urlStr}) is NOT explicitly listed in @connect header! Allowed: ${[...connectHosts].join(', ')}`
  );
}

(async function runSmokeTests() {
  console.log('=== LinkScope v2.1.0 Real Live-Network Endpoint Smoke Suite ===');
  console.log('Declared @connect hosts:', [...connectHosts].join(', '));
  assert(!connectHosts.has('*'), 'Pure Flagship Edition must NOT declare wildcard @connect *');

  // 1. DoH Resolvers (Google, Cloudflare, DNSPod)
  console.log('\n[1/7] Testing DNS-over-HTTPS JSON Resolvers...');
  const dohTests = [
    { name: 'Google DoH', url: 'https://dns.google/resolve?name=example.com&type=A', headers: {} },
    { name: 'Cloudflare DoH', url: 'https://cloudflare-dns.com/dns-query?name=example.com&type=A', headers: { Accept: 'application/dns-json' } },
    { name: 'DNSPod DoH (doh.pub)', url: 'https://doh.pub/dns-query?name=example.com&type=A', headers: { Accept: 'application/dns-json' } }
  ];
  for (const t of dohTests) {
    assertConnectAllowed(t.url, t.name);
    const res = await fetchWithTimeout(t.url, { headers: t.headers });
    assert.strictEqual(res.status, 200, `${t.name} returned HTTP ${res.status}`);
    const json = JSON.parse(res.text);
    const aRec = Array.isArray(json.Answer) && json.Answer.find(x => x.type === 1);
    assert(aRec && /^(\d{1,3}\.){3}\d{1,3}$/.test(aRec.data), `${t.name} missing valid IPv4 A record: ${res.text.slice(0, 160)}`);
    console.log(`  ✓ ${t.name} -> ${aRec.data}`);
  }

  // 2. GeoIP Primary & Direct Fallback (No 307 redirect)
  console.log('\n[2/7] Testing GeoIP Primary (ipwho.is) & Direct Fallback (free.freeipapi.com)...');
  {
    const ipwhoUrl = 'https://ipwho.is/1.1.1.1';
    assertConnectAllowed(ipwhoUrl, 'ipwho.is');
    const r1 = await fetchWithTimeout(ipwhoUrl);
    assert.strictEqual(r1.status, 200, `ipwho.is returned HTTP ${r1.status}`);
    const d1 = JSON.parse(r1.text);
    assert(d1.success !== false && d1.country_code, `ipwho.is invalid payload: ${r1.text.slice(0, 160)}`);
    console.log(`  ✓ ipwho.is -> ${d1.country_code} (${d1.country}, ${d1.city})`);

    const freeIpUrl = 'https://free.freeipapi.com/api/v1/json/8.8.8.8';
    assertConnectAllowed(freeIpUrl, 'free.freeipapi.com');
    const r2NoRedir = await fetch(freeIpUrl, { redirect: 'manual', signal: AbortSignal.timeout(10000) });
    assert.strictEqual(r2NoRedir.status, 200, `free.freeipapi.com should return direct HTTP 200 without redirect, got ${r2NoRedir.status}`);
    const d2 = await r2NoRedir.json();
    assert.strictEqual(d2.countryCode, 'US', `free.freeipapi.com expected US for 8.8.8.8, got ${d2.countryCode}`);
    assert(d2.asn && d2.asnOrganization, 'free.freeipapi.com must provide asn & asnOrganization');
    console.log(`  ✓ free.freeipapi.com (direct 200, zero redirect) -> ${d2.countryCode} / AS${d2.asn} ${d2.asnOrganization}`);
  }

  // 3. Shodan InternetDB (Live 200 + Graceful 404)
  console.log('\n[3/7] Testing Shodan InternetDB (Open Ports & CVEs)...');
  {
    const shodanOkUrl = 'https://internetdb.shodan.io/1.1.1.1';
    assertConnectAllowed(shodanOkUrl, 'Shodan InternetDB');
    const rOk = await fetchWithTimeout(shodanOkUrl);
    assert.strictEqual(rOk.status, 200, `Shodan InternetDB returned HTTP ${rOk.status}`);
    const dOk = JSON.parse(rOk.text);
    assert(Array.isArray(dOk.ports) && dOk.ports.includes(443), `Shodan 1.1.1.1 missing port 443: ${rOk.text}`);
    assert(Array.isArray(dOk.vulns), 'Shodan response must include vulns array');
    console.log(`  ✓ Shodan 1.1.1.1 -> ports=[${dOk.ports.slice(0, 6).join(', ')}...], vulns=${dOk.vulns.length}`);

    const r404 = await fetchWithTimeout('https://internetdb.shodan.io/127.0.0.1');
    assert.strictEqual(r404.status, 404, `Shodan private IP expected 404, got ${r404.status}`);
    console.log('  ✓ Shodan 127.0.0.1 -> HTTP 404 (graceful unindexed handling verified)');
  }

  // 4. RIR RDAP Endpoints & Cross-RIR Redirects (@connect coverage check)
  console.log('\n[4/7] Testing RDAP Registry & Cross-RIR Redirects...');
  const rdapSamples = [
    { label: 'ARIN (US 8.8.8.8)', ip: '8.8.8.8' },
    { label: 'APNIC (AU 1.1.1.1)', ip: '1.1.1.1' },
    { label: 'RIPE (EU 193.0.6.139)', ip: '193.0.6.139' },
    { label: 'LACNIC (200.3.14.10)', ip: '200.3.14.10' },
    { label: 'AFRINIC (196.216.2.1)', ip: '196.216.2.1' }
  ];
  for (const s of rdapSamples) {
    const startUrl = `https://rdap.arin.net/registry/ip/${s.ip}`;
    const res = await fetchWithTimeout(startUrl);
    assert.strictEqual(res.status, 200, `RDAP ${s.label} returned HTTP ${res.status}`);
    assertConnectAllowed(res.finalUrl, `RDAP ${s.label}`);
    const d = JSON.parse(res.text);
    assert(d.name || d.handle || d.startAddress, `RDAP ${s.label} missing expected fields`);
    console.log(`  ✓ ${s.label} -> ${new URL(res.finalUrl).hostname} (${d.name || d.handle})`);
  }

  // 5. External Domain Whois (who.is) & IP BGP Lookup (bgp.he.net)
  console.log('\n[5/7] Testing External OSINT Lookup Pages (who.is & bgp.he.net)...');
  {
    const rWhois = await fetchWithTimeout('https://who.is/whois/example.com');
    assert.strictEqual(rWhois.status, 200, `who.is returned HTTP ${rWhois.status}`);
    console.log('  ✓ https://who.is/whois/example.com -> HTTP 200');

    const rBgp = await fetchWithTimeout('https://bgp.he.net/ip/1.1.1.1');
    assert.strictEqual(rBgp.status, 200, `bgp.he.net returned HTTP ${rBgp.status}`);
    console.log('  ✓ https://bgp.he.net/ip/1.1.1.1 -> HTTP 200');
  }

  // 6. Google Translate Batched UI Translation Endpoint
  console.log('\n[6/7] Testing Google Translate Batched Endpoint (<1,800 encoded chars)...');
  {
    const sampleLines = ['Display', 'Appearance', 'Open Ports', 'Copy Markdown Card', 'Save & Apply'];
    const encoded = encodeURIComponent(sampleLines.join('\n'));
    assert(encoded.length < 1800, 'Sample payload must be <1800 chars');
    const trUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=de&dt=t&q=${encoded}`;
    assertConnectAllowed(trUrl, 'Google Translate');
    const rTr = await fetchWithTimeout(trUrl);
    assert.strictEqual(rTr.status, 200, `translate.googleapis.com returned HTTP ${rTr.status}`);
    const jTr = JSON.parse(rTr.text);
    assert(Array.isArray(jTr) && Array.isArray(jTr[0]), 'Invalid Google Translate JSON structure');
    const outLines = jTr[0].map(x => x[0]).join('').split('\n').map(s => s.trim());
    assert.strictEqual(outLines.length, sampleLines.length, `Expected ${sampleLines.length} translated lines, got ${outLines.length}`);
    console.log(`  ✓ translate.googleapis.com (en -> de) -> [${outLines.join(' | ')}]`);
  }

  // 7. Verify no dead legacy URLs remain in script source
  console.log('\n[7/7] Verifying Zero Dead Endpoints in UserScript Source...');
  assert(!scriptCode.includes('whois365.com'), 'Dead whois365.com must not appear in script');
  assert(!scriptCode.includes('dns.quad9.net:5053'), 'Dead Quad9 :5053 must not appear in script');
  assert(!scriptCode.includes('flagcdn.com'), 'External flagcdn.com must not appear in script');
  assert(!scriptCode.includes('ad.a-ads.com'), 'A-Ads iframe domain must not appear in script');
  console.log('  ✓ Zero dead/banned endpoints detected in source.');

  console.log('\n🌐 ALL REAL LIVE-NETWORK ENDPOINT SMOKE TESTS PASSED (100%)!');
})().catch((err) => {
  console.error('\n❌ ENDPOINT SMOKE TEST FAILED:', err);
  process.exit(1);
});

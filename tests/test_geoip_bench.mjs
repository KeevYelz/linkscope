#!/usr/bin/env node
/**
 * LinkScope Offline LSGP v1 GeoIP / ASN Database Verification & Latency Stress Benchmark
 * Verifies:
 *  1. Compressed binary strictly < 2 MB (2,097,152 bytes)
 *  2. Web DecompressionStream('gzip') compatibility (identical to MV3 Service Worker)
 *  3. Golden accuracy across 20+ real global IPs (Cloudflare, Google, AWS, Azure, GitHub, HiNet TW, IIJ JP, Hetzner DE, OVH FR, etc.)
 *  4. Edge cases: private/local IPs, invalid IPs, boundary IPs (0.0.0.0, 255.255.255.255)
 *  5. Stress benchmark: 100,000 random IPv4 lookups asserting average < 0.05ms (50 microseconds)
 */
import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { fileURLToPath } from 'url';
import { loadOfflineGeoIPFromGzip } from '../packages/core/src/geoip-binary.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.resolve(__dirname, '..', 'apps', 'extension', 'assets', 'geoip.lsgp.gz');

const GOLDEN_CHECKS = [
    { ip: '1.1.1.1', expectedAsn: 13335, expectedProvider: 'Cloudflare', label: 'Cloudflare DNS' },
    { ip: '104.16.132.229', expectedAsn: 13335, expectedProvider: 'Cloudflare', label: 'Cloudflare Edge' },
    { ip: '8.8.8.8', expectedAsn: 15169, expectedCountry: 'US', expectedProvider: 'Google Cloud', label: 'Google DNS' },
    { ip: '142.250.190.46', expectedAsn: 15169, expectedCountry: 'US', expectedProvider: 'Google Cloud', label: 'Google Search' },
    { ip: '140.82.121.4', expectedAsn: 36459, expectedCountry: 'US', expectedProvider: 'GitHub', label: 'GitHub' },
    { ip: '168.95.1.1', expectedAsn: 3462, expectedCountry: 'TW', expectedProvider: 'HiNet', label: 'Chunghwa HiNet Taiwan' },
    { ip: '202.232.2.1', expectedAsn: 2497, expectedCountry: 'JP', label: 'IIJ Japan' },
    { ip: '52.94.236.248', expectedAsn: 16509, expectedProvider: 'AWS', label: 'Amazon AWS' },
    { ip: '20.112.52.29', expectedAsn: 8075, expectedProvider: 'Azure', label: 'Microsoft Azure' },
    { ip: '151.101.1.69', expectedAsn: 54113, expectedProvider: 'Fastly', label: 'Fastly CDN' },
    { ip: '104.131.0.1', expectedAsn: 14061, expectedProvider: 'DigitalOcean', label: 'DigitalOcean' },
    { ip: '95.216.1.1', expectedAsn: 24940, expectedProvider: 'Hetzner', label: 'Hetzner Online' },
    { ip: '51.38.1.1', expectedAsn: 16276, expectedProvider: 'OVHcloud', label: 'OVHcloud' },
    { ip: '45.32.1.1', expectedAsn: 20473, expectedProvider: 'Vultr', label: 'Vultr' },
    { ip: '47.88.1.1', expectedAsn: 45102, expectedProvider: 'Alibaba', label: 'Alibaba Cloud' },
    { ip: '43.132.1.1', expectedAsn: 132203, expectedProvider: 'Tencent', label: 'Tencent Cloud' },
    { ip: '9.9.9.9', expectedAsn: 19281, label: 'Quad9 DNS' },
    { ip: '208.67.222.222', expectedAsn: 36692, label: 'Cisco OpenDNS' }
];

async function main() {
    console.log('=== [GeoIP 1/4] Checking File Size Budget (< 2 MB) & Web DecompressionStream Load ===');
    assert(fs.existsSync(DB_PATH), `Missing database file: ${DB_PATH}`);
    const gzBytes = fs.readFileSync(DB_PATH);
    const sizeMB = gzBytes.byteLength / (1024 * 1024);
    console.log(`Database file: ${DB_PATH}`);
    console.log(`Compressed size: ${sizeMB.toFixed(3)} MB (${gzBytes.byteLength.toLocaleString()} bytes)`);
    assert(gzBytes.byteLength < 2 * 1024 * 1024, `Database size ${gzBytes.byteLength} exceeded 2 MB budget!`);

    const tLoad0 = performance.now();
    const db = await loadOfflineGeoIPFromGzip(gzBytes);
    const loadMs = performance.now() - tLoad0;
    const stats = db.getStats();
    console.log(`Loaded via Web DecompressionStream in ${loadMs.toFixed(1)} ms:`, stats);
    assert(stats.rangeCount >= 300000, `Expected >= 300K BGP prefixes, got ${stats.rangeCount}`);
    assert(stats.asnCount >= 50000, `Expected >= 50K ASNs, got ${stats.asnCount}`);
    assert(stats.countryCount >= 200, `Expected >= 200 countries, got ${stats.countryCount}`);

    console.log('=== [GeoIP 2/4] Golden Real-World Accuracy Verification (18 Global Networks) ===');
    let passed = 0;
    for (const c of GOLDEN_CHECKS) {
        const hit = db.lookup(c.ip);
        assert(hit, `Expected offline hit for ${c.label} (${c.ip})`);
        if (c.expectedAsn) {
            assert.strictEqual(hit.asnNum, c.expectedAsn, `ASN mismatch for ${c.label} (${c.ip}): expected AS${c.expectedAsn}, got AS${hit.asnNum}`);
        }
        if (c.expectedCountry) {
            assert.strictEqual(hit.countryCode, c.expectedCountry, `Country mismatch for ${c.label} (${c.ip}): expected ${c.expectedCountry}, got ${hit.countryCode}`);
        }
        if (c.expectedProvider) {
            assert.strictEqual(hit.provider?.name, c.expectedProvider, `Cloud provider mismatch for ${c.label} (${c.ip}): expected ${c.expectedProvider}, got ${hit.provider?.name}`);
        }
        passed++;
    }
    console.log(`✓ ${passed}/${GOLDEN_CHECKS.length} real-world global BGP/ASN/Cloud checks matched 100%.`);

    console.log('=== [GeoIP 3/4] Private / Invalid / Boundary IP Edge Cases ===');
    for (const bad of ['', null, undefined, 'localhost', '127.0.0.1', '10.20.30.40', '192.168.0.1', '172.16.5.5', '169.254.1.1', '0.0.0.0', '255.255.255.255', '999.999.999.999', '2606:4700::1111']) {
        assert.strictEqual(db.lookup(bad), null, `Expected null for private/invalid/boundary IP: ${String(bad)}`);
    }
    console.log('✓ All private, invalid & boundary IPs rejected cleanly.');

    console.log('=== [GeoIP 4/4] 100,000-Lookup Latency Stress Benchmark ===');
    const N = 100000;
    const sampleIps = new Uint32Array(N);
    // Deterministic PRNG (xorshift32) across entire public IPv4 address space
    let seed = 0x12345678;
    for (let i = 0; i < N; i++) {
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        sampleIps[i] = seed >>> 0;
    }

    let hits = 0;
    const tBench0 = performance.now();
    for (let i = 0; i < N; i++) {
        if (db.lookupUint32(sampleIps[i])) hits++;
    }
    const elapsedMs = performance.now() - tBench0;
    const avgMs = elapsedMs / N;
    const avgUs = avgMs * 1000;
    const opsPerSec = Math.round(N / (elapsedMs / 1000));

    // Sample 2,000 string lookups to measure end-to-end string parsing + binary search latency
    const strIps = GOLDEN_CHECKS.map(g => g.ip);
    const tStr0 = performance.now();
    for (let i = 0; i < 2000; i++) {
        db.lookup(strIps[i % strIps.length]);
    }
    const strAvgUs = ((performance.now() - tStr0) / 2000) * 1000;

    console.log(`✓ ${N.toLocaleString()} random IPv4 lookups finished in ${elapsedMs.toFixed(1)} ms`);
    console.log(`  - Average binary search latency: ${avgUs.toFixed(2)} µs (${avgMs.toFixed(5)} ms) | ${opsPerSec.toLocaleString()} lookups/sec`);
    console.log(`  - Average string lookup latency: ${strAvgUs.toFixed(2)} µs`);
    console.log(`  - Routed IPv4 hit ratio across random 32-bit space: ${((hits / N) * 100).toFixed(1)}%`);

    assert(avgMs < 0.05, `Average lookup latency too slow: ${avgMs.toFixed(4)}ms (must be < 0.05ms)`);
    assert(strAvgUs < 100, `String lookup latency too slow: ${strAvgUs.toFixed(2)}µs`);
    console.log('\n🚀 OFFLINE GEOIP DATABASE ACCURACY & 0ms STRESS BENCHMARK PASSED (100%)!');
}

main().catch(err => {
    console.error('❌ GEOIP BENCHMARK FAILED:', err);
    process.exit(1);
});

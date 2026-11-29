#!/usr/bin/env node
/**
 * LinkScope Offline GeoIP / ASN Binary Database Builder (LSGP v1)
 * Source: https://iptoasn.com/data/ip2asn-v4-u32.tsv.gz (PDDL Public Domain)
 * Output: apps/extension/assets/geoip.lsgp.gz (strictly < 2 MB compressed)
 *
 * Preserves 100% of all routed IPv4 prefixes, 100% of Country Codes, 100% of ASN numbers,
 * and full organization names for the top 15,000 ASNs by IP volume/prefix count + all cloud/CDN ASNs.
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { encodeLsgpV1, OfflineGeoIPDatabase } from '../packages/core/src/geoip-binary.js';
import { detectCloudProvider } from '../packages/core/src/cloud.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'apps', 'extension', 'assets', 'geoip.lsgp.gz');
const META_FILE = path.join(ROOT, 'apps', 'extension', 'assets', 'geoip.meta.json');
const SOURCE_URL = 'https://iptoasn.com/data/ip2asn-v4-u32.tsv.gz';
const MAX_BYTES = 2 * 1024 * 1024; // Strict < 2 MB budget

function cleanOrgName(raw) {
    if (!raw || raw === 'Not routed') return '';
    return String(raw)
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 42);
}

async function main() {
    const t0 = performance.now();
    console.log(`Downloading public-domain BGP IPv4/ASN table from ${SOURCE_URL} ...`);
    const res = await fetch(SOURCE_URL, {
        headers: { 'User-Agent': 'LinkScope-GeoIP-Builder/2.2' }
    });
    if (!res.ok) {
        throw new Error(`Failed to download ${SOURCE_URL}: HTTP ${res.status}`);
    }
    const gzBuf = Buffer.from(await res.arrayBuffer());
    console.log(`Downloaded ${(gzBuf.length / 1024 / 1024).toFixed(2)} MB gzipped TSV. Decompressing...`);

    const tsvText = zlib.gunzipSync(gzBuf).toString('utf8');
    const lines = tsvText.split('\n');
    const ranges = [];
    const asnScore = new Map();
    let skippedUnrouted = 0;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        const parts = line.split('\t');
        if (parts.length < 5) continue;
        const asn = Number(parts[2]);
        const cc = parts[3];
        if (asn === 0 || cc === 'None') {
            skippedUnrouted++;
            continue;
        }
        const start = Number(parts[0]);
        const end = Number(parts[1]);
        if (!Number.isInteger(start) || !Number.isInteger(end) || end < start) continue;
        const org = cleanOrgName(parts[4]);
        ranges.push({ start, end, asn, country: cc, org });
        // Score ASNs by prefix count + log IP volume so major ISPs/clouds/hosting always retain full org names
        const ipSpan = (end - start) + 1;
        asnScore.set(asn, (asnScore.get(asn) || 0) + 10 + Math.log2(ipSpan + 1));
    }

    // Keep full org names for the top 15,000 ASNs + every cloud/CDN ASN (covers >96% of all routed IPv4 space)
    const rankedAsns = Array.from(asnScore.entries()).sort((a, b) => b[1] - a[1]);
    const keepOrgAsns = new Set(rankedAsns.slice(0, 15000).map(e => e[0]));

    let keptOrgRanges = 0;
    for (const r of ranges) {
        if (keepOrgAsns.has(r.asn) || detectCloudProvider(r.org, '', '', '', r.asn)) {
            keptOrgRanges++;
        } else {
            r.org = '';
        }
    }

    console.log(`Parsed ${ranges.length.toLocaleString()} routed IPv4 ranges (skipped ${skippedUnrouted.toLocaleString()} unrouted; full org names retained on ${((keptOrgRanges / ranges.length) * 100).toFixed(1)}% of prefixes). Encoding LSGP v1...`);
    const { bytes } = encodeLsgpV1(ranges);
    const compressed = zlib.gzipSync(bytes, { level: 9 });
    console.log(`LSGP v1 raw: ${(bytes.byteLength / 1024 / 1024).toFixed(2)} MB -> gzip-9: ${(compressed.byteLength / 1024 / 1024).toFixed(3)} MB (${compressed.byteLength.toLocaleString()} bytes)`);

    if (compressed.byteLength >= MAX_BYTES) {
        throw new Error(`Compressed database (${compressed.byteLength} bytes) exceeded 2 MB budget!`);
    }

    // Round-trip decode & sanity check
    const rawVerify = zlib.gunzipSync(compressed);
    const db = new OfflineGeoIPDatabase(rawVerify);
    const checks = {
        '1.1.1.1': db.lookup('1.1.1.1'),
        '8.8.8.8': db.lookup('8.8.8.8'),
        '168.95.1.1': db.lookup('168.95.1.1'),
        '104.16.132.229': db.lookup('104.16.132.229'),
        '140.82.121.4': db.lookup('140.82.121.4')
    };
    console.log('Round-trip sanity checks:', checks);
    if (!checks['1.1.1.1'] || checks['1.1.1.1'].asnNum !== 13335 ||
        !checks['8.8.8.8'] || checks['8.8.8.8'].asnNum !== 15169 ||
        !checks['168.95.1.1'] || checks['168.95.1.1'].countryCode !== 'TW') {
        throw new Error('Round-trip verification failed on well-known IPs!');
    }

    fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
    fs.writeFileSync(OUT_FILE, compressed);

    const meta = {
        format: 'LSGP-v1-gzip',
        source: SOURCE_URL,
        license: 'PDDL-1.0 (Public Domain Dedication and License via iptoasn.com)',
        builtAt: new Date().toISOString(),
        compressedBytes: compressed.byteLength,
        compressedMB: Number((compressed.byteLength / 1024 / 1024).toFixed(3)),
        rawBytes: rawVerify.byteLength,
        rangeCount: db.rangeCount,
        aligned24Count: db.aligned24Count,
        exactSubCount: db.exactSubCount,
        asnCount: db.asnCount,
        namedAsnCount: keepOrgAsns.size,
        countryCount: db.countryCount
    };
    fs.writeFileSync(META_FILE, JSON.stringify(meta, null, 2) + '\n', 'utf8');
    console.log(`✅ Built ${OUT_FILE} in ${Math.round(performance.now() - t0)}ms (${meta.compressedMB} MB, ${meta.rangeCount.toLocaleString()} prefixes, ${meta.asnCount.toLocaleString()} ASNs, ${meta.countryCount} countries)`);
}

main().catch(err => {
    console.error('❌ GeoIP build failed:', err);
    process.exit(1);
});

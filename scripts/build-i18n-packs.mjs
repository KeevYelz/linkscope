#!/usr/bin/env node
/**
 * LinkScope Zero-LLM-Token Incremental 196+ Language Compiler
 * - Tracks SHA-256 hashes of every English source key in `packages/core/data/i18n-cache.json`
 * - Only translates newly added or changed keys (0 requests on subsequent unchanged builds)
 * - Multi-provider free HTTP fallback: Google GTX -> Lingva mirrors -> MyMemory REST -> Offline fallback
 * - Compiles all 195 canonical packs (covering all 196+ FULL_GOOGLE_LANG_CODES + aliases) into
 *   one compressed offline bundle: `apps/extension/assets/i18n/packs.json.gz` (~400-480 KB)
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import {
    EXT_I18N_EN,
    FULL_GOOGLE_LANG_CODES,
    LANG_ALIAS_MAP,
    computeI18nSourceHash
} from '../apps/extension/src/i18n.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_PATH = path.join(ROOT, 'packages', 'core', 'data', 'i18n-cache.json');
const OUT_DIR = path.join(ROOT, 'apps', 'extension', 'assets', 'i18n');
const PACK_GZ_PATH = path.join(OUT_DIR, 'packs.json.gz');
const PACK_META_PATH = path.join(OUT_DIR, 'packs.meta.json');

const OFFLINE_MODE = process.argv.includes('--offline');
const CONCURRENCY = Number(process.env.I18N_CONCURRENCY || 6);
const NL_MARKER = ' <<<NL>>> ';

const LINGVA_MIRRORS = [
    'https://lingva.ml',
    'https://lingva.lunar.icu',
    'https://translate.plausibility.cloud'
];

// Universal technical protocol / OSINT brand identifiers that MUST NOT be machine-translated
// (prevents e.g. "Markdown" -> "price discount" or "Whois" -> "who" in non-English packs)
const UNTRANSLATABLE_BRAND_KEYS = new Set([
    'exportMd', 'exportCsv', 'whoisDomainBtn', 'whoisIpBtn',
    'vtBtn', 'shodanBtn', 'icannLookupBtn', 'urlscanBtn', 'gameDealBtn',
    'modCname', 'fldIp'
]);

// Map non-standard or regional codes to Google GTX / provider target codes
const GTX_CODE_OVERRIDES = {
    'pt-BR': 'pt',
    'he': 'iw',
    'jv': 'jw',
    'dzo': 'dz',
    'mni-Mtei': 'mni-Mtei'
};

function hash8(str) {
    return crypto.createHash('sha256').update(String(str)).digest('hex').slice(0, 8);
}

function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
}

async function fetchWithTimeout(url, timeoutMs = 6000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, {
            method: 'GET',
            headers: { 'User-Agent': 'Mozilla/5.0 LinkScope-i18n-Compiler/2.3.0' },
            signal: controller.signal
        });
        if (!res.ok) return { ok: false, status: res.status, text: '' };
        return { ok: true, status: res.status, text: await res.text() };
    } catch (e) {
        return { ok: false, status: 0, text: '' };
    } finally {
        clearTimeout(timer);
    }
}

function encodeEntryForBatch(val) {
    return String(val).replace(/\r?\n/g, NL_MARKER);
}

function decodeEntryFromBatch(val) {
    return String(val)
        .replace(/\s*<<<\s*NL\s*>>>\s*/gi, '\n')
        .replace(/\s*<<<\s*nl\s*>>>\s*/gi, '\n')
        .trim();
}

function chunkEntries(entries, maxEncodedChars = 1550) {
    const chunks = [];
    let curKeys = [];
    let curVals = [];
    for (const [k, rawV] of entries) {
        const v = encodeEntryForBatch(rawV);
        const nextVals = curVals.concat(v);
        const encLen = encodeURIComponent(nextVals.join('\n')).length;
        if (curVals.length > 0 && encLen > maxEncodedChars) {
            chunks.push({ keys: curKeys, vals: curVals, text: curVals.join('\n') });
            curKeys = [k];
            curVals = [v];
        } else {
            curKeys.push(k);
            curVals.push(v);
        }
    }
    if (curVals.length > 0) {
        chunks.push({ keys: curKeys, vals: curVals, text: curVals.join('\n') });
    }
    return chunks;
}

async function translateViaGoogleGtx(langCode, text) {
    const tl = GTX_CODE_OVERRIDES[langCode] || langCode;
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`;
    for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetchWithTimeout(url, 6500);
        if (res.status === 429) {
            await sleep(800 * (attempt + 1));
            continue;
        }
        if (!res.ok) return null;
        try {
            const json = JSON.parse(res.text);
            if (!Array.isArray(json) || !Array.isArray(json[0])) return null;
            const full = json[0].map((seg) => (Array.isArray(seg) ? seg[0] : '')).join('');
            return full;
        } catch (e) {
            return null;
        }
    }
    return null;
}

async function translateViaLingva(langCode, text) {
    const tl = GTX_CODE_OVERRIDES[langCode] || langCode;
    for (const mirror of LINGVA_MIRRORS) {
        const url = `${mirror}/api/v1/en/${encodeURIComponent(tl)}/${encodeURIComponent(text)}`;
        const res = await fetchWithTimeout(url, 5500);
        if (!res.ok) continue;
        try {
            const json = JSON.parse(res.text);
            if (json && typeof json.translation === 'string' && json.translation.trim()) {
                return json.translation;
            }
        } catch (e) {}
    }
    return null;
}

async function translateViaMyMemory(langCode, text) {
    if (text.length > 450) return null;
    const tl = langCode === 'zh-TW' ? 'zh-TW' : (langCode === 'zh-CN' ? 'zh-CN' : langCode.split('-')[0]);
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${encodeURIComponent(tl)}`;
    const res = await fetchWithTimeout(url, 5500);
    if (!res.ok) return null;
    try {
        const json = JSON.parse(res.text);
        const translated = json?.responseData?.translatedText;
        if (typeof translated === 'string' && translated.trim() && !/MYMEMORY WARNING/i.test(translated)) {
            return translated;
        }
    } catch (e) {}
    return null;
}

async function translateTextMultiProvider(langCode, text) {
    const gtx = await translateViaGoogleGtx(langCode, text);
    if (gtx) return { text: gtx, provider: 'gtx' };

    const lingva = await translateViaLingva(langCode, text);
    if (lingva) return { text: lingva, provider: 'lingva' };

    const mm = await translateViaMyMemory(langCode, text);
    if (mm) return { text: mm, provider: 'mymemory' };

    return null;
}

/**
 * Translates a chunk with strict line-count alignment.
 * If a provider merges or splits lines, recursively bisects until alignment matches 100%.
 */
async function translateChunkAligned(langCode, keys, vals, stats) {
    const out = {};
    if (!keys.length) return out;
    const joined = vals.join('\n');
    const res = await translateTextMultiProvider(langCode, joined);
    if (res) {
        stats.requests++;
        const lines = res.text.split(/\r?\n/).map(decodeEntryFromBatch);
        if (lines.length === keys.length && lines.every(Boolean)) {
            for (let i = 0; i < keys.length; i++) {
                out[keys[i]] = lines[i];
            }
            return out;
        }
        // Bisect if multi-item batch had line drift
        if (keys.length > 1) {
            const mid = Math.ceil(keys.length / 2);
            const left = await translateChunkAligned(langCode, keys.slice(0, mid), vals.slice(0, mid), stats);
            const right = await translateChunkAligned(langCode, keys.slice(mid), vals.slice(mid), stats);
            return Object.assign(out, left, right);
        }
        // Single-entry fallback: collapse unexpected newlines into space unless original had newline
        const single = lines.filter(Boolean).join(vals[0].includes(NL_MARKER) ? '\n' : ' ').trim();
        if (single) out[keys[0]] = single;
    }
    return out;
}

function getCanonicalTargetLangs() {
    const canonical = [];
    const seen = new Set();
    for (const code of FULL_GOOGLE_LANG_CODES) {
        if (code === 'auto') continue;
        const low = code.toLowerCase();
        // Deduplicate true ISO legacy aliases (`iw` -> `he`, `jw` -> `jv`) while keeping `pt` AND `pt-BR`, `zh-TW`, `zh-CN`
        if (low === 'iw' || low === 'jw') continue;
        if (!seen.has(code)) {
            seen.add(code);
            canonical.push(code);
        }
    }
    return canonical;
}

function loadCache() {
    if (!fs.existsSync(CACHE_PATH)) {
        return { meta: { version: 1 }, langs: {} };
    }
    try {
        const parsed = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
        if (parsed && typeof parsed === 'object' && parsed.langs && typeof parsed.langs === 'object') {
            return parsed;
        }
    } catch (e) {}
    return { meta: { version: 1 }, langs: {} };
}

function saveCache(cache) {
    fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
    fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2) + '\n', 'utf8');
}

async function main() {
    const t0 = performance.now();
    const enKeys = Object.keys(EXT_I18N_EN);
    const keyHashes = {};
    for (const k of enKeys) keyHashes[k] = hash8(EXT_I18N_EN[k]);

    const targetLangs = getCanonicalTargetLangs();
    const cache = loadCache();
    cache.meta = {
        ...(cache.meta || {}),
        version: 1,
        sourceHash: computeI18nSourceHash(EXT_I18N_EN),
        keyCount: enKeys.length,
        updatedAt: new Date().toISOString().slice(0, 10)
    };

    // Determine which languages have missing/stale keys
    const jobs = [];
    for (const lang of targetLangs) {
        if (lang === 'en') continue;
        const langCache = cache.langs[lang] || {};
        const missingEntries = [];
        for (const k of enKeys) {
            if (UNTRANSLATABLE_BRAND_KEYS.has(k)) {
                langCache[k] = { h: keyHashes[k], v: EXT_I18N_EN[k] };
                continue;
            }
            const hit = langCache[k];
            if (!hit || hit.h !== keyHashes[k] || typeof hit.v !== 'string' || !hit.v.trim()) {
                missingEntries.push([k, EXT_I18N_EN[k]]);
            }
        }
        cache.langs[lang] = langCache;
        if (missingEntries.length > 0) {
            jobs.push({ lang, missingEntries });
        }
    }

    const stats = { requests: 0, translatedKeys: 0, fallbackKeys: 0, langsProcessed: 0 };

    if (jobs.length === 0) {
        console.log(`✅ Incremental i18n cache is 100% up-to-date (${targetLangs.length} languages × ${enKeys.length} keys, 0 HTTP requests).`);
    } else if (OFFLINE_MODE) {
        console.log(`⚠️ --offline mode: skipping ${jobs.length} languages with uncached keys (using cached/English fallback).`);
    } else {
        console.log(`🌐 Translating incremental delta for ${jobs.length}/${targetLangs.length - 1} languages (concurrency=${CONCURRENCY}, zero LLM tokens)...`);
        let cursor = 0;
        let completedSinceSave = 0;

        async function worker() {
            while (cursor < jobs.length) {
                const idx = cursor++;
                const { lang, missingEntries } = jobs[idx];
                if (!cache.langs[lang]) cache.langs[lang] = {};
                const chunks = chunkEntries(missingEntries, 1550);
                for (const ch of chunks) {
                    const translated = await translateChunkAligned(lang, ch.keys, ch.vals, stats);
                    for (const k of ch.keys) {
                        if (translated[k]) {
                            cache.langs[lang][k] = { h: keyHashes[k], v: translated[k] };
                            stats.translatedKeys++;
                        } else {
                            stats.fallbackKeys++;
                        }
                    }
                    await sleep(60);
                }
                stats.langsProcessed++;
                completedSinceSave++;
                if (completedSinceSave >= 15) {
                    completedSinceSave = 0;
                    saveCache(cache);
                    process.stdout.write(`   ... ${stats.langsProcessed}/${jobs.length} languages (${stats.requests} reqs, ${stats.translatedKeys} keys)\n`);
                }
            }
        }

        await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, () => worker()));
        saveCache(cache);
    }

    // Build single compact columnar JSON pack & gzip level 9
    const packLangs = {};
    const enArr = enKeys.map((k) => EXT_I18N_EN[k]);
    packLangs.en = enArr;

    let translatedLangCount = 1; // en
    let totalTranslatedSlots = enKeys.length;

    for (const lang of targetLangs) {
        if (lang === 'en') continue;
        const langCache = cache.langs[lang] || {};
        // For pt-BR missing keys, inherit from pt if present (or vice versa)
        const baseFallbackLang = lang.includes('-') ? lang.split('-')[0] : '';
        const baseCache = baseFallbackLang && cache.langs[baseFallbackLang] ? cache.langs[baseFallbackLang] : null;
        let nonEnCount = 0;
        const arr = enKeys.map((k, idx) => {
            const entry = langCache[k] || (baseCache ? baseCache[k] : null);
            const val = (entry && typeof entry.v === 'string' && entry.v.trim()) ? entry.v.trim() : '';
            if (!val || val === enArr[idx]) return ''; // empty string => fallback to en[idx] for max compression
            nonEnCount++;
            return val;
        });
        if (nonEnCount > 0) translatedLangCount++;
        totalTranslatedSlots += nonEnCount;
        packLangs[lang] = arr;
    }

    const packObj = {
        v: 1,
        sourceHash: cache.meta.sourceHash,
        keys: enKeys,
        aliases: LANG_ALIAS_MAP,
        langs: packLangs
    };

    const rawJson = Buffer.from(JSON.stringify(packObj), 'utf8');
    const gzBuf = zlib.gzipSync(rawJson, { level: 9 });

    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(PACK_GZ_PATH, gzBuf);

    const meta = {
        version: 1,
        sourceHash: cache.meta.sourceHash,
        buildDate: new Date().toISOString().slice(0, 10),
        keyCount: enKeys.length,
        canonicalLangCount: targetLangs.length,
        totalSupportedCodes: FULL_GOOGLE_LANG_CODES.length - 1, // excluding 'auto'
        translatedLangCount,
        rawBytes: rawJson.length,
        gzipBytes: gzBuf.length,
        gzipKB: Number((gzBuf.length / 1024).toFixed(1))
    };
    fs.writeFileSync(PACK_META_PATH, JSON.stringify(meta, null, 2) + '\n', 'utf8');

    const elapsedSec = ((performance.now() - t0) / 1000).toFixed(1);
    console.log(`✅ Built 196+ Language Offline Pack in ${elapsedSec}s:`);
    console.log(`   - Canonical Packs: ${targetLangs.length} (${translatedLangCount} actively localized, covering ${FULL_GOOGLE_LANG_CODES.length - 1} codes + auto)`);
    console.log(`   - Keys per Lang:   ${enKeys.length} (sourceHash=${meta.sourceHash})`);
    console.log(`   - Raw JSON Size:   ${(rawJson.length / 1024).toFixed(1)} KB`);
    console.log(`   - Gzip Pack Size:  ${meta.gzipKB} KB -> ${PACK_GZ_PATH}`);
    if (stats.requests > 0) {
        console.log(`   - Network Delta:   ${stats.requests} HTTP requests, ${stats.translatedKeys} translated keys, ${stats.fallbackKeys} fallbacks`);
    }
}

main().catch((err) => {
    console.error('❌ build-i18n-packs failed:', err);
    process.exit(1);
});

import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const gunzip = promisify(zlib.gunzip), inflate = promisify(zlib.inflate), brotli = promisify(zlib.brotliDecompress);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = path.join(root, 'tools/asset-research/output/pweb-monster-full-catalog');
const goldenRoot = path.join(root, 'tools/asset-research/pweb-public-goldens/monsters');
const discovery = JSON.parse(fs.readFileSync(path.join(out, 'PWEB_MONSTER_DISCOVERY.json'), 'utf8'));
const logFile = path.join(out, 'PWEB_MONSTER_DOWNLOAD_LOG.jsonl');
fs.mkdirSync(goldenRoot, { recursive: true }); fs.mkdirSync(out, { recursive: true });
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const timestamp = () => new Date().toISOString();
const logRows = [];
const registered = new Map();
if (fs.existsSync(logFile)) {
  for (const line of fs.readFileSync(logFile, 'utf8').split(/\r?\n/).filter(Boolean)) {
    try { const row = JSON.parse(line); if (row.url) registered.set(row.url, row); } catch { /* ignore malformed historical log lines */ }
  }
}

function get(url, { timeoutMs = 25000, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'user-agent': 'PWeb public asset catalog research', accept: '*/*', 'accept-encoding': 'identity', ...headers } }, res => {
      const chunks = []; res.on('data', b => chunks.push(b));
      res.on('end', () => resolve({ url, status: res.statusCode, headers: res.headers, wire: Buffer.concat(chunks) }));
    });
    req.setTimeout(timeoutMs, () => req.destroy(new Error(`timeout ${url}`))); req.on('error', reject);
  });
}
async function entityBytes(r) {
  const enc = String(r.headers['content-encoding'] ?? 'identity').toLowerCase();
  if (!enc || enc === 'identity') return r.wire;
  if (enc === 'gzip' || enc === 'x-gzip') return await gunzip(r.wire);
  if (enc === 'br') return await brotli(r.wire);
  if (enc === 'deflate') return await inflate(r.wire);
  throw new Error(`unsupported content-encoding ${enc}`);
}
function safeWrite(file, bytes) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) { fs.writeFileSync(file, bytes, { flag: 'wx' }); return { file, conflict: false, identical: false }; }
  const old = fs.readFileSync(file);
  if (old.equals(bytes)) return { file, conflict: false, identical: true };
  const versioned = `${file}.pweb-${sha(bytes).slice(0, 12)}`;
  if (!fs.existsSync(versioned)) fs.writeFileSync(versioned, bytes, { flag: 'wx' });
  else if (!fs.readFileSync(versioned).equals(bytes)) throw new Error(`version path collision: ${versioned}`);
  return { file: versioned, conflict: true, identical: false };
}
const relative = p => path.relative(root, p).replaceAll('\\', '/');
async function download(url, file, slug, asset) {
  const prior = registered.get(url);
  if (prior?.path && prior.sha256 && Number.isInteger(prior.bytes)) {
    const cached = path.resolve(root, prior.path);
    if (fs.existsSync(cached)) {
      const body = fs.readFileSync(cached);
      if (body.length === prior.bytes && sha(body) === prior.sha256) {
        const row = { timestamp: timestamp(), slug, asset, url, status: 'SKIPPED_VERIFIED', httpStatus: prior.httpStatus ?? 200, contentType: prior.contentType ?? null, contentLength: prior.contentLength ?? null, etag: prior.etag ?? null, lastModified: prior.lastModified ?? null, acceptRanges: prior.acceptRanges ?? null, contentEncoding: prior.contentEncoding ?? 'identity', bytes: body.length, wireBytes: prior.wireBytes ?? null, sha256: prior.sha256, wireSha256: prior.wireSha256 ?? null, path: prior.path, conflict: false, error: null };
        logRows.push(row); return { ...row, body };
      }
    }
  }
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await get(url), base = { timestamp: timestamp(), slug, asset, url, httpStatus: r.status, contentType: r.headers['content-type'] ?? null, contentLength: r.headers['content-length'] ?? null, etag: r.headers.etag ?? null, lastModified: r.headers['last-modified'] ?? null, acceptRanges: r.headers['accept-ranges'] ?? null, contentEncoding: r.headers['content-encoding'] ?? 'identity', wireBytes: r.wire.length, wireSha256: sha(r.wire), attempt };
      if (r.status !== 200) { const row = { ...base, status: 'HTTP_FAILURE', bytes: 0, sha256: null, error: `HTTP ${r.status}` }; logRows.push(row); return { ...row, path: null, body: null }; }
      const body = await entityBytes(r), bodyHash = sha(body), written = safeWrite(file, body);
      const row = { ...base, status: written.conflict ? 'GOLDEN_CONFLICT_VERSIONED' : written.identical ? 'EXISTING_IDENTICAL' : 'DOWNLOADED', bytes: body.length, sha256: bodyHash, path: relative(written.file), conflict: written.conflict, error: null };
      logRows.push(row); return { ...row, body };
    } catch (e) { lastError = String(e); if (attempt < 3) await new Promise(r => setTimeout(r, 500 * attempt)); }
  }
  const row = { timestamp: timestamp(), slug, asset, url, status: 'FAILED', httpStatus: null, bytes: 0, sha256: null, error: lastError };
  logRows.push(row); return { ...row, path: null, body: null };
}
async function pool(items, concurrency, fn) { let cursor = 0; return Promise.all(Array.from({ length: Math.min(items.length, concurrency) }, async () => { while (true) { const i = cursor++; if (i >= items.length) return; await fn(items[i], i); } })); }
function safeModelJson(buffer) { try { return JSON.parse(buffer.toString('utf8')); } catch (e) { return { _parseError: String(e) }; } }
function textureRefs(model) {
  const refs = new Set();
  function visit(v, k = '') {
    if (typeof v === 'string' && /texture|map|image/i.test(k) && /\.(?:png|jpe?g|webp|avif|tga|bmp|dds)(?:[?#].*)?$/i.test(v)) refs.add(v.split(/[?#]/)[0]);
    else if (Array.isArray(v)) v.forEach(x => visit(x, k));
    else if (v && typeof v === 'object') for (const [key, value] of Object.entries(v)) visit(value, key);
  }
  visit(model); return [...refs].sort();
}
function valuesForScale(model) {
  const out = { rotScale: model?.rotScale ?? null, tScale: model?.tScale ?? null };
  const nums = [];
  for (const clip of Object.values(model?.clips ?? {})) if (clip && typeof clip === 'object') for (const k of ['rotScale', 'tScale']) if (Number.isFinite(clip[k])) nums.push({ clip: Object.keys(model.clips).find(n => model.clips[n] === clip), field: k, value: clip[k] });
  out.clipScaleValues = nums; return out;
}
function inspectBinary(model, bin) {
  if (!bin) return { packagingStatus: 'PWEB_PACKAGING_UNKNOWN', geometryRecords: null, triangleCount: null, geometryBytes: null, animationOffset: null, animationBytes: null, trailingBytes: null, normalStats: null };
  const stride = model?.vertexStride, vertices = model?.vertexCount;
  if (stride !== 24 || !Number.isSafeInteger(vertices) || vertices < 0) return { packagingStatus: 'PWEB_PACKAGING_UNKNOWN', geometryRecords: null, triangleCount: null, geometryBytes: null, animationOffset: null, animationBytes: null, trailingBytes: null, normalStats: null };
  const geometryBytes = stride * vertices, clips = Object.values(model?.clips ?? {}), offsets = clips.map(c => c?.offset).filter(Number.isSafeInteger), animationOffset = offsets.length ? Math.min(...offsets) : bin.length;
  const end = Math.max(geometryBytes, animationOffset), groups = Array.isArray(model.groups) ? model.groups : null;
  const rangesValid = clips.every(c => Number.isSafeInteger(c?.offset) && Number.isSafeInteger(c?.samples) && c.samples >= 0 && c.offset >= animationOffset && c.offset <= bin.length);
  const packagingStatus = geometryBytes <= bin.length && geometryBytes === animationOffset && rangesValid ? 'PWEB_PACKAGING_MATCH' : 'PWEB_PACKAGING_VARIANT';
  let triangleCount = null;
  if (groups && groups.every(g => Number.isFinite(g?.count) && g.count >= 0 && g.count % 3 === 0)) triangleCount = groups.reduce((n, g) => n + g.count / 3, 0);
  const freq = Object.create(null); let min = 127, max = -128;
  for (let i = 0; i < geometryBytes; i += stride) for (const j of [20, 21, 22]) { const v = (bin[i + j] << 24) >> 24; freq[v] = (freq[v] ?? 0) + 1; min = Math.min(min, v); max = Math.max(max, v); }
  const normalStats = { samples: vertices * 3, min, max, uniqueValues: Object.keys(freq).map(Number).sort((a, b) => a - b), frequency: freq, minus128: freq[-128] ?? 0, minus127: freq[-127] ?? 0, zero: freq[0] ?? 0, plus127: freq[127] ?? 0, boneByte23UniqueValues: [...new Set(Array.from({ length: vertices }, (_, i) => bin[i * stride + 23]))].sort((a, b) => a - b) };
  return { packagingStatus, geometryRecords: vertices, triangleCount, geometryBytes, animationOffset, animationBytes: Math.max(0, bin.length - animationOffset), trailingBytes: Math.max(0, bin.length - Math.max(geometryBytes, end)), normalStats };
}
function boneCount(model) { return Number.isInteger(model?.bones) ? model.bones : Array.isArray(model?.bones) ? model.bones.length : null; }
function eventsFrom(model) { const result = []; function walk(v, p = '') { if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${p}[${i}]`)); else if (v && typeof v === 'object') { for (const [k, x] of Object.entries(v)) { if (/event/i.test(k)) result.push({ path: p ? `${p}.${k}` : k, value: x }); walk(x, p ? `${p}.${k}` : k); } } } walk(model); return result; }

const refs = discovery.references ?? [];
const assets = new Map();
for (const ref of refs) for (const [asset, url, file] of [
  ['model.json', ref.modelJsonUrl, path.join(goldenRoot, ref.directorySlug, `${ref.modelPath.split('/').at(-1)}.model.json`)],
  ['model.bin', ref.modelBinUrl, path.join(goldenRoot, ref.directorySlug, `${ref.modelPath.split('/').at(-1)}.model.bin`)]
]) assets.set(`${ref.slug}|${asset}`, { ref, asset, url, file });
const assetResults = new Map();
await pool([...assets.values()], 4, async item => { assetResults.set(`${item.ref.slug}|${item.asset}`, await download(item.url, item.file, item.ref.slug, item.asset)); });

const textureSet = new Map();
const provisional = refs.map(ref => {
  const jr = assetResults.get(`${ref.slug}|model.json`), br = assetResults.get(`${ref.slug}|model.bin`), model = jr?.body ? safeModelJson(jr.body) : null;
  const textures = model && !model._parseError ? textureRefs(model) : [];
  for (const tex of textures) { const url = new URL(tex, 'https://pweb.world/assets/').href; if (!textureSet.has(url)) textureSet.set(url, { url, ref: tex }); }
  return { ref, jr, br, model, textures };
});
await pool([...textureSet.values()], 4, async texture => {
  const rel = texture.ref.replace(/^\/+/, '').split('/').filter(x => x && x !== '..').join('/');
  texture.result = await download(texture.url, path.join(goldenRoot, 'textures', rel), null, 'texture');
});

const catalog = [], scale = [], animation = [], normalModels = [], binSummaries = [], perMonster = [];
for (const row of provisional) {
  const { ref, jr, br, model, textures } = row, jsonParsed = !!model && !model._parseError;
  const binInfo = inspectBinary(jsonParsed ? model : null, br?.body ?? null);
  const modelMeta = jsonParsed ? { ...model } : null;
  const clipEntries = jsonParsed && model.clips && typeof model.clips === 'object' ? Object.entries(model.clips) : [];
  const textureResults = textures.map(t => ({ ref: t, url: new URL(t, 'https://pweb.world/assets/').href, ...(textureSet.get(new URL(t, 'https://pweb.world/assets/').href)?.result ?? {}) }));
  const entry = { slug: ref.slug, modelJson: jr?.path ?? null, modelBin: br?.path ?? null, jsonHttpStatus: jr?.httpStatus ?? null, binHttpStatus: br?.httpStatus ?? null, jsonBytes: jr?.bytes ?? null, binBytes: br?.bytes ?? null, jsonSha256: jr?.sha256 ?? null, binSha256: br?.sha256 ?? null, etagJson: jr?.etag ?? null, etagBin: br?.etag ?? null, lastModifiedJson: jr?.lastModified ?? null, lastModifiedBin: br?.lastModified ?? null, bones: jsonParsed ? (model.bones ?? null) : null, boneCount: jsonParsed ? boneCount(model) : null, clips: jsonParsed ? (model.clips ?? null) : null, rotScale: jsonParsed ? (model.rotScale ?? null) : null, tScale: jsonParsed ? (model.tScale ?? null) : null, materials: jsonParsed ? (model.materials ?? null) : null, textures: textureResults.map(t => ({ ref: t.ref, url: t.url, status: t.httpStatus ?? null, bytes: t.bytes ?? null, sha256: t.sha256 ?? null, path: t.path ?? null })), geometryRecords: binInfo.geometryRecords, triangleCount: binInfo.triangleCount, packagingStatus: binInfo.packagingStatus, validation: { jsonParsed, jsonParseError: model?._parseError ?? null, binBytes: br?.bytes ?? null, binError: br?.error ?? null, ...binInfo }, discoveryEvidence: ref.discoveryEvidence };
  catalog.push(entry);
  const manifest = { version: 1, golden: true, source: 'PWeb public asset response entity bytes; golden files are not transformed', generatedAt: timestamp(), discovery: ref, modelJson: jr ? { ...jr, body: undefined } : null, modelBin: br ? { ...br, body: undefined } : null, textureReferences: entry.textures, jsonMetadata: jsonParsed ? { keys: Object.keys(model), ...Object.fromEntries(['vertexCount', 'vertexStride', 'bones', 'boneNames', 'parentIndices', 'rotScale', 'tScale', 'clips', 'events', 'motions', 'materials', 'groups'].filter(k => k in model).map(k => [k, model[k]])) } : null, validation: entry.validation };
  fs.mkdirSync(path.join(goldenRoot, ref.directorySlug), { recursive: true });
  const manifestFile = path.join(goldenRoot, ref.directorySlug, 'manifest.json');
  if (!fs.existsSync(manifestFile)) fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
  else {
    const versionsDir = path.join(out, 'manifest-versions'); fs.mkdirSync(versionsDir, { recursive: true });
    fs.writeFileSync(path.join(versionsDir, `${ref.directorySlug}-${timestamp().replaceAll(':', '-')}.json`), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
  }
  const scales = valuesForScale(model ?? {});
  if (jsonParsed && (scales.rotScale !== null || scales.tScale !== null)) scale.push({ slug: ref.slug, bones: boneCount(model), clips: clipEntries.length, ...scales, binary: { bytes: br?.bytes ?? null, sha256: br?.sha256 ?? null, animationOffset: binInfo.animationOffset, animationEnd: br?.bytes ?? null, packagingStatus: binInfo.packagingStatus } });
  if (jsonParsed) animation.push({ slug: ref.slug, animationStart: binInfo.animationOffset, animationEnd: br?.bytes ?? null, sampleSize: Number.isInteger(model.bones) ? model.bones * 24 : null, bones: boneCount(model), clipCount: clipEntries.length, clips: clipEntries.map(([name, clip]) => ({ name, ...clip, eventKeys: clip?.events ?? clip?.eventKeys ?? null })), events: eventsFrom(model), binBytes: br?.bytes ?? null, packagingStatus: binInfo.packagingStatus });
  if (binInfo.normalStats) { normalModels.push({ slug: ref.slug, ...binInfo.normalStats }); binSummaries.push(binInfo.normalStats); }
  perMonster.push({ slug: ref.slug, jsonStatus: jr?.status ?? 'MISSING', binStatus: br?.status ?? 'MISSING', textureCount: textures.length, packagingStatus: binInfo.packagingStatus });
}
const normalAggregate = (() => {
  const freq = Object.create(null); let min = null, max = null, samples = 0;
  for (const m of binSummaries) { samples += m.samples; min = min === null ? m.min : Math.min(min, m.min); max = max === null ? m.max : Math.max(max, m.max); for (const [k, v] of Object.entries(m.frequency)) freq[k] = (freq[k] ?? 0) + v; }
  return { samples, min, max, uniqueValues: Object.keys(freq).map(Number).sort((a, b) => a - b), frequency: freq, minus128: freq[128] ?? 0, minus127: freq[129] ?? 0, zero: freq[0] ?? 0, plus127: freq[127] ?? 0 };
})();
function writeDerived(file, data) { fs.writeFileSync(path.join(out, file), JSON.stringify(data, null, 2) + '\n'); }
writeDerived('PWEB_MONSTER_FULL_CATALOG.json', { version: 1, generatedAt: timestamp(), authority: 'PWeb public responses only; the discovered references are partial because public index endpoints did not respond.', discoveryStatus: discovery.discoveryStatus, counts: { PWEB_DISCOVERED: refs.length, PWEB_DOWNLOADABLE: catalog.filter(x => x.jsonHttpStatus === 200 || x.binHttpStatus === 200).length, PWEB_COMPLETE: catalog.filter(x => x.jsonHttpStatus === 200 && x.binHttpStatus === 200 && x.validation.jsonParsed).length, PWEB_INCOMPLETE: catalog.filter(x => !(x.jsonHttpStatus === 200 && x.binHttpStatus === 200 && x.validation.jsonParsed)).length, PWEB_MISSING: catalog.filter(x => x.jsonHttpStatus !== 200 || x.binHttpStatus !== 200).length, scopeComplete: false }, sources: discovery.sources, monsters: catalog });
writeDerived('PWEB_MONSTER_SCALE_DATASET.json', { version: 1, generatedAt: timestamp(), monsters: scale });
writeDerived('PWEB_MONSTER_NORMAL_DATASET.json', { version: 1, generatedAt: timestamp(), layout: 'vertexStride=24, normal byte offsets 20/21/22, bone byte offset 23; only PWEB_PACKAGING_MATCH/VARIANT with geometry byte range validated are included.', aggregate: normalAggregate, monsters: normalModels });
writeDerived('PWEB_MONSTER_ANIMATION_DATASET.json', { version: 1, generatedAt: timestamp(), note: 'Offsets and clip metadata copied from model JSON; sampleSize is inferred only for integer bone counts as bones*24 and is not a matrix reinterpretation.', monsters: animation });
fs.writeFileSync(logFile, logRows.map(x => JSON.stringify(x)).join('\n') + (logRows.length ? '\n' : ''), { flag: 'a' });
const distribution = (values) => Object.fromEntries([...values.reduce((m, v) => { if (v !== null && v !== undefined) m.set(String(v), (m.get(String(v)) ?? 0) + 1); return m; }, new Map())].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })));
const stats = { discoverySources: discovery.sources, discoveryStatus: discovery.discoveryStatus, references: refs.length, jsonDownloaded: catalog.filter(x => x.jsonHttpStatus === 200).length, binDownloaded: catalog.filter(x => x.binHttpStatus === 200).length, completePairs: catalog.filter(x => x.jsonHttpStatus === 200 && x.binHttpStatus === 200 && x.validation.jsonParsed).length, missingJson: catalog.filter(x => x.jsonHttpStatus !== 200).length, missingBin: catalog.filter(x => x.binHttpStatus !== 200).length, failedAssets: logRows.filter(x => x.status === 'FAILED' || x.status === 'HTTP_FAILURE').length, totalMonsterBytes: catalog.reduce((n, x) => n + (x.jsonBytes ?? 0) + (x.binBytes ?? 0), 0), uniqueTextures: textureSet.size, texturesDownloaded: [...textureSet.values()].filter(x => x.result?.httpStatus === 200).length, textureFailures: [...textureSet.values()].filter(x => x.result?.httpStatus !== 200).length, normalConfirmed: catalog.filter(x => x.packagingStatus === 'PWEB_PACKAGING_MATCH').length, packagingVariants: catalog.filter(x => x.packagingStatus === 'PWEB_PACKAGING_VARIANT').length, boneRange: [Math.min(...catalog.map(x => x.boneCount).filter(Number.isInteger)), Math.max(...catalog.map(x => x.boneCount).filter(Number.isInteger))], boneCountDistribution: distribution(catalog.map(x => x.boneCount)), clipRange: [Math.min(...catalog.map(x => x.clips && typeof x.clips === 'object' ? Object.keys(x.clips).length : null).filter(Number.isInteger)), Math.max(...catalog.map(x => x.clips && typeof x.clips === 'object' ? Object.keys(x.clips).length : null).filter(Number.isInteger))], clipCountDistribution: distribution(catalog.map(x => x.clips && typeof x.clips === 'object' ? Object.keys(x.clips).length : null)), rotScaleDistribution: distribution(catalog.map(x => x.rotScale)), tScaleDistribution: distribution(catalog.map(x => x.tScale)), binSizeDistribution: distribution(catalog.map(x => x.binBytes)), triangleCountDistribution: distribution(catalog.map(x => x.triangleCount)), materialCountDistribution: distribution(catalog.map(x => Array.isArray(x.materials) ? x.materials.length : null)), rotScaleCount: scale.filter(x => x.rotScale !== null).length, tScaleCount: scale.filter(x => x.tScale !== null).length, monstersWithEvents: animation.filter(x => x.events.length).length, localComparison: 'NOT_RUN; catalog closure requirement not met', runtimeFilesChanged: false, sharedFilesChanged: false, commit: false, push: false, perMonster: perMonster.map(x => ({ ...x, textures: undefined })) };
writeDerived('PWEB_MONSTER_FULL_CATALOG_SUMMARY.json', stats);
console.log(JSON.stringify(stats, null, 2));

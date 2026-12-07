import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(import.meta.dirname, '../..');
const webRoot = path.join(root, 'idle-web');
const catalogPath = path.join(root, 'tools/asset-research/output/item-master-catalog.json');
const betaImageRoot = path.join(root, 'Priston Tale Brasil Reloaded (Beta)', 'image');
const generatedRoot = path.join(webRoot, 'generated-assets/items');
const reportPath = path.join(root, 'tools/asset-research/output/beta-item-icon-import.json');
const pwebItemsPath = path.join(webRoot, 'public/data/pweb-items-v1.json');
const pwebIconAuditPath = path.join(root, 'ITEMS/REPORTS/PWEB_ITEM_ICON_AUDIT_V1.json');
const checkOnly = process.argv.includes('--check');

const fail = message => { throw new Error(message); };
const inside = (base, candidate) => candidate === base || candidate.startsWith(`${base}${path.sep}`);
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const pwebItems = JSON.parse(fs.readFileSync(pwebItemsPath, 'utf8'));
const pwebIconAudit = JSON.parse(fs.readFileSync(pwebIconAuditPath, 'utf8'));
if (!fs.existsSync(betaImageRoot)) fail(`Beta image root is missing: ${betaImageRoot}`);

function decodeBmpFileHeader(bytes, label) {
  if (bytes.length < 54) fail(`Truncated BMP: ${label}`);
  const decoded = Buffer.from(bytes);
  const headerFormat = decoded.toString('ascii', 0, 2);
  if (headerFormat === 'A8') {
    // src/smLib3d/smTexture.cpp:LoadDib subtracts cnt*cnt from every byte
    // in BITMAPFILEHEADER when the on-disk signature is A8. The loader keeps
    // that two-byte marker; normalize it to BM for browser decoding.
    for (let index = 2; index < 14; index++) decoded[index] = (decoded[index] - (index * index)) & 0xff;
    decoded.write('BM', 0, 'ascii');
  } else if (headerFormat !== 'BM') {
    fail(`Unsupported BMP header signature ${JSON.stringify(headerFormat)}: ${label}`);
  }
  if (decoded.toString('ascii', 0, 2) !== 'BM') fail(`BMP header decryption did not produce BM: ${label}`);
  return {decoded, headerFormat};
}

function inspectBmp(bytes, label) {
  if (bytes.length < 54 || bytes.toString('ascii', 0, 2) !== 'BM') fail(`Invalid decoded BMP signature/header: ${label}`);
  const declaredSize = bytes.readUInt32LE(2);
  const pixelOffset = bytes.readUInt32LE(10);
  const dibSize = bytes.readUInt32LE(14);
  const width = bytes.readInt32LE(18);
  const height = Math.abs(bytes.readInt32LE(22));
  const planes = bytes.readUInt16LE(26);
  const bitsPerPixel = bytes.readUInt16LE(28);
  if (declaredSize > bytes.length || pixelOffset < 14 + dibSize || pixelOffset >= bytes.length || planes !== 1 || width < 1 || height < 1 || width > 4096 || height > 4096 || ![8, 16, 24, 32].includes(bitsPerPixel)) {
    fail(`Invalid BMP geometry/header: ${label}`);
  }
  return {width, height, bitsPerPixel};
}

const byCode = new Map();
const localItemCodes = new Set(catalog.records.map(item => String(item.canonicalId ?? item.code ?? '')));
for (const item of catalog.records) {
  for (const icon of item.iconRefs ?? []) {
    const sourcePath = String(icon.resolvedPath ?? icon.path ?? '').replaceAll('\\', '/');
    const prefix = 'bin/Client/';
    if (!sourcePath.toLowerCase().startsWith(prefix.toLowerCase())) continue;
    const sourceAbsolute = path.resolve(root, ...sourcePath.split('/'));
    if (!inside(root, sourceAbsolute) || fs.existsSync(sourceAbsolute)) continue;
    const relative = sourcePath.slice(prefix.length);
    if (!/^Image\/sinImage\/Items\/[A-Za-z]+\/[^/]+\.bmp$/i.test(relative)) continue;
    const betaRelative = relative.replace(/^Image\//i, '');
    const betaPath = path.resolve(betaImageRoot, ...betaRelative.split('/'));
    if (!inside(betaImageRoot, betaPath) || !fs.existsSync(betaPath)) continue;

    const code = String(item.canonicalId ?? item.code ?? '');
    if (!/^[A-Z0-9]{5}$/i.test(code)) continue;
    const row = {code, mappingKind:'ORIGINAL_ICON_PATH', sourcePath: relative, betaPath: path.relative(root, betaPath).split(path.sep).join('/'), sourceAbsolute, betaAbsolute: betaPath};
    const prior = byCode.get(code);
    if (prior && prior.betaPath.toLowerCase() !== row.betaPath.toLowerCase()) fail(`Ambiguous Beta icon mapping for ${code}: ${prior.betaPath} vs ${row.betaPath}`);
    byCode.set(code, row);
  }
}

// PWeb-only codes have no local source icon ref. For those, accept only the
// exact code filename in the direct inventory category implied by PWeb slot,
// and only after the captured public CDN audit reports that exact PNG as 404.
const betaFolderByPwebSlot = new Map([['WEAPON_ONE','Weapon'],['WEAPON_TWO','Weapon'],['SHIELDS','Defense']]);
const pweb404Paths = new Set(pwebIconAudit.http404.filter(row => row.status === 'HTTP_404' && row.httpStatus === 404).map(row => row.assetPath));
for (const item of pwebItems) {
  const code = String(item.code ?? '');
  if (localItemCodes.has(code) || !/^[A-Z0-9]{5}$/i.test(code) || !item.image || !pweb404Paths.has(item.image)) continue;
  const folder = betaFolderByPwebSlot.get(item.slot);
  if (!folder) continue;
  const pwebAsset = path.resolve(webRoot, 'public/pweb-assets', ...item.image.split('/'));
  if (!inside(path.join(webRoot, 'public/pweb-assets'), pwebAsset) || fs.existsSync(pwebAsset)) continue;
  const betaPath = path.resolve(betaImageRoot, 'Sinimage', 'Items', folder, `it${code}.bmp`);
  if (!inside(betaImageRoot, betaPath) || !fs.existsSync(betaPath)) continue;
  const row = {code, mappingKind:'PWEB_SLOT_CATEGORY', sourcePath:`PWeb slot ${item.slot} -> Items/${folder}/it${code}.bmp`, betaPath:path.relative(root, betaPath).split(path.sep).join('/'), pwebImage:item.image, sourceAbsolute:null, betaAbsolute:betaPath};
  const prior = byCode.get(code);
  if (prior && prior.betaPath.toLowerCase() !== row.betaPath.toLowerCase()) fail(`Ambiguous Beta icon mapping for ${code}: ${prior.betaPath} vs ${row.betaPath}`);
  byCode.set(code, row);
}

const pending = [];
for (const row of [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code))) {
  const sourceBytes = fs.readFileSync(row.betaAbsolute);
  const {decoded, headerFormat} = decodeBmpFileHeader(sourceBytes, row.betaPath);
  const image = inspectBmp(decoded, row.betaPath);
  const target = path.resolve(generatedRoot, row.code, 'icon.bmp');
  if (!inside(generatedRoot, target)) fail(`Generated target escaped item asset root for ${row.code}`);
  const hash = digest(decoded);
  if (checkOnly) {
    if (!fs.existsSync(target)) fail(`Imported Beta icon is missing: ${row.code}`);
    const existing = fs.readFileSync(target);
    if (digest(existing) !== hash) fail(`Imported Beta icon hash mismatch: ${row.code}`);
  }
  pending.push({row, target, decoded, entry: {code: row.code, mappingKind:row.mappingKind, categoryPath: row.sourcePath, pwebImage:row.pwebImage??null, source: row.betaPath, headerFormat, decoder: headerFormat === 'A8' ? 'Original LoadDib: headerByte[i] -= i*i (14-byte BITMAPFILEHEADER)' : 'standard BMP file header', output: path.relative(root, target).split(path.sep).join('/'), sourceSha256: digest(sourceBytes), sha256: hash, bytes: decoded.length, ...image}});
}
if (!checkOnly) for (const {target, decoded} of pending) {
  fs.mkdirSync(path.dirname(target), {recursive: true});
  fs.writeFileSync(target, decoded);
}
const entries = pending.map(({entry}) => entry);

const report = {
  schema: 'PRISTON_BETA_ITEM_ICON_IMPORT_V1',
  source: 'user-supplied Priston Tale Brasil Reloaded (Beta) client',
  mappingPolicy: 'Original source icons use their exact serialized icon path only when the Original-base file is absent. PWeb-only codes use only the exact code filename in the slot-derived Weapon/Defense folder when the captured CDN audit says the exact PWeb image is HTTP 404. No fuzzy name search or generic category alias. A8 headers use the documented Original LoadDib rule.',
  entries,
  summary: {imported: entries.length, bmpValidated: entries.length, uniqueCodes: new Set(entries.map(entry => entry.code)).size},
};
if (checkOnly) {
  const saved = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  if (JSON.stringify(saved) !== JSON.stringify(report)) fail('Beta icon import report is stale. Run the import without --check.');
} else {
  fs.mkdirSync(path.dirname(reportPath), {recursive: true});
  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
}
process.stdout.write(`${JSON.stringify({mode: checkOnly ? 'check' : 'import', ...report.summary}, null, 2)}\n`);

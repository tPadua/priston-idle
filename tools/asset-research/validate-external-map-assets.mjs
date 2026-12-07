import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(new URL('../..', import.meta.url).pathname.replace(/^\/(?:[A-Za-z]):/, match => match.slice(1)));
const manifestPath = path.join(root, 'tools/asset-research/output/map-external-assets-expected.json');
const incomingDir = path.join(root, 'tools/asset-research/incoming/map-textures');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

export function validateBmp(file, expectedFilename) {
  const result = {file: path.basename(file), expectedFilename, valid:false, reasons:[]};
  if (path.basename(file) !== expectedFilename) result.reasons.push('EXACT_FILENAME_MISMATCH');
  if (!fs.existsSync(file)) { result.reasons.push('MISSING'); return result; }
  const bytes = fs.readFileSync(file);
  result.size = bytes.length;
  result.sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  if (bytes.length < 54 || bytes.toString('ascii', 0, 2) !== 'BM') result.reasons.push('INVALID_BMP_SIGNATURE');
  if (bytes.length >= 54) {
    const fileSize = bytes.readUInt32LE(2), pixelOffset = bytes.readUInt32LE(10), dibSize = bytes.readUInt32LE(14);
    const width = bytes.readInt32LE(18), rawHeight = bytes.readInt32LE(22), planes = bytes.readUInt16LE(26), bitDepth = bytes.readUInt16LE(28), compression = bytes.readUInt32LE(30);
    result.header = {fileSize, pixelOffset, dibSize, width, height:Math.abs(rawHeight), topDown:rawHeight < 0, planes, bitDepth, compression};
    if (fileSize > bytes.length || fileSize < pixelOffset || pixelOffset < 14 + dibSize) result.reasons.push('CORRUPT_FILE_BOUNDS');
    if (dibSize < 40) result.reasons.push('UNSUPPORTED_DIB_HEADER');
    if (width <= 0 || Math.abs(rawHeight) <= 0) result.reasons.push('INVALID_DIMENSIONS');
    if (planes !== 1) result.reasons.push('INVALID_PLANES');
    if (![1,4,8,16,24,32].includes(bitDepth)) result.reasons.push('UNSUPPORTED_BIT_DEPTH');
    if (![0,3,6].includes(compression)) result.reasons.push('UNSUPPORTED_COMPRESSION');
    const rowBytes = Math.ceil((width * bitDepth) / 32) * 4;
    if (pixelOffset + rowBytes * Math.abs(rawHeight) > bytes.length) result.reasons.push('PIXEL_DATA_TRUNCATED');
  }
  result.valid = result.reasons.length === 0;
  return result;
}

export function validateExpectedAssets() {
  return manifest.assets.map(asset => ({...asset, validation: validateBmp(path.join(incomingDir, asset.filename), asset.filename)}));
}

if (process.argv[1]?.endsWith('validate-external-map-assets.mjs')) {
  const assets = validateExpectedAssets();
  const report = {generatedAt:new Date().toISOString(), status:assets.every(asset => asset.validation.valid) ? 'READY_TO_IMPORT' : 'REJECTED', assets};
  const output = path.join(root, 'tools/asset-research/output/map-external-assets-validation.json');
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({status:report.status, assets:assets.map(asset => ({filename:asset.filename, valid:asset.validation.valid, reasons:asset.validation.reasons}))}, null, 2));
}

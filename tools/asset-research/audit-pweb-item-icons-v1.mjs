import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const publicData = path.join(root, 'idle-web', 'public', 'data');
const reports = path.join(root, 'ITEMS', 'REPORTS');
const cdn = 'https://cdn.pweb.world/assets/';
const require = createRequire(path.join(root, 'idle-web', 'package.json'));
const sharp = require('sharp');
const catalog = JSON.parse(await fs.readFile(path.join(publicData, 'pweb-items-v1.json'), 'utf8'));
const concurrency = Math.max(1, Number(process.env.PWEB_ICON_CONCURRENCY ?? 24));
const retryLimit = 2;
const checks = new Map();
const uniquePaths = [...new Set(catalog.map(item => item.image).filter(value => typeof value === 'string' && value.length > 0))];
const missingRefs = catalog.filter(item => !item.image).map(item => ({...item, status: 'NO_ICON'}));
let next = 0;

async function checkAsset(assetPath) {
  const url = new URL(assetPath, cdn).toString();
  for (let attempt = 0; attempt <= retryLimit; attempt++) {
    try {
      const response = await fetch(url, {signal: AbortSignal.timeout(25000), headers: {'cache-control': 'no-cache'}});
      if (!response.ok) return {status: response.status === 404 ? 'HTTP_404' : 'HTTP_FAIL', httpStatus: response.status, contentType: response.headers.get('content-type') ?? '', bytes: 0, width: 0, height: 0, error: ''};
      const buffer = Buffer.from(await response.arrayBuffer());
      try {
        const decoded = await sharp(buffer, {failOn: 'error'}).rotate().raw().toBuffer({resolveWithObject: true});
        if (!decoded.info.width || !decoded.info.height || !decoded.info.channels) throw new Error('decoder returned empty dimensions');
        return {status: 'HTTP_PASS', httpStatus: response.status, contentType: response.headers.get('content-type') ?? '', bytes: buffer.length, width: decoded.info.width, height: decoded.info.height, error: ''};
      } catch (error) {
        return {status: 'DECODE_FAIL', httpStatus: response.status, contentType: response.headers.get('content-type') ?? '', bytes: buffer.length, width: 0, height: 0, error: String(error?.message ?? error).replaceAll('\n', ' ')};
      }
    } catch (error) {
      if (attempt < retryLimit) { await new Promise(resolve => setTimeout(resolve, 350 * (attempt + 1))); continue; }
      return {status: 'HTTP_FAIL', httpStatus: 0, contentType: '', bytes: 0, width: 0, height: 0, error: String(error?.message ?? error).replaceAll('\n', ' ')};
    }
  }
}

async function worker() {
  while (true) {
    const index = next++;
    if (index >= uniquePaths.length) return;
    const assetPath = uniquePaths[index];
    checks.set(assetPath, await checkAsset(assetPath));
    if ((index + 1) % 200 === 0 || index + 1 === uniquePaths.length) console.log(`icons ${index + 1}/${uniquePaths.length}`);
  }
}

await fs.mkdir(reports, {recursive: true});
await Promise.all(Array.from({length: concurrency}, worker));

const headers = ['code', 'name', 'slot', 'image_path', 'status', 'http_status', 'content_type', 'bytes', 'width', 'height', 'error'];
const quote = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const rows = [headers.join(',')];
for (const item of catalog) {
  const result = item.image ? checks.get(item.image) : {status: 'NO_ICON', httpStatus: '', contentType: '', bytes: '', width: '', height: '', error: ''};
  rows.push([item.code,item.name,item.slot,item.image,result.status,result.httpStatus,result.contentType,result.bytes,result.width,result.height,result.error].map(quote).join(','));
}
await fs.writeFile(path.join(reports, 'PWEB_ITEM_ICON_AUDIT_V1.csv'), `${rows.join('\r\n')}\r\n`, 'utf8');

const counts = Object.fromEntries(['HTTP_PASS','HTTP_404','DECODE_FAIL','NO_ICON','HTTP_FAIL'].map(status => [status, catalog.filter(item => item.image ? checks.get(item.image)?.status === status : status === 'NO_ICON').length]));
const extCounts = Object.fromEntries([...new Set(uniquePaths.map(assetPath => path.extname(assetPath).toLowerCase()))].sort().map(ext => [ext, uniquePaths.filter(assetPath => path.extname(assetPath).toLowerCase() === ext).length]));
const missings = [...checks.entries()].filter(([, result]) => result.status === 'HTTP_404').map(([assetPath, result]) => ({assetPath,...result}));
const metadata = {date: new Date().toISOString(),source: `${cdn}items.json`,catalogRows: catalog.length,uniqueImageRefs: uniquePaths.length,concurrency,retryLimit,counts,extensions: extCounts,missingRefs: missingRefs.map(({code,image}) => ({code,image})),http404: missings};
await fs.writeFile(path.join(reports, 'PWEB_ITEM_ICON_AUDIT_V1.json'), `${JSON.stringify(metadata,null,2)}\n`, 'utf8');
console.log(JSON.stringify({catalogRows: catalog.length, uniqueImageRefs: uniquePaths.length, counts, extensions: extCounts, http404: missings.length}, null, 2));

// Baixa sÃ³ os monstros pedidos (slugs na linha de comando) do CDN pÃºblico do PWeb para MOBS/RAW/<slug>/.
// Mesmo layout do pacote existente (monhauntplant): <slug>.model.json, <slug>.model.bin, textures/, manifest.json.
// Uso: node tools/asset-research/download-pweb-monster-subset.mjs monmushroom doral hopy:mopy
// NÃ£o baixa catÃ¡logo inteiro e nÃ£o altera PWEB_MONSTER_FULL_CATALOG.json.
import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';

const gunzip = promisify(zlib.gunzip), inflate = promisify(zlib.inflate), brotli = promisify(zlib.brotliDecompress);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rawRoot = path.join(root, 'MOBS', 'RAW');
const CDN = 'https://cdn.pweb.world/assets/';
const identities = process.argv.slice(2).map(value => {
  const [slug, packageName, ...extra] = value.split(':');
  const pkg = packageName || slug;
  if (extra.length || !/^[a-z0-9_-]+$/.test(slug) || !/^[a-z0-9_-]+$/.test(pkg)) {
    throw new Error(`identidade inválida: ${value} (use slug ou slug:package)`);
  }
  return {slug, package: pkg};
});
if (!identities.length) throw new Error('informe ao menos um slug');

function get(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {headers: {'user-agent': 'PWeb public asset subset download (private research)', accept: '*/*', 'accept-encoding': 'gzip, deflate, br'}}, async res => {
      const chunks = [];
      res.on('data', b => chunks.push(b));
      res.on('end', async () => {
        try {
          const wire = Buffer.concat(chunks);
          const enc = String(res.headers['content-encoding'] ?? '').toLowerCase();
          const body = !enc || enc === 'identity' ? wire
            : enc === 'gzip' || enc === 'x-gzip' ? await gunzip(wire)
            : enc === 'br' ? await brotli(wire)
            : enc === 'deflate' ? await inflate(wire) : (() => { throw new Error(`encoding ${enc}`); })();
          resolve({status: res.statusCode, body});
        } catch (error) { reject(error); }
      });
    });
    req.setTimeout(30000, () => req.destroy(new Error(`timeout ${url}`)));
    req.on('error', reject);
  });
}
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

async function fetchTo(url, file) {
  const {status, body} = await get(url);
  if (status !== 200) throw new Error(`HTTP ${status} em ${url}`);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  if (fs.existsSync(file) && fs.readFileSync(file).equals(body)) return {file, bytes: body.length, sha256: sha(body), status: 'IDENTICAL'};
  if (fs.existsSync(file)) throw new Error(`arquivo jÃ¡ existe com conteÃºdo diferente: ${file}`);
  fs.writeFileSync(file, body, {flag: 'wx'});
  return {file, bytes: body.length, sha256: sha(body), status: 'EXISTS'};
}

for (const {slug, package: packageName} of identities) {
  const base = `char/monster/${slug}/${packageName}`;
  const dir = path.join(rawRoot, packageName);
  const modelJsonUrl = CDN + 'models/' + base + '.model.json';
  const modelBinUrl = CDN + 'models/' + base + '.model.bin';
  const modelJson = await fetchTo(modelJsonUrl, path.join(dir, `${packageName}.model.json`));
  const model = JSON.parse(fs.readFileSync(modelJson.file, 'utf8'));
  const modelBin = await fetchTo(modelBinUrl, path.join(dir, `${packageName}.model.bin`));

  const textures = [...new Set((model.materials ?? []).map(material => material.texture).filter(Boolean))];
  const deps = [];
  for (const texture of textures) {
    const name = path.basename(texture);
    deps.push({asset: texture, url: CDN + texture, ...(await fetchTo(CDN + texture, path.join(dir, 'textures', name))), path: `MOBS/RAW/${slug}/textures/${name}`});
  }

  // sub-modelo (ex.: morte) referenciado pelo model.json: baixado e registrado, para o runtime achar o clip
  const subs = [];
  if (model.sub) {
    const subJsonUrl = CDN + 'models/' + model.sub + '.model.json';
    const subBinUrl = CDN + 'models/' + model.sub + '.model.bin';
    const subName = path.basename(model.sub);
    subs.push({sub: model.sub, json: await fetchTo(subJsonUrl, path.join(dir, `${subName}.model.json`)), bin: await fetchTo(subBinUrl, path.join(dir, `${subName}.model.bin`))});
  }

  const manifest = {
    slug,
    package: packageName,
    source: 'PWeb public CDN, bytes not transformed (download-pweb-monster-subset.mjs)',
    modelJson: {url: modelJsonUrl, path: `MOBS/RAW/${slug}/${slug}.model.json`, bytes: modelJson.bytes, sha256: modelJson.sha256},
    modelBin: {url: modelBinUrl, path: `MOBS/RAW/${slug}/${slug}.model.bin`, bytes: modelBin.bytes, sha256: modelBin.sha256},
    dependencies: deps.map(dep => ({asset: dep.asset, url: dep.url, path: dep.path, status: 'EXISTS', bytes: dep.bytes, sha256: dep.sha256})),
    subModels: subs.map(item => ({name: item.sub, jsonBytes: item.json.bytes, binBytes: item.bin.bytes})),
    complete: true,
    downloadedAt: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 4) + '\n', {flag: 'w'});
  console.log(`${slug}: modelo ${modelBin.bytes} bytes, ${deps.length} textura(s), ${subs.length} sub-modelo(s)`);
}


// Acrescenta pacotes de MOBS/RAW ao MOBS/MANIFESTS/PWEB_MOBS_MASTER_CATALOG.json no mesmo formato das entradas existentes.
// Calcula tamanhos e SHA-256 dos arquivos reais; não copia valores de outra fonte.
// Uso: node tools/asset-research/append-master-catalog.mjs doral monmushroom
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const catalogFile = path.join(root, 'MOBS', 'MANIFESTS', 'PWEB_MOBS_MASTER_CATALOG.json');
const packages = process.argv.slice(2);
if (!packages.length) throw new Error('informe ao menos um pacote');

const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8').replace(/^﻿/, ''));

for (const pkg of packages) {
  const dir = path.join(root, 'MOBS', 'RAW', pkg);
  const jsonFile = path.join(dir, `${pkg}.model.json`);
  const binFile = path.join(dir, `${pkg}.model.bin`);
  const jsonExists = fs.existsSync(jsonFile), binExists = fs.existsSync(binFile);
  if (!jsonExists || !binExists) throw new Error(`${pkg}: faltam arquivos do modelo`);

  const model = JSON.parse(fs.readFileSync(jsonFile, 'utf8').replace(/^﻿/, ''));
  const refs = [...new Set((model.materials ?? []).map(material => material.texture).filter(Boolean))];
  const textureDir = path.join(dir, 'textures');
  const missingTextures = [];
  let textureFiles = 0;
  for (const ref of refs) {
    const name = path.posix.basename(ref.replace(/\\/g, '/'));
    if (fs.existsSync(path.join(textureDir, name))) textureFiles++;
    else missingTextures.push(ref);
  }

  const entry = {
    package: pkg,
    slugs: [pkg],
    jsonExists,
    binExists,
    jsonBytes: fs.statSync(jsonFile).size,
    binBytes: fs.statSync(binFile).size,
    jsonSha256: sha(jsonFile),
    binSha256: sha(binFile),
    textureRefs: refs.length,
    textureFiles,
    missingTextures,
    complete: jsonExists && binExists && missingTextures.length === 0,
  };
  const existing = catalog.findIndex(item => item.package === pkg);
  if (existing >= 0) catalog[existing] = entry;
  else catalog.push(entry);
  console.log(`${pkg}: ${entry.complete ? 'completo' : 'INCOMPLETO'} (${refs.length} textura(s), ${missingTextures.length} faltando)`);
}

fs.writeFileSync(catalogFile, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
console.log(`${catalogFile}: ${catalog.length} pacotes`);

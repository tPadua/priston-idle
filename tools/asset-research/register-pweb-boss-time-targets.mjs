import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {register} from 'node:module';

register(new URL('../../idle-web/tests/pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {parsePWebMonsterPackage} = await import('../../idle-web/lib/runtime-v2/pweb-monster-asset.ts');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const web = path.join(root, 'idle-web');
const project = root;
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const writeJson = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

const targets = readJson(path.join(web, 'game-data/pweb-boss-time-quest-targets.json')).targets;
const identities = readJson(path.join(web, 'game-data/pweb-monster-identities.json')).monsters;
const wiki = readJson(path.join(project, '../PWEB_LIVE/2026-11-06/files/pweb.world/api/wiki.json')).wiki.monsters;
const original = readJson(path.join(web, 'game-data/monsters.json'));
const combat = readJson(path.join(web, 'game-data/monster-combat.json')).monsters;
const maps = readJson(path.join(web, 'game-data/maps.json'));
const dropTable = readJson(path.join(web, 'game-data/pweb-event-quest-drops.json')).entries;
const liveResponse = await fetch('https://pweb.world/api/map-spawns', {cache: 'no-store', signal: AbortSignal.timeout(15000)});
if (!liveResponse.ok) throw new Error(`PWeb Boss Time respondeu HTTP ${liveResponse.status}.`);
const liveBosses = (await liveResponse.json()).bosses;
const sourceDirectory = path.join(project, 'bin/Server/GameServer/Monster');
const additionsPath = path.join(web, 'game-data/pweb-monster-additions.json');
const additions = readJson(additionsPath);
const masterPath = path.join(project, 'MOBS/MANIFESTS/PWEB_MOBS_MASTER_CATALOG.json');
const master = readJson(masterPath);
const mappingPath = path.join(project, 'MOBS/MANIFESTS/PWEB_MOBS_SLUG_PACKAGE_MAP.csv');
const mappingLines = new Set(fs.readFileSync(mappingPath, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean));
const imported = [];

if (targets.length !== 9) throw new Error(`Esperava 9 alvos Bronze no Boss Time; encontrei ${targets.length}.`);

for (const target of targets) {
  const identity = identities.find(row => row.id === target.pwebMonsterId && row.name === target.name && row.maps.includes(target.mapId));
  const wikiRow = wiki.find(row => row.id === target.pwebMonsterId && row.name === target.name && row.maps?.includes(target.mapId));
  const liveRow = liveBosses?.find(row => row.name === target.name && row.stage === target.stage);
  const inf = original.find(row => row.id === target.originalMonsterId);
  const stats = combat[target.originalMonsterId];
  const map = maps.find(row => row.id === target.mapId);
  const drop = dropTable.find(row => row.itemCode === 'QT111' && row.pwebMonsterId === target.pwebMonsterId && row.mapId === target.mapId && row.monsterId === target.originalMonsterId);
  if (!identity || !wikiRow || !liveRow || !inf || !stats || !map?.monsters?.includes(target.originalMonsterId) || !drop) throw new Error(`${target.name}: PWeb, mapa Original, combate ou dwEventItem não reconciliado.`);
  if (wikiRow.model.replaceAll('\\', '/').toLowerCase() !== `char/monster/${target.slug}/${target.package}.ini`.toLowerCase()) throw new Error(`${target.name}: pacote selecionado difere do modelo no wiki PWeb.`);
  if ((inf.modelReference ?? '').replaceAll('\\', '/').toLowerCase() !== `char/monster/${target.slug}/${target.package}.ini`.toLowerCase()) throw new Error(`${target.name}: pacote selecionado difere do modelReference Original.`);
  if (liveRow.name !== target.name || liveRow.stage !== target.stage) throw new Error(`${target.name}: estágio Boss Time diverge do endpoint ao vivo.`);

  const packageRoot = path.join(project, 'MOBS/RAW', target.package);
  const jsonPath = path.join(packageRoot, `${target.package}.model.json`);
  const binPath = path.join(packageRoot, `${target.package}.model.bin`);
  const json = fs.readFileSync(jsonPath), bin = fs.readFileSync(binPath);
  const asset = parsePWebMonsterPackage({slug: target.slug, package: target.package}, json, bin);
  if (asset.metadata.skeleton || !asset.metadata.bones || !Object.keys(asset.metadata.clips ?? {}).length || !asset.textureRefs.length) throw new Error(`${target.slug}/${target.package}: pacote não está apto para o runtime esquelético.`);
  const dependencies = [];
  for (const ref of asset.textureRefs) {
    if (!ref.toLowerCase().startsWith(`char/monster/${target.slug}/`) || !ref.toLowerCase().endsWith('.png')) throw new Error(`${target.slug}/${target.package}: referência de textura fora do pacote: ${ref}`);
    const file = path.join(packageRoot, 'textures', path.posix.basename(ref));
    const bytes = fs.readFileSync(file);
    if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error(`${ref}: textura não é PNG válido.`);
    dependencies.push({asset: ref, url: `https://cdn.pweb.world/assets/${ref}`, path: `MOBS/RAW/${target.package}/textures/${path.basename(file)}`, status: 'EXISTS', bytes: bytes.length, sha256: sha256(bytes)});
  }

  const base = `https://cdn.pweb.world/assets/models/char/monster/${target.slug}/${target.package}`;
  const manifest = {
    slug: target.slug,
    package: target.package,
    source: 'Public PWeb CDN package joined to the exact PWeb boss wiki model and Original INF modelReference',
    modelJson: {url: `${base}.model.json`, path: `MOBS/RAW/${target.package}/${target.package}.model.json`, bytes: json.length, sha256: sha256(json)},
    modelBin: {url: `${base}.model.bin`, path: `MOBS/RAW/${target.package}/${target.package}.model.bin`, bytes: bin.length, sha256: sha256(bin)},
    dependencies,
    complete: true,
  };
  writeJson(path.join(packageRoot, 'manifest.json'), manifest);

  const entry = {slug: target.slug, package: target.package, bones: asset.metadata.bones, vertices: asset.metadata.vertexCount, materials: asset.metadata.materials.length, textures: asset.textureRefs.length, clips: Object.keys(asset.metadata.clips ?? {}).length, runtimeStatus: 'RUNTIME_PASS', duplicateGroup: null, sourceManifest: `MOBS/RAW/${target.package}/manifest.json`, source: `${base}.model.json`};
  const addIndex = additions.entries.findIndex(row => row.slug === target.slug && row.package === target.package);
  if (addIndex < 0) additions.entries.push(entry); else additions.entries[addIndex] = {...additions.entries[addIndex], ...entry};
  const aliases = additions.aliases ?? (additions.aliases = []);
  if (!aliases.some(row => row.slug === target.slug && row.package === target.package)) aliases.push({slug: target.slug, package: target.package, targetSlug: target.slug, targetPackage: target.package});

  const catalogEntry = {package: target.package, slugs: [target.slug], jsonExists: true, binExists: true, jsonBytes: json.length, binBytes: bin.length, jsonSha256: sha256(json), binSha256: sha256(bin), textureRefs: asset.textureRefs.length, textureFiles: dependencies.length, missingTextures: [], complete: true};
  const masterIndex = master.findIndex(row => row.package === target.package);
  if (masterIndex < 0) master.push(catalogEntry); else master[masterIndex] = {...master[masterIndex], ...catalogEntry};
  const mappingLine = `"${target.slug}","${target.package}"`;
  mappingLines.add(mappingLine);
  imported.push({name: target.name, id: target.pwebMonsterId, stage: target.stage, originalMonsterId: target.originalMonsterId, model: wikiRow.model, slug: target.slug, package: target.package, bones: asset.metadata.bones, vertices: asset.metadata.vertexCount, clips: Object.keys(asset.metadata.clips ?? {}).length, textures: dependencies.length});
}

fs.writeFileSync(mappingPath, `${[...mappingLines].join('\n')}\n`, 'utf8');
writeJson(additionsPath, additions);
writeJson(masterPath, master);
console.log(JSON.stringify({registered: imported.length, targets: imported}, null, 2));

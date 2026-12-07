import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {maps, monsters} from '../priston-data/core.mjs';
import {spawns} from '../priston-data/spawns.mjs';
import {parseSmdV062} from './smd-v062.mjs';
import {resolveSourceTexture} from './texture-resolver.mjs';
import {convertMonster} from './convert-first-asset.mjs';
import {globalAssetIsValid} from './global-monster-cache.mjs';
import {normalizeMonsterStem, resolveMonsterInx} from './resolve-monster-inx.mjs';
import {parseMonsterInx} from './parse-monster-inx.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const inventory = JSON.parse(fs.readFileSync(path.join(here, 'output/monster-inventory.json'), 'utf8'));
const audit = JSON.parse(fs.readFileSync(path.join(here, 'output/monster-batch-audit.json'), 'utf8'));
const bySmd = new Map(inventory.candidates.map(candidate => [candidate.smd[0].toLowerCase(), candidate]));
const auditById = new Map(audit.results.map(result => [result.id, result]));
const hashFile = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const relative = (base, file) => path.relative(base, file).replaceAll('\\', '/');

export function createMapCatalog() {
  const mapRows = maps(), monsterRows = monsters(), spawnData = spawns(monsterRows, mapRows);
  return mapRows.map(map => {
    const entries = spawnData.records.filter(entry => entry.mapId === map.id);
    const required = [...new Map(entries.map(entry => [entry.monsterId ?? `unresolved:${entry.monsterName}`, entry])).values()];
    return {mapId: map.id, name: map.name, source: map.sourceReferences, spawnCount: entries.length, monsters: required.map(entry => ({monsterId: entry.monsterId, monsterName: entry.monsterName, spawnCount: entries.filter(candidate => candidate.monsterId === entry.monsterId && candidate.monsterName === entry.monsterName).length, spawnReferences: entries.filter(candidate => candidate.monsterName === entry.monsterName).map(candidate => ({id: candidate.id, sourceReferences: candidate.sourceReferences}))}))};
  }).filter(map => map.spawnCount);
}

export function resolveMapMonster(entry) {
  const source = monsters().find(monster => monster.id === entry.monsterId);
  if (!source) return {status: 'UNRESOLVED', reason: 'SPAWN_MONSTER_UNRESOLVED'};
  const auditFor = candidate => auditById.get(candidate.candidateId);
  const matches = [...new Set(source.modelFiles.filter(file => file.extension === '.smd').map(file => bySmd.get(file.path.toLowerCase())).filter(Boolean))];
  const modelReferenceStem = source.modelReference && normalizeMonsterStem(source.modelReference);
  const referenceMatches = modelReferenceStem ? matches.filter(match => normalizeMonsterStem(match.smd[0]) === modelReferenceStem) : [];
  if (referenceMatches.length === 1) return {status: 'RESOLVED', candidate: referenceMatches[0], auditStatus: auditFor(referenceMatches[0])?.status ?? 'UNRESOLVED_AUDIT', sourceAssetIssue: auditFor(referenceMatches[0])?.sourceAssetIssue ?? null, mappingMethod: 'MODEL_REFERENCE_EXACT_SMD_STEM', modelReference: source.modelReference};
  if (matches.length !== 1) return {status: 'UNRESOLVED', reason: matches.length ? 'AMBIGUOUS_INVENTORY_ROOT' : 'INVENTORY_ROOT_NOT_FOUND', candidateIds: matches.map(match => match.candidateId)};
  return {status: 'RESOLVED', candidate: matches[0], auditStatus: auditFor(matches[0])?.status ?? 'UNRESOLVED_AUDIT', sourceAssetIssue: auditFor(matches[0])?.sourceAssetIssue ?? null};
}

export function selectFirstMap(catalog = createMapCatalog()) {
  return catalog.map(map => {const mappings = map.monsters.map(resolveMapMonster); return {map, mappings, strict: mappings.filter(mapping => mapping.auditStatus === 'PASS').length, blocked: mappings.filter(mapping => mapping.auditStatus === 'SOURCE_ASSET_TEXTURE_ISSUE').length, unresolved: mappings.filter(mapping => mapping.status === 'UNRESOLVED').length};}).filter(row => row.strict >= 4).sort((left, right) => left.map.monsters.length - right.map.monsters.length || right.strict - left.strict || left.blocked - right.blocked || left.unresolved - right.unresolved || left.map.mapId - right.map.mapId)[0];
}

export function processMapMonster(entry, mapping, outputDir, converter = convertMonster, globalDir = outputDir) {
  if (mapping.status !== 'RESOLVED') return {...entry, buildStatus: 'UNRESOLVED_MAPPING', stage: 'MAPPING', code: mapping.reason, candidateIds: mapping.candidateIds ?? []};
  const candidate = mapping.candidate, inventoryId = candidate.candidateId;
  if (mapping.auditStatus === 'SOURCE_ASSET_TEXTURE_ISSUE') return {...entry, inventoryId, auditStatus: mapping.auditStatus, sourceAssetIssue: mapping.sourceAssetIssue, buildStatus: 'BLOCKED_SOURCE_ASSET'};
  if (mapping.auditStatus !== 'PASS') return {...entry, inventoryId, auditStatus: mapping.auditStatus, buildStatus: 'FAILED', stage: 'AUDIT', code: 'AUDIT_NOT_STRICT_PASS'};
  let stage = 'SOURCE_HASH';
  try {
    const monsterDir = path.join(globalDir, inventoryId), assetFile = path.join(monsterDir, 'asset.json');
    const sourceHash = hashFile(path.join(root, candidate.smd[0]));
    const sourceInx = resolveMonsterInx(root, candidate.smd[0], candidate.inx ?? []);
    const sourceMotions = sourceInx ? parseMonsterInx(path.join(root, sourceInx)) : [];
    stage = 'CACHE';
    if (globalAssetIsValid(monsterDir, inventoryId, sourceHash)) {const cached = JSON.parse(fs.readFileSync(assetFile, 'utf8')); const cachedMotions = cached.motionCatalog ?? cached.asset?.motionCatalog ?? []; const motionSourceCurrent = !sourceInx || (cached.hasMotions === true && sourceMotions.length === cachedMotions.length && sourceMotions.every(source => cachedMotions.some(motion => motion.id === source.id && motion.start === source.start && motion.end === source.end && motion.repeat === source.repeat))); if (motionSourceCurrent) return {...entry, inventoryId, auditStatus: 'PASS', buildStatus: path.resolve(globalDir) === path.resolve(outputDir) ? 'SKIPPED' : 'REUSED_GLOBAL', output: relative(outputDir, monsterDir), assetRoot: relative(outputDir, monsterDir), runtimeMode: cached.runtimeMode ?? cached.asset.runtimeMode ?? (cached.hasMotions ? 'ANIMATED' : 'STATIC')};}
    stage = 'SOURCE_TEXTURE';
    const parsed = parseSmdV062(path.join(root, candidate.smd[0]));
    const texture = parsed.textures.map(item => item.name).filter(Boolean).map(reference => resolveSourceTexture(root, candidate.sourceDir, reference)).find(Boolean);
    if (!texture || (mapping.auditStatus === 'PASS' && sourceInx && !candidate.smb.length)) throw Error('RUNTIME_COMPANION_MISSING');
    stage = 'CONVERT';
    fs.mkdirSync(monsterDir, {recursive: true});
    const asset = converter({id: inventoryId, name: entry.monsterName, sourceDir: candidate.sourceDir, smdPath: candidate.smd[0], smbPath: candidate.smb[0] ?? null, inxPath: sourceInx, texturePaths: [relative(root, texture.path)], outputSlug: inventoryId}, {generatedDir: monsterDir, researchOutputDir: path.join(monsterDir, 'research'), writeBaselineManifest: false});
    stage = 'MANIFEST';
    const record = {sourceHash, sourceInx, auditStatus: 'PASS', hasSkeleton: asset.hasSkeleton ?? Boolean(candidate.smb.length), hasPhysique: asset.hasPhysique ?? true, hasMotions: asset.hasMotions ?? asset.motionCatalog.length > 0, hasTextures: true, materials: asset.geometry.materials, motionCatalog: asset.motionCatalog, defaultMotion: asset.previewMotion, runtimeMode: asset.runtimeMode ?? 'ANIMATED', asset};
    fs.writeFileSync(assetFile, JSON.stringify(record, null, 2) + '\n');
    return {...entry, inventoryId, auditStatus: 'PASS', buildStatus: 'BUILT', output: relative(outputDir, monsterDir), assetRoot: relative(outputDir, monsterDir), runtimeMode: record.runtimeMode};
  } catch (error) {return {...entry, inventoryId, auditStatus: 'PASS', buildStatus: 'FAILED', stage, code: error.code ?? error.name, message: error.message, stackLocation: error.stack?.split('\n')[1]?.trim() ?? null};}
}

export function buildMapMonsterAssets(mapId = 19, converter = convertMonster, outputDirOverride = null, globalDirOverride = null) {
  const catalog = createMapCatalog(), map = catalog.find(row => row.mapId === Number(mapId));
  if (!map) throw Error(`Unknown map ${mapId}`);
  const mappings = map.monsters.map(resolveMapMonster), outputDir = outputDirOverride ?? path.join(root, 'idle-web/generated-assets/game/maps', String(map.mapId)), globalDir = globalDirOverride ?? (outputDirOverride ? outputDir : path.join(root, 'idle-web/generated-assets/game/monsters'));
  fs.mkdirSync(outputDir, {recursive: true});
  const results = [];
  const persist = () => {const manifest = {mapId: map.mapId, mapName: map.name, map, requiredMonsters: map.monsters, resolvedMonsters: results.filter(result => result.inventoryId), unresolvedMappings: results.filter(result => result.buildStatus === 'UNRESOLVED_MAPPING'), built: results.filter(result => result.buildStatus === 'BUILT'), reusedGlobal: results.filter(result => result.buildStatus === 'REUSED_GLOBAL'), skipped: results.filter(result => result.buildStatus === 'SKIPPED'), failed: results.filter(result => result.buildStatus === 'FAILED'), blockedSourceAsset: results.filter(result => result.buildStatus === 'BLOCKED_SOURCE_ASSET'), assets: results};fs.writeFileSync(path.join(outputDir, 'map-monsters.json'), JSON.stringify(manifest, null, 2) + '\n');return manifest;};
  persist();
  for (const [index, entry] of map.monsters.entries()) {results.push(processMapMonster(entry, mappings[index], outputDir, converter, globalDir)); persist();}
  return {outputDir, manifest: persist()};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {fs.writeFileSync(path.join(here, 'output/map-spawn-catalog.json'), JSON.stringify(createMapCatalog(), null, 2) + '\n');const result = buildMapMonsterAssets(Number(process.argv[2] ?? 19));console.log(JSON.stringify({mapId: result.manifest.mapId, results: result.manifest.assets.map(({monsterName, inventoryId, buildStatus, stage, code, message}) => ({monsterName, inventoryId, buildStatus, stage, code, message}))}, null, 2));}

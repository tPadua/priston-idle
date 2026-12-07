import fs from 'node:fs';
import path from 'node:path';

const relative = (base, file) => path.relative(base, file).replaceAll('\\', '/');
const successful = status => ['BUILT', 'SKIPPED', 'REUSED_GLOBAL'].includes(status);

export function globalAssetIsValid(assetDir, candidateId, sourceHash = null) {
  const metadata = path.join(assetDir, 'asset.json');
  if (!fs.existsSync(metadata)) return false;
  try {
    const record = JSON.parse(fs.readFileSync(metadata, 'utf8')), asset = record.asset;
    if (asset?.id !== candidateId || (sourceHash && record.sourceHash !== sourceHash) || !asset.generatedModel || !asset.generatedTextures?.length) return false;
    const required = [asset.generatedModel, ...asset.generatedTextures, ...(asset.runtimeData ? [asset.runtimeData] : [])];
    return required.every(file => fs.existsSync(path.join(assetDir, file)));
  } catch { return false; }
}

function refreshManifest(manifest) {
  manifest.resolvedMonsters = manifest.assets.filter(result => result.inventoryId);
  manifest.unresolvedMappings = manifest.assets.filter(result => result.buildStatus === 'UNRESOLVED_MAPPING');
  manifest.built = manifest.assets.filter(result => result.buildStatus === 'BUILT');
  manifest.reusedGlobal = manifest.assets.filter(result => result.buildStatus === 'REUSED_GLOBAL');
  manifest.skipped = manifest.assets.filter(result => result.buildStatus === 'SKIPPED');
  manifest.failed = manifest.assets.filter(result => result.buildStatus === 'FAILED');
  manifest.blockedSourceAsset = manifest.assets.filter(result => result.buildStatus === 'BLOCKED_SOURCE_ASSET');
  return manifest;
}

export function buildMonsterProductionIndex({mapsDir, globalDir, indexPath}) {
  const entries = new Map();
  for (const name of fs.readdirSync(mapsDir, {withFileTypes: true}).filter(item => item.isDirectory()).map(item => item.name).sort((a, b) => Number(a) - Number(b))) {
    const mapDir = path.join(mapsDir, name), manifestPath = path.join(mapDir, 'map-monsters.json');
    if (!fs.existsSync(manifestPath)) continue;
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    for (const item of manifest.assets) {
      if (!item.inventoryId) continue;
      const existing = entries.get(item.inventoryId) ?? {candidateId: item.inventoryId, auditStatus: item.auditStatus ?? null, status: item.buildStatus, runtimeMode: item.runtimeMode ?? null, assetRoot: `monsters/${item.inventoryId}`, source: null, valid: false, mapsUsing: []};
      existing.mapsUsing.push(manifest.mapId);
      if (successful(item.buildStatus)) {
        const assetDir = path.join(globalDir, item.inventoryId), metadata = path.join(assetDir, 'asset.json');
        existing.valid = globalAssetIsValid(assetDir, item.inventoryId);
        if (existing.valid) {
          const record = JSON.parse(fs.readFileSync(metadata, 'utf8'));
          existing.runtimeMode = record.runtimeMode ?? record.asset.runtimeMode ?? existing.runtimeMode;
          existing.source = {sourceHash: record.sourceHash, sourceModel: record.asset.sourceModel};
        }
      } else if (item.buildStatus === 'BLOCKED_SOURCE_ASSET') {
        existing.status = 'BLOCKED_SOURCE_ASSET';
        existing.valid = false;
        existing.sourceAssetIssue = item.sourceAssetIssue ?? null;
      }
      entries.set(item.inventoryId, existing);
    }
  }
  const index = {version: 1, root: 'game/monsters', entries: [...entries.values()].map(entry => ({...entry, mapsUsing: [...new Set(entry.mapsUsing)].sort((a, b) => a - b)})).sort((a, b) => a.candidateId.localeCompare(b.candidateId))};
  fs.mkdirSync(path.dirname(indexPath), {recursive: true});
  fs.writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
  return index;
}

export function migrateMapAssetsToGlobal({mapsDir, globalDir, indexPath}) {
  fs.mkdirSync(globalDir, {recursive: true});
  const manifests = fs.readdirSync(mapsDir, {withFileTypes: true}).filter(item => item.isDirectory()).map(item => ({mapDir: path.join(mapsDir, item.name), manifestPath: path.join(mapsDir, item.name, 'map-monsters.json')})).filter(item => fs.existsSync(item.manifestPath)).map(item => ({...item, manifest: JSON.parse(fs.readFileSync(item.manifestPath, 'utf8'))}));
  const adopted = new Set(), removedDuplicates = [];
  for (const {mapDir, manifest} of manifests) for (const item of manifest.assets.filter(item => successful(item.buildStatus))) {
    const candidateDir = path.join(globalDir, item.inventoryId);
    const oldRoot = item.assetRoot ?? item.output;
    const oldDir = path.resolve(mapDir, oldRoot);
    if (!globalAssetIsValid(candidateDir, item.inventoryId)) {
      if (!globalAssetIsValid(oldDir, item.inventoryId)) throw new Error(`Cannot adopt invalid asset ${item.inventoryId} from map ${manifest.mapId}`);
      fs.renameSync(oldDir, candidateDir); adopted.add(item.inventoryId);
    } else if (path.resolve(oldDir) !== path.resolve(candidateDir) && fs.existsSync(oldDir)) {
      fs.rmSync(oldDir, {recursive: true, force: true}); removedDuplicates.push({candidateId: item.inventoryId, mapId: manifest.mapId});
    }
    item.assetRoot = relative(mapDir, candidateDir);
    item.output = item.assetRoot;
    item.buildStatus = 'REUSED_GLOBAL';
  }
  for (const {manifestPath, manifest} of manifests) fs.writeFileSync(manifestPath, JSON.stringify(refreshManifest(manifest), null, 2) + '\n');
  const index = buildMonsterProductionIndex({mapsDir, globalDir, indexPath});
  return {adoptedRoots: [...adopted].sort(), removedDuplicates, index};
}

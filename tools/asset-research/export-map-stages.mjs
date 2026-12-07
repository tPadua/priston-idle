import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseStageSmd} from '../priston-data/stage-height.mjs';
import {exportStage} from '../priston-data/export-stage19.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const catalogPath = path.join(root, 'tools/asset-research/output/map-master-catalog.json');
const webCatalogPath = path.join(root, 'idle-web/generated-assets/game/map-master-catalog.json');
const indexPath = path.join(root, 'idle-web/generated-assets/game/map-production-index.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const generatedRoot = path.join(root, 'idle-web/generated-assets/game/maps');
const glbSource = file => { try { const bytes = fs.readFileSync(file); const jsonLength = bytes.readUInt32LE(12); return JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength).trim()).extras?.source ?? null; } catch { return null; } };

for (const map of catalog.maps.filter(entry => entry.stage.status === 'RESOLVED')) {
  const existingStagePath = path.join(root, 'idle-web/generated-assets/game/stages', String(map.mapId), 'stage.glb');
  const existingMetadataPath = path.join(root, 'idle-web/generated-assets/game/stages', String(map.mapId), 'metadata.json');
  if (fs.existsSync(existingStagePath)) {
    map.stage.generated = {path:`game/stages/${map.mapId}/stage.glb`, metadataPath:`game/stages/${map.mapId}/metadata.json`, preservedGolden:true};
    if (fs.existsSync(existingMetadataPath)) { const metadata = JSON.parse(fs.readFileSync(existingMetadataPath, 'utf8')); map.stage.textureAudit = {references:metadata.textureReferenceCount ?? map.stage.textureRefs ?? 0, resolved:metadata.textureCount ?? 0, missing:metadata.missingTextures?.length ?? 0, decodeIssues:(metadata.missingTextures ?? []).filter(item => item.reason === 'TEXTURE_DECODE_FAILED').length}; }
    continue;
  }
  const outputDir = path.join(generatedRoot, String(map.mapId));
  const glbPath = path.join(outputDir, 'stage.glb');
  const needsExport = !fs.existsSync(glbPath) || glbSource(glbPath) !== map.stage.sourcePath;
  if (needsExport) {
    fs.mkdirSync(outputDir, {recursive:true});
    const stage = parseStageSmd(path.join(root, map.stage.sourcePath));
    exportStage({stage, sourceFile:path.join(root, map.stage.sourcePath), outputDir, mapId:map.mapId, mapName:map.displayName});
  }
  const metadataPath = path.join(outputDir, 'metadata.json');
  if (fs.existsSync(metadataPath)) {
    const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
    metadata.mapId = map.mapId; metadata.mapName = map.displayName; metadata.source = map.stage.sourcePath;
    fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2) + '\n');
    map.stage.generated = {path:`game/maps/${map.mapId}/stage.glb`, metadataPath:`game/maps/${map.mapId}/metadata.json`, sha256:metadata.glb?.sha256 ?? null, size:metadata.glb?.size ?? fs.statSync(glbPath).size};
    map.stage.textureAudit = {references:metadata.textureReferenceCount ?? map.stage.textureRefs ?? 0, resolved:metadata.textureCount ?? 0, missing:metadata.missingTextures?.length ?? 0, decodeIssues:(metadata.missingTextures ?? []).filter(item => item.reason === 'TEXTURE_DECODE_FAILED').length};
  }
}

catalog.generatedAt = new Date().toISOString();
const textureAudits = catalog.maps.map(map => map.stage.textureAudit).filter(Boolean);
catalog.summary.textureRefs = textureAudits.reduce((sum, audit) => sum + audit.references, 0) || catalog.summary.textureRefs;
catalog.summary.texturesResolved = textureAudits.reduce((sum, audit) => sum + audit.resolved, 0);
catalog.summary.textureLimitations = textureAudits.reduce((sum, audit) => sum + audit.missing, 0);
catalog.summary.decodeIssues = textureAudits.reduce((sum, audit) => sum + audit.decodeIssues, 0);
for (const map of catalog.maps) {
  if (map.stage.generated) map.viewer = {status:'PRODUCTION_READY',stagePath:map.stage.generated.path,metadataPath:map.stage.generated.metadataPath};
  else map.viewer = {status:map.qaStatus,stagePath:null,metadataPath:null};
}
fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + '\n');
fs.writeFileSync(webCatalogPath, JSON.stringify(catalog, null, 2) + '\n');
const index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
index.generatedAt = catalog.generatedAt;
for (const entry of index.entries) { const map = catalog.maps.find(item => item.mapId === entry.mapId); entry.stagePath = map?.stage.generated?.path ?? null; entry.metadataPath = map?.stage.generated?.metadataPath ?? null; entry.status = map?.qaStatus ?? entry.status; }
fs.writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
console.log(JSON.stringify({generated:catalog.maps.filter(map => map.stage.generated && !map.stage.generated.preservedGolden).length, preservedGolden:catalog.maps.filter(map => map.stage.generated?.preservedGolden).length}, null, 2));

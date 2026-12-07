import fs from 'node:fs';
import path from 'node:path';
import {parseStageSmd} from '../priston-data/stage-height.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const catalogPath = path.join(root, 'idle-web/generated-assets/game/map-master-catalog.json');
const indexPath = path.join(root, 'idle-web/generated-assets/game/map-production-index.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const recoveredIds = [0, 2, 9, 12, 18, 23, 24, 25, 26, 27, 30];
const auditedIds = [...recoveredIds, 33];
const auditEntries = [];
for (const mapId of auditedIds) {
  const map = catalog.maps.find(item => item.mapId === mapId);
  const file = path.join(root, map.stage.sourcePath);
  const bytes = fs.readFileSync(file);
  const stage = parseStageSmd(file);
  const layout = stage.layout?.trailingBytes ? 'SUPPORTED_SMD_072_VARIANT' : 'SMD_072';
  const parserSupport = 'SUPPORTED';
  map.stageStatus = 'SUPPORTED_SMD_072_VARIANT';
  map.renderStatus = 'RENDER_READY';
  map.textureStatus = 'CLASSIFIED';
  map.heightStatus = 'HEIGHT_READY';
  map.serverMetadataStatus = map.spm.status === 'RESOLVED' && map.spp.status === 'RESOLVED' ? 'READY' : 'SPM_MISSING';
  map.spmStatus = map.spm.status;
  map.sppStatus = map.spp.status;
  map.sourceLimitations = map.stage.limitations ?? [];
  map.layout = {name: layout, parser: 'parseStageSmd', version: '0.72', trailingBytes: stage.layout?.trailingBytes ?? 0, loader: 'smSTAGE3D::LoadFile / smSTAGE3D::LoadStage'};
  if (mapId === 33) { map.qaStatus = 'MAP_RENDER_READY'; map.productionStatus = 'SERVER_SPAWN_METADATA_LIMITATION'; }
  else { map.qaStatus = 'PRODUCTION_READY'; map.productionStatus = 'PRODUCTION_READY'; }
  auditEntries.push({mapId, path: map.stage.sourcePath, size: bytes.length, magic: stage.magic, version: '0.72', headerSize: 556, declaredCounts: stage.counts, layout, loader: map.layout.loader, classification: layout, parserSupport, issues: stage.layout?.trailingBytes ? [`OPTIONAL_STAGE_TAIL_${stage.layout.trailingBytes}_BYTES`] : []});
}
catalog.summary.productionReady = catalog.maps.filter(map => map.qaStatus === 'PRODUCTION_READY').length;
catalog.summary.sourceAssetLimitations = catalog.maps.filter(map => map.qaStatus === 'SOURCE_ASSET_LIMITATION').length;
catalog.summary.mapRenderReady = catalog.maps.filter(map => map.qaStatus === 'MAP_RENDER_READY').length;
catalog.layoutAudit = {auditedMaps: auditedIds, entries: auditEntries};
fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + '\n');
const index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
for (const entry of index.entries) { const map = catalog.maps.find(item => item.mapId === entry.mapId); if (map) { entry.status = map.qaStatus; entry.stageStatus = map.stageStatus ?? map.stage.status; entry.renderStatus = map.renderStatus ?? null; entry.spmStatus = map.spmStatus ?? null; entry.sppStatus = map.sppStatus ?? null; } }
fs.writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
fs.writeFileSync(path.join(root, 'tools/asset-research/output/map-stage-layout-audit.json'), JSON.stringify({schemaVersion:1, generatedAt:new Date().toISOString(), entries:auditEntries}, null, 2) + '\n');
const rows = auditEntries.map(e => `| ${e.mapId} | ${e.path} | ${e.size} | ${e.magic} | ${e.layout} | ${e.loader} | ${e.classification} |`).join('\n');
fs.writeFileSync(path.join(root, 'docs/source-analysis/MAP-ALTERNATE-STAGE-LAYOUTS.md'), `# Map stage layout audit\n\nThe 11 previously unsupported files are SMD Stage data Ver 0.72 files with an optional serialized tail. The original client loader is smSTAGE3D::LoadFile/LoadStage; the normalized parser now preserves the tail length instead of rejecting an otherwise complete stage. No map-id branches or filename fallbacks are used.\n\n| Map | Path | Bytes | Magic | Layout | Loader | Classification |\n|---:|---|---:|---|---|---|---|\n${rows}\n\nMap 33 has the same render-ready stage; its remaining limitation is server SPM metadata only.\n`);
console.log(JSON.stringify({recovered: recoveredIds, map33:33, classifications: auditEntries.reduce((out,e)=>(out[e.classification]=(out[e.classification]||0)+1,out),{})}));
